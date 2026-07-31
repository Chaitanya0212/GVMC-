import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import api, { inr } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { MagnifyingGlass, Check, X, CaretLeft, CaretRight } from "@phosphor-icons/react";

const PAGE = 12;

export default function Alerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("all");
  const [ward, setWard] = useState("all");
  const [wards, setWards] = useState([]);
  const [q, setQ] = useState("");
  const [minConf, setMinConf] = useState(0);
  const [page, setPage] = useState(1);

  const load = async () => {
    setLoading(true);
    const { data } = await api.get("/alerts");
    setAlerts(data);
    setLoading(false);
  };

  useEffect(() => {
    load();
    api.get("/wards").then((r) => setWards(r.data));
  }, []);

  const filtered = useMemo(() => {
    return alerts.filter((a) =>
      (status === "all" || a.status === status) &&
      (ward === "all" || a.ward_code === ward) &&
      (a.confidence >= minConf) &&
      (!q || a.owner_name.toLowerCase().includes(q.toLowerCase()) ||
             a.ward_name.toLowerCase().includes(q.toLowerCase()))
    );
  }, [alerts, status, ward, minConf, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const paged = filtered.slice((page - 1) * PAGE, page * PAGE);

  useEffect(() => { setPage(1); }, [status, ward, q, minConf]);

  const act = async (a, newStatus) => {
    const t = toast.loading(`${newStatus === "verified" ? "Verifying" : "Rejecting"}...`);
    try {
      await api.post(`/alerts/${a.id}/verify`, { status: newStatus });
      toast.success(`Alert ${newStatus}.`, { id: t });
      await load();
    } catch {
      toast.error("Action failed", { id: t });
    }
  };

  return (
    <div className="p-6 space-y-4" data-testid="alerts-page">
      <PageHeader
        title="Detection Alerts"
        subtitle="Every AI-detected change awaiting officer verification"
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            data-testid="alerts-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search owner or ward..."
            className="pl-8 pr-3 py-1.5 text-sm bg-white/5 border border-border rounded-md outline-none focus:border-primary w-64"
          />
        </div>
        <select
          data-testid="alerts-filter-status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="bg-white/5 border border-border rounded-md text-sm px-3 py-1.5 outline-none focus:border-primary"
        >
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
        </select>
        <select
          data-testid="alerts-filter-ward"
          value={ward}
          onChange={(e) => setWard(e.target.value)}
          className="bg-white/5 border border-border rounded-md text-sm px-3 py-1.5 outline-none focus:border-primary"
        >
          <option value="all">All wards</option>
          {wards.map((w) => (
            <option key={w.code} value={w.code}>{w.name}</option>
          ))}
        </select>
        <div className="flex items-center gap-2 text-xs text-muted-foreground bg-white/5 border border-border rounded-md px-3 py-1.5">
          <span>Min confidence</span>
          <input
            type="range" min="0" max="100" step="5"
            value={minConf * 100}
            onChange={(e) => setMinConf(Number(e.target.value) / 100)}
            className="accent-primary"
          />
          <span className="mono">{Math.round(minConf * 100)}%</span>
        </div>
      </div>

      <div className="rounded-md border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-white/[0.02] text-[11px] uppercase tracking-widest text-muted-foreground">
              <tr>
                <th className="text-left px-5 py-3">Owner</th>
                <th className="text-left px-5 py-3">Ward</th>
                <th className="text-right px-5 py-3">Coordinates</th>
                <th className="text-right px-5 py-3">Area</th>
                <th className="text-right px-5 py-3">Est. Tax</th>
                <th className="text-right px-5 py-3">Confidence</th>
                <th className="text-center px-5 py-3">Status</th>
                <th className="text-right px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody data-testid="alerts-table-body">
              {loading ? (
                <tr><td colSpan={8} className="px-5 py-8 text-center text-muted-foreground">Loading...</td></tr>
              ) : paged.length === 0 ? (
                <tr><td colSpan={8} className="px-5 py-8 text-center text-muted-foreground">No alerts match your filters.</td></tr>
              ) : paged.map((a) => (
                <tr key={a.id} className="border-t border-border hover:bg-white/[0.03]">
                  <td className="px-5 py-2.5 font-medium">{a.owner_name}</td>
                  <td className="px-5 py-2.5">
                    <div>{a.ward_name}</div>
                    <div className="text-[10px] mono text-muted-foreground">{a.ward_code}</div>
                  </td>
                  <td className="px-5 py-2.5 text-right mono text-xs text-muted-foreground">
                    {a.latitude.toFixed(4)}, {a.longitude.toFixed(4)}
                  </td>
                  <td className="px-5 py-2.5 text-right mono">{a.building_area_sqft} sqft</td>
                  <td className="px-5 py-2.5 text-right mono text-emerald-400">{inr(a.annual_tax_estimate)}</td>
                  <td className="px-5 py-2.5 text-right">
                    <ConfBar v={a.confidence} />
                  </td>
                  <td className="px-5 py-2.5 text-center">
                    <StatusPill status={a.status} />
                  </td>
                  <td className="px-5 py-2.5 text-right">
                    {a.status === "pending" ? (
                      <div className="inline-flex gap-1">
                        <button
                          data-testid={`verify-${a.id}`}
                          onClick={() => act(a, "verified")}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold uppercase tracking-wider bg-emerald-500 text-white rounded hover:bg-emerald-600"
                        >
                          <Check size={12} weight="bold" /> Verify
                        </button>
                        <button
                          data-testid={`reject-${a.id}`}
                          onClick={() => act(a, "rejected")}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold uppercase tracking-wider bg-amber-500 text-white rounded hover:bg-amber-600"
                        >
                          <X size={12} weight="bold" /> Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
          <div>
            Showing {paged.length ? (page - 1) * PAGE + 1 : 0}–{(page - 1) * PAGE + paged.length} of {filtered.length}
          </div>
          <div className="flex items-center gap-2">
            <button
              data-testid="alerts-prev"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded border border-border hover:bg-white/5 disabled:opacity-40"
            >
              <CaretLeft size={14} />
            </button>
            <span className="mono">{page} / {totalPages}</span>
            <button
              data-testid="alerts-next"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded border border-border hover:bg-white/5 disabled:opacity-40"
            >
              <CaretRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusPill({ status }) {
  const map = {
    pending:  "bg-red-500/15 border-red-500/40 text-red-400",
    verified: "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
    rejected: "bg-amber-500/15 border-amber-500/40 text-amber-400",
  };
  return (
    <span className={`inline-flex px-2 py-0.5 rounded border text-[10px] font-semibold uppercase tracking-widest ${map[status]}`}>
      {status}
    </span>
  );
}

function ConfBar({ v }) {
  const pct = Math.round((v || 0) * 100);
  const color = pct >= 85 ? "bg-emerald-500" : pct >= 70 ? "bg-primary" : "bg-amber-500";
  return (
    <div className="inline-flex items-center gap-2">
      <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="mono text-xs w-9 text-right">{pct}%</span>
    </div>
  );
}
