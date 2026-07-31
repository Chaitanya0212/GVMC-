"""GVMC Shared Change Detection Engine - FastAPI Backend.

Provides authentication, property, ward, alert, detection and reporting APIs
for the GVMC Revenue dashboard. Uses MongoDB (motor) for persistence.
"""
from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from typing import List, Optional, Literal
from datetime import datetime, timezone, timedelta
from pathlib import Path
import os
import io
import csv
import uuid
import jwt
import random
import logging
import base64

import numpy as np
import cv2

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# ---- Config ----
MONGO_URL = os.environ['MONGO_URL']
DB_NAME = os.environ['DB_NAME']
JWT_SECRET = os.environ.get('JWT_SECRET', 'gvmc-dev-secret-change-me')
JWT_ALGO = 'HS256'
JWT_TTL_HOURS = 24

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="GVMC Change Detection Engine")
api = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger("gvmc")

# ---- Helpers ----
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

def issue_token(user: dict) -> str:
    payload = {
        "sub": user["id"],
        "email": user["email"],
        "name": user["name"],
        "role": user["role"],
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_TTL_HOURS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)

async def current_user(creds: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> dict:
    if not creds or not creds.credentials:
        raise HTTPException(status_code=401, detail="Missing token")
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALGO])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

# ---- Models ----
class LoginIn(BaseModel):
    email: str
    password: str

class AlertVerify(BaseModel):
    status: Literal["verified", "rejected"]

# ---- Seed data ----
GVMC_WARDS = [
    {"code": "W01", "name": "MVP Colony",     "center": [17.7480, 83.3392]},
    {"code": "W02", "name": "Dwaraka Nagar",  "center": [17.7280, 83.3120]},
    {"code": "W03", "name": "Jagadamba",      "center": [17.7133, 83.3005]},
    {"code": "W04", "name": "Rushikonda",     "center": [17.7808, 83.3830]},
    {"code": "W05", "name": "Gajuwaka",       "center": [17.6828, 83.2093]},
    {"code": "W06", "name": "Madhurawada",    "center": [17.8175, 83.3671]},
    {"code": "W07", "name": "Sriharipuram",   "center": [17.6975, 83.1793]},
    {"code": "W08", "name": "Malkapuram",     "center": [17.6892, 83.2372]},
]

FIRST_NAMES = ["Rajesh", "Priya", "Suresh", "Anjali", "Vikram", "Meena", "Ravi", "Lakshmi",
               "Kiran", "Divya", "Prasad", "Ananya", "Naveen", "Sowmya", "Karthik", "Bhavana"]
LAST_NAMES = ["Sharma", "Rao", "Naidu", "Reddy", "Kumar", "Patnaik", "Varma", "Chowdary",
              "Prasad", "Murthy", "Gopal", "Krishna", "Yadav", "Iyer"]

def rand_owner() -> str:
    return f"{random.choice(FIRST_NAMES)} {random.choice(LAST_NAMES)}"

def make_properties(count: int = 150) -> List[dict]:
    props = []
    for i in range(count):
        w = random.choice(GVMC_WARDS)
        # jitter around ward center
        lat = w["center"][0] + random.uniform(-0.012, 0.012)
        lng = w["center"][1] + random.uniform(-0.012, 0.012)
        tax_status = random.choices(
            ["assessed", "unassessed", "pending"],
            weights=[0.68, 0.20, 0.12],
        )[0]
        props.append({
            "id": str(uuid.uuid4()),
            "ward_code": w["code"],
            "ward_name": w["name"],
            "latitude": round(lat, 6),
            "longitude": round(lng, 6),
            "owner_name": rand_owner(),
            "tax_status": tax_status,
            "assessment_number": None if tax_status == "unassessed" else f"GVMC/{w['code']}/{1000+i}",
            "building_area_sqft": random.randint(600, 4500),
            "annual_tax_estimate": random.randint(4500, 42000),
            "created_at": now_iso(),
        })
    return props

def make_alerts(properties: List[dict], count: int = 30) -> List[dict]:
    # Alerts primarily on unassessed properties
    unassessed = [p for p in properties if p["tax_status"] == "unassessed"]
    sample = random.sample(unassessed, min(count, len(unassessed)))
    alerts = []
    for p in sample:
        status = random.choices(["pending", "verified", "rejected"], weights=[0.7, 0.2, 0.1])[0]
        alerts.append({
            "id": str(uuid.uuid4()),
            "property_id": p["id"],
            "ward_code": p["ward_code"],
            "ward_name": p["ward_name"],
            "latitude": p["latitude"],
            "longitude": p["longitude"],
            "owner_name": p["owner_name"],
            "building_area_sqft": p["building_area_sqft"],
            "annual_tax_estimate": p["annual_tax_estimate"],
            "confidence": round(random.uniform(0.72, 0.98), 2),
            "status": status,
            "verified_by": "officer@gvmc.gov.in" if status != "pending" else None,
            "created_at": now_iso(),
        })
    return alerts

async def seed_if_empty():
    """Idempotent seed: only inserts when collections are empty."""
    random.seed(42)
    if await db.users.count_documents({}) == 0:
        # Password stored in plain text ONLY for demo. Do not use in production.
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": "officer@gvmc.gov.in",
            "password": "gvmc123",
            "name": "K. Ramesh (Revenue Officer)",
            "role": "revenue_officer",
            "designation": "Assistant Commissioner - Revenue",
            "created_at": now_iso(),
        })
        logger.info("Seeded demo officer user.")
    if await db.wards.count_documents({}) == 0:
        for w in GVMC_WARDS:
            await db.wards.insert_one({**w, "id": str(uuid.uuid4()), "created_at": now_iso()})
        logger.info("Seeded %d wards", len(GVMC_WARDS))
    if await db.properties.count_documents({}) == 0:
        props = make_properties(150)
        await db.properties.insert_many(props)
        logger.info("Seeded %d properties", len(props))
    if await db.alerts.count_documents({}) == 0:
        props = await db.properties.find({}, {"_id": 0}).to_list(500)
        alerts = make_alerts(props, 30)
        if alerts:
            await db.alerts.insert_many(alerts)
        logger.info("Seeded %d alerts", len(alerts))

# ---- AI: Change Detection with OpenCV ----
def _gen_synthetic_pair(seed: int = 1):
    """Generate a synthetic 'satellite' image pair with a few added buildings in the new image.
    Returns (old_bgr, new_bgr, added_boxes)."""
    rng = np.random.default_rng(seed)
    H, W = 480, 640
    # base terrain (greenish/brown noise)
    base = rng.integers(60, 110, size=(H, W, 3), dtype=np.uint8)
    base[..., 1] = np.clip(base[..., 1] + 30, 0, 255)  # more green
    # add roads
    cv2.line(base, (0, 160), (W, 190), (90, 90, 90), 18)
    cv2.line(base, (320, 0), (350, H), (90, 90, 90), 18)
    # existing buildings (rectangles)
    existing = [(60, 40, 110, 90), (200, 60, 270, 120), (400, 40, 470, 100),
                (80, 260, 150, 320), (240, 260, 320, 330), (420, 260, 500, 330),
                (520, 60, 590, 130), (60, 380, 140, 440)]
    for (x1, y1, x2, y2) in existing:
        color = tuple(int(v) for v in rng.integers(150, 210, size=3))
        cv2.rectangle(base, (x1, y1), (x2, y2), color, thickness=-1)
        cv2.rectangle(base, (x1, y1), (x2, y2), (40, 40, 40), thickness=1)

    old_img = base.copy()

    # NEW image: add several new buildings
    added = [(360, 380, 430, 440), (470, 380, 540, 445), (150, 130, 210, 190),
             (460, 150, 530, 210), (540, 260, 605, 320)]
    new_img = base.copy()
    for (x1, y1, x2, y2) in added:
        color = tuple(int(v) for v in rng.integers(160, 220, size=3))
        cv2.rectangle(new_img, (x1, y1), (x2, y2), color, thickness=-1)
        cv2.rectangle(new_img, (x1, y1), (x2, y2), (30, 30, 30), thickness=1)

    # Add slight illumination change
    new_img = cv2.convertScaleAbs(new_img, alpha=1.05, beta=6)
    return old_img, new_img, added

def _detect_changes(old_bgr: np.ndarray, new_bgr: np.ndarray):
    """Core OpenCV pipeline: grayscale -> abs diff -> threshold -> morphology -> contours."""
    if old_bgr.shape != new_bgr.shape:
        new_bgr = cv2.resize(new_bgr, (old_bgr.shape[1], old_bgr.shape[0]))
    g1 = cv2.cvtColor(old_bgr, cv2.COLOR_BGR2GRAY)
    g2 = cv2.cvtColor(new_bgr, cv2.COLOR_BGR2GRAY)
    g1 = cv2.GaussianBlur(g1, (5, 5), 0)
    g2 = cv2.GaussianBlur(g2, (5, 5), 0)
    diff = cv2.absdiff(g1, g2)
    _, thr = cv2.threshold(diff, 35, 255, cv2.THRESH_BINARY)
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (5, 5))
    thr = cv2.morphologyEx(thr, cv2.MORPH_OPEN, kernel, iterations=1)
    thr = cv2.morphologyEx(thr, cv2.MORPH_CLOSE, kernel, iterations=2)
    contours, _ = cv2.findContours(thr, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    boxes = []
    overlay = new_bgr.copy()
    for c in contours:
        area = cv2.contourArea(c)
        if area < 400:
            continue
        x, y, w, h = cv2.boundingRect(c)
        # confidence heuristic: bigger + squarer = higher confidence
        ar = min(w, h) / max(w, h)
        conf = round(min(0.99, 0.55 + (area / 8000.0) * 0.35 + ar * 0.15), 2)
        boxes.append({"x": int(x), "y": int(y), "w": int(w), "h": int(h),
                      "area": int(area), "confidence": float(conf)})
        cv2.rectangle(overlay, (x, y), (x + w, y + h), (0, 0, 255), 2)
        cv2.putText(overlay, f"{conf:.2f}", (x, max(15, y - 6)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 255), 1, cv2.LINE_AA)

    return boxes, overlay, thr

def _to_b64_png(bgr: np.ndarray) -> str:
    ok, buf = cv2.imencode(".png", bgr)
    if not ok:
        return ""
    return "data:image/png;base64," + base64.b64encode(buf.tobytes()).decode("ascii")

# ---- Routes: Auth ----
@api.post("/auth/login")
async def login(payload: LoginIn):
    user = await db.users.find_one({"email": payload.email.lower().strip()}, {"_id": 0})
    if not user or user.get("password") != payload.password:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = issue_token(user)
    user.pop("password", None)
    return {"token": token, "user": user}

@api.get("/auth/me")
async def me(user=Depends(current_user)):
    return user

# ---- Routes: Dashboard ----
@api.get("/dashboard/stats")
async def dashboard_stats(user=Depends(current_user)):
    total_props = await db.properties.count_documents({})
    unassessed = await db.properties.count_documents({"tax_status": "unassessed"})
    assessed = await db.properties.count_documents({"tax_status": "assessed"})
    pending = await db.properties.count_documents({"tax_status": "pending"})
    total_alerts = await db.alerts.count_documents({})
    pending_alerts = await db.alerts.count_documents({"status": "pending"})
    verified_alerts = await db.alerts.count_documents({"status": "verified"})
    high_priority = await db.alerts.count_documents({"status": "pending", "confidence": {"$gte": 0.85}})

    # estimated recoverable annual revenue from pending alerts
    pending_docs = await db.alerts.find({"status": "pending"}, {"_id": 0, "annual_tax_estimate": 1}).to_list(1000)
    estimated_revenue = sum(d.get("annual_tax_estimate", 0) for d in pending_docs)

    # per-ward stats
    wards = []
    for w in GVMC_WARDS:
        w_total = await db.properties.count_documents({"ward_code": w["code"]})
        w_unassessed = await db.properties.count_documents({"ward_code": w["code"], "tax_status": "unassessed"})
        w_alerts = await db.alerts.count_documents({"ward_code": w["code"]})
        w_pending = await db.alerts.count_documents({"ward_code": w["code"], "status": "pending"})
        w_revenue_docs = await db.alerts.find(
            {"ward_code": w["code"], "status": "pending"}, {"_id": 0, "annual_tax_estimate": 1}
        ).to_list(500)
        w_revenue = sum(d.get("annual_tax_estimate", 0) for d in w_revenue_docs)
        wards.append({
            "code": w["code"], "name": w["name"],
            "total_properties": w_total,
            "unassessed": w_unassessed,
            "alerts": w_alerts,
            "pending_alerts": w_pending,
            "estimated_revenue": w_revenue,
        })

    # recent activity: last 10 alerts by created_at desc
    recent = await db.alerts.find({}, {"_id": 0}).sort("created_at", -1).limit(10).to_list(10)

    return {
        "total_properties": total_props,
        "assessed": assessed,
        "unassessed": unassessed,
        "pending": pending,
        "total_alerts": total_alerts,
        "pending_alerts": pending_alerts,
        "verified_alerts": verified_alerts,
        "high_priority_alerts": high_priority,
        "estimated_revenue": estimated_revenue,
        "wards": wards,
        "recent_activity": recent,
    }

# ---- Routes: Properties ----
@api.get("/properties")
async def list_properties(
    ward: Optional[str] = None,
    status: Optional[str] = None,
    q: Optional[str] = None,
    limit: int = 500,
    user=Depends(current_user),
):
    query: dict = {}
    if ward:
        query["ward_code"] = ward
    if status:
        query["tax_status"] = status
    if q:
        query["$or"] = [
            {"owner_name": {"$regex": q, "$options": "i"}},
            {"assessment_number": {"$regex": q, "$options": "i"}},
        ]
    docs = await db.properties.find(query, {"_id": 0}).limit(limit).to_list(limit)
    return docs

@api.get("/properties/{pid}")
async def get_property(pid: str, user=Depends(current_user)):
    doc = await db.properties.find_one({"id": pid}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Property not found")
    return doc

# ---- Routes: Wards ----
@api.get("/wards")
async def list_wards(user=Depends(current_user)):
    docs = await db.wards.find({}, {"_id": 0}).to_list(50)
    return docs

# ---- Routes: Alerts ----
@api.get("/alerts")
async def list_alerts(
    status: Optional[str] = None,
    ward: Optional[str] = None,
    min_confidence: float = 0.0,
    q: Optional[str] = None,
    user=Depends(current_user),
):
    query: dict = {"confidence": {"$gte": min_confidence}}
    if status:
        query["status"] = status
    if ward:
        query["ward_code"] = ward
    if q:
        query["$or"] = [
            {"owner_name": {"$regex": q, "$options": "i"}},
            {"ward_name": {"$regex": q, "$options": "i"}},
        ]
    docs = await db.alerts.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs

@api.post("/alerts/{aid}/verify")
async def verify_alert(aid: str, payload: AlertVerify, user=Depends(current_user)):
    alert = await db.alerts.find_one({"id": aid}, {"_id": 0})
    if not alert:
        raise HTTPException(404, "Alert not found")
    await db.alerts.update_one(
        {"id": aid},
        {"$set": {"status": payload.status, "verified_by": user["email"], "verified_at": now_iso()}},
    )
    # If verified, mark the property as pending assessment (workflow)
    if payload.status == "verified":
        await db.properties.update_one(
            {"id": alert["property_id"]}, {"$set": {"tax_status": "pending"}}
        )
    updated = await db.alerts.find_one({"id": aid}, {"_id": 0})
    return updated

# ---- Routes: Detection ----
@api.post("/detection/run")
async def run_detection(user=Depends(current_user)):
    """Run OpenCV change detection on the bundled synthetic satellite pair."""
    old_img, new_img, _ = _gen_synthetic_pair(seed=random.randint(1, 999))
    boxes, overlay, mask = _detect_changes(old_img, new_img)
    return {
        "boxes": boxes,
        "count": len(boxes),
        "old_image": _to_b64_png(old_img),
        "new_image": _to_b64_png(new_img),
        "overlay_image": _to_b64_png(overlay),
        "diff_mask": _to_b64_png(cv2.cvtColor(mask, cv2.COLOR_GRAY2BGR)),
    }

@api.post("/detection/upload")
async def upload_detection(
    old_image: UploadFile = File(...),
    new_image: UploadFile = File(...),
    user=Depends(current_user),
):
    """Run change detection on two user-uploaded images."""
    old_bytes = await old_image.read()
    new_bytes = await new_image.read()
    old_arr = cv2.imdecode(np.frombuffer(old_bytes, np.uint8), cv2.IMREAD_COLOR)
    new_arr = cv2.imdecode(np.frombuffer(new_bytes, np.uint8), cv2.IMREAD_COLOR)
    if old_arr is None or new_arr is None:
        raise HTTPException(400, "Could not decode images")
    boxes, overlay, mask = _detect_changes(old_arr, new_arr)
    return {
        "boxes": boxes,
        "count": len(boxes),
        "old_image": _to_b64_png(old_arr),
        "new_image": _to_b64_png(new_arr),
        "overlay_image": _to_b64_png(overlay),
        "diff_mask": _to_b64_png(cv2.cvtColor(mask, cv2.COLOR_GRAY2BGR)),
    }

@api.post("/detection/demo")
async def demo_mode(user=Depends(current_user)):
    """Judge demo: generate 12 fresh detected buildings across GVMC wards and create alerts + properties."""
    created_props = []
    created_alerts = []
    for i in range(12):
        w = random.choice(GVMC_WARDS)
        lat = w["center"][0] + random.uniform(-0.010, 0.010)
        lng = w["center"][1] + random.uniform(-0.010, 0.010)
        area = random.randint(900, 3800)
        tax_est = int(area * random.uniform(6.5, 11.5))
        prop = {
            "id": str(uuid.uuid4()),
            "ward_code": w["code"],
            "ward_name": w["name"],
            "latitude": round(lat, 6),
            "longitude": round(lng, 6),
            "owner_name": rand_owner(),
            "tax_status": "unassessed",
            "assessment_number": None,
            "building_area_sqft": area,
            "annual_tax_estimate": tax_est,
            "created_at": now_iso(),
            "source": "demo_detection",
        }
        alert = {
            "id": str(uuid.uuid4()),
            "property_id": prop["id"],
            "ward_code": w["code"],
            "ward_name": w["name"],
            "latitude": prop["latitude"],
            "longitude": prop["longitude"],
            "owner_name": prop["owner_name"],
            "building_area_sqft": area,
            "annual_tax_estimate": tax_est,
            "confidence": round(random.uniform(0.78, 0.97), 2),
            "status": "pending",
            "verified_by": None,
            "created_at": now_iso(),
            "source": "demo_detection",
        }
        created_props.append(prop)
        created_alerts.append(alert)

    if created_props:
        await db.properties.insert_many(created_props)
        await db.alerts.insert_many(created_alerts)

    # strip mongo _id before returning
    for lst in (created_props, created_alerts):
        for d in lst:
            d.pop("_id", None)

    total_revenue = sum(a["annual_tax_estimate"] for a in created_alerts)
    return {
        "detected": len(created_alerts),
        "estimated_revenue": total_revenue,
        "properties": created_props,
        "alerts": created_alerts,
    }

# ---- Routes: Reports ----
@api.get("/reports/summary")
async def report_summary(user=Depends(current_user)):
    """Ward-wise report with property counts, alerts and revenue estimation."""
    rows = []
    grand = {"total_properties": 0, "unassessed": 0, "alerts_pending": 0, "revenue_recoverable": 0}
    for w in GVMC_WARDS:
        total = await db.properties.count_documents({"ward_code": w["code"]})
        unassessed = await db.properties.count_documents({"ward_code": w["code"], "tax_status": "unassessed"})
        pending_alerts = await db.alerts.count_documents({"ward_code": w["code"], "status": "pending"})
        rev_docs = await db.alerts.find(
            {"ward_code": w["code"], "status": "pending"}, {"_id": 0, "annual_tax_estimate": 1}
        ).to_list(500)
        revenue = sum(d.get("annual_tax_estimate", 0) for d in rev_docs)
        rows.append({
            "ward_code": w["code"], "ward_name": w["name"],
            "total_properties": total, "unassessed": unassessed,
            "alerts_pending": pending_alerts, "revenue_recoverable": revenue,
        })
        grand["total_properties"] += total
        grand["unassessed"] += unassessed
        grand["alerts_pending"] += pending_alerts
        grand["revenue_recoverable"] += revenue
    return {"rows": rows, "totals": grand, "generated_at": now_iso()}

@api.get("/reports/export.csv")
async def report_export(user=Depends(current_user)):
    """CSV export of the ward-wise report."""
    summary = await report_summary(user)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Ward Code", "Ward Name", "Total Properties", "Unassessed",
                     "Alerts Pending", "Revenue Recoverable (INR)"])
    for r in summary["rows"]:
        writer.writerow([r["ward_code"], r["ward_name"], r["total_properties"],
                         r["unassessed"], r["alerts_pending"], r["revenue_recoverable"]])
    writer.writerow([])
    writer.writerow(["TOTAL", "", summary["totals"]["total_properties"],
                     summary["totals"]["unassessed"], summary["totals"]["alerts_pending"],
                     summary["totals"]["revenue_recoverable"]])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="gvmc_ward_report.csv"'},
    )

@api.get("/reports/detection-history")
async def detection_history(user=Depends(current_user)):
    """Detection history: last 50 alerts by created_at desc."""
    docs = await db.alerts.find({}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)
    return docs

# ---- Health ----
@api.get("/health")
async def health():
    return {"status": "ok", "service": "gvmc-change-detection", "time": now_iso()}

# ---- Wire up ----
app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def on_startup():
    await seed_if_empty()

@app.on_event("shutdown")
async def on_shutdown():
    client.close()
