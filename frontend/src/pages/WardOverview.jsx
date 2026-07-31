import { useEffect, useState } from "react";
import api, { inr, numFmt } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { MagnifyingGlass, Buildings } from "@phosphor-icons/react";

export default function WardOverview() {
  const [wards, setWards] = useState([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/dashboard/stats")
      .then((r) => setWards(r.data.wards))
      .finally(() => setLoading(false));
  }, []);

  const filtered = wards.filter((w) =>
    !q || w.name.toLowerCase().includes(q.toLowerCase()) || w.code.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6" data-testid="wards-page">
      <PageHeader
        title="Ward Overview"
        subtitle="Granular property & revenue breakdown across all 8 GVMC wards"
        right={
          <div className="relative">
            <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              data-testid="ward-search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search ward..."
              className="pl-8 pr-3 py-2 text-sm bg-white/5 border border-border rounded-md outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 w-56"
            />
          </div>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-40 rounded-md border border-border animate-pulse bg-white/[0.02]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((w) => {
            const coverage = w.total_properties
              ? Math.round(((w.total_properties - w.unassessed) / w.total_properties) * 100)
              : 100;
            return (
              <div key={w.code}
                   data-testid={`ward-card-${w.code}`}
                   className="rounded-md border border-border p-5 bg-card hover:border-white/25 transition-colors">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground mono">{w.code}</div>
                    <div className="text-lg font-semibold tracking-tight">{w.name}</div>
                  </div>
                  <div className="h-9 w-9 grid place-items-center bg-primary/10 border border-primary/25 rounded-md">
                    <Buildings size={18} className="text-primary" />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-[10px] uppercase text-muted-foreground">Properties</div>
                    <div className="text-xl font-semibold mono">{numFmt(w.total_properties)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-muted-foreground">Unassessed</div>
                    <div className="text-xl font-semibold mono text-red-400">{numFmt(w.unassessed)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-muted-foreground">Pending Alerts</div>
                    <div className="text-xl font-semibold mono text-amber-400">{numFmt(w.pending_alerts)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-muted-foreground">Est. Revenue</div>
                    <div className="text-xl font-semibold mono text-emerald-400">{inr(w.estimated_revenue)}</div>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-muted-foreground uppercase tracking-widest">Assessment Coverage</span>
                    <span className="mono">{coverage}%</span>
                  </div>
                  <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${coverage}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
