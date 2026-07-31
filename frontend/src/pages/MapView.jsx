import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import api from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { GvmcMap } from "@/components/GvmcMap";
import { Funnel } from "@phosphor-icons/react";

export default function MapView() {
  const [alerts, setAlerts] = useState([]);
  const [status, setStatus] = useState("all");
  const [ward, setWard] = useState("all");
  const [wards, setWards] = useState([]);
  const [loading, setLoading] = useState(true);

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
      (ward === "all" || a.ward_code === ward)
    );
  }, [alerts, status, ward]);

  const stats = useMemo(() => ({
    total: filtered.length,
    pending: filtered.filter((a) => a.status === "pending").length,
    verified: filtered.filter((a) => a.status === "verified").length,
    rejected: filtered.filter((a) => a.status === "rejected").length,
  }), [filtered]);

  const handleAction = async (m, newStatus) => {
    const t = toast.loading(`${newStatus === "verified" ? "Verifying" : "Rejecting"} property...`);
    try {
      await api.post(`/alerts/${m.id}/verify`, { status: newStatus });
      toast.success(`Alert ${newStatus}.`, { id: t });
      await load();
    } catch (e) {
      toast.error("Action failed", { id: t });
    }
  };

  return (
    <div className="p-6 space-y-4" data-testid="map-page">
      <PageHeader
        title="Interactive Detection Map"
        subtitle="Every marker is an AI-detected change · Click a pin to verify or reject"
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Funnel size={14} />
          <span className="uppercase tracking-widest">Filters</span>
        </div>
        <select
          data-testid="filter-status"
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
          data-testid="filter-ward"
          value={ward}
          onChange={(e) => setWard(e.target.value)}
          className="bg-white/5 border border-border rounded-md text-sm px-3 py-1.5 outline-none focus:border-primary"
        >
          <option value="all">All wards</option>
          {wards.map((w) => (
            <option key={w.code} value={w.code}>{w.name} ({w.code})</option>
          ))}
        </select>

        <div className="ml-auto flex items-center gap-3 text-xs">
          <Legend color="red" label={`Unassessed · ${stats.pending}`} />
          <Legend color="yellow" label={`Rejected · ${stats.rejected}`} />
          <Legend color="green" label={`Verified · ${stats.verified}`} />
        </div>
      </div>

      <div className="rounded-md border border-border bg-card p-2" data-testid="map-container">
        {loading ? (
          <div className="h-[560px] flex items-center justify-center text-sm text-muted-foreground">
            Loading map...
          </div>
        ) : (
          <div className="h-[560px]">
            <GvmcMap markers={filtered} onAction={handleAction} />
          </div>
        )}
      </div>
    </div>
  );
}

function Legend({ color, label }) {
  const map = {
    red: "bg-red-500",
    yellow: "bg-amber-500",
    green: "bg-emerald-500",
  };
  return (
    <div className="flex items-center gap-1.5">
      <span className={`h-2.5 w-2.5 rounded-full ${map[color]}`} />
      <span className="text-muted-foreground">{label}</span>
    </div>
  );
}
