import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";

// Build a divIcon so we don't need marker image assets from CRA
export function makePinIcon(color, pulse = false) {
  const classes = ["gvmc-pin", color, pulse ? "pulse" : ""].filter(Boolean).join(" ");
  return L.divIcon({
    className: "",
    html: `<div class="${classes}"></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -12],
  });
}

export function statusToColor(status) {
  if (status === "verified") return "green";
  if (status === "rejected") return "yellow";
  return "red"; // pending or unassessed
}

export function GvmcMap({ center = [17.7231, 83.3012], zoom = 12, markers = [], onAction }) {
  return (
    <MapContainer
      center={center}
      zoom={zoom}
      className="w-full h-full min-h-[520px] rounded-md border border-border overflow-hidden"
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://osm.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {markers.map((m) => (
        <Marker
          key={m.id}
          position={[m.latitude, m.longitude]}
          icon={makePinIcon(statusToColor(m.status), m.status === "pending" && (m.confidence || 0) >= 0.85)}
        >
          <Popup>
            <div className="text-xs space-y-1" data-testid={`popup-${m.id}`}>
              <div className="font-semibold text-sm">{m.owner_name || "Unknown Owner"}</div>
              <div className="text-[11px] text-neutral-500">
                {m.ward_name} · {m.ward_code}
              </div>
              <div className="mono text-[11px]">
                {m.latitude.toFixed(5)}, {m.longitude.toFixed(5)}
              </div>
              <div className="pt-1 grid grid-cols-2 gap-1">
                <div>
                  <div className="text-[10px] uppercase text-neutral-500">Status</div>
                  <div className="font-medium capitalize">{m.status}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-neutral-500">Confidence</div>
                  <div className="font-medium">{Math.round((m.confidence || 0) * 100)}%</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-neutral-500">Area</div>
                  <div className="font-medium">{m.building_area_sqft} sqft</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-neutral-500">Est. Tax</div>
                  <div className="font-medium">
                    ₹{(m.annual_tax_estimate || 0).toLocaleString("en-IN")}
                  </div>
                </div>
              </div>
              {onAction && m.status === "pending" && (
                <div className="flex gap-1.5 pt-2">
                  <button
                    data-testid={`popup-verify-${m.id}`}
                    onClick={() => onAction(m, "verified")}
                    className="flex-1 px-2 py-1 text-[11px] font-semibold uppercase tracking-wider bg-emerald-500 text-white rounded hover:bg-emerald-600"
                  >
                    Verify
                  </button>
                  <button
                    data-testid={`popup-reject-${m.id}`}
                    onClick={() => onAction(m, "rejected")}
                    className="flex-1 px-2 py-1 text-[11px] font-semibold uppercase tracking-wider bg-amber-500 text-white rounded hover:bg-amber-600"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
