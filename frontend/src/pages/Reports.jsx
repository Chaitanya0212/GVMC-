import { useEffect, useState } from "react";
import { toast } from "sonner";
import api, { inr, numFmt, API } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { DownloadSimple, FileCsv, ChartBar } from "@phosphor-icons/react";

export default function Reports() {
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get("/reports/summary"), api.get("/reports/detection-history")])
      .then(([s, h]) => {
        setSummary(s.data);
        setHistory(h.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const exportCsv = async () => {
    const token = localStorage.getItem("gvmc_token");
    try {
      const res = await fetch(`${API}/reports/export.csv`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "gvmc_ward_report.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Report downloaded");
    } catch {
      toast.error("Export failed");
    }
  };

  return (
    <div className="p-6 space-y-6" data-testid="reports-page">
      <PageHeader
        title="Reports"
        subtitle="Ward-wise revenue estimation and detection history"
        right={
          <button
            data-testid="btn-export-csv"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
          >
            <DownloadSimple size={14} weight="bold" />
            Export CSV
          </button>
        }
      />

      {loading || !summary ? (
        <div className="h-40 rounded-md border border-border animate-pulse bg-white/[0.02]" />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <MiniStat label="Total Properties" value={numFmt(summary.totals.total_properties)} icon={ChartBar} />
            <MiniStat label="Unassessed" value={numFmt(summary.totals.unassessed)} tone="danger" />
            <MiniStat label="Pending Alerts" value={numFmt(summary.totals.alerts_pending)} tone="warning" />
            <MiniStat label="Recoverable Revenue" value={inr(summary.totals.revenue_recoverable)} tone="success" />
          </div>

          <div className="rounded-md border border-border bg-card overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Ward-wise Report</div>
                <div className="text-base font-semibold">Revenue estimation per ward</div>
              </div>
              <FileCsv size={18} className="text-muted-foreground" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-white/[0.02] text-[11px] uppercase tracking-widest text-muted-foreground">
                  <tr>
                    <th className="text-left px-5 py-2.5">Ward</th>
                    <th className="text-right px-5 py-2.5">Properties</th>
                    <th className="text-right px-5 py-2.5">Unassessed</th>
                    <th className="text-right px-5 py-2.5">Pending Alerts</th>
                    <th className="text-right px-5 py-2.5">Revenue Recoverable</th>
                  </tr>
                </thead>
                <tbody data-testid="reports-summary-body">
                  {summary.rows.map((r) => (
                    <tr key={r.ward_code} className="border-t border-border hover:bg-white/[0.03]">
                      <td className="px-5 py-2.5">
                        <div className="font-medium">{r.ward_name}</div>
                        <div className="text-[10px] mono text-muted-foreground">{r.ward_code}</div>
                      </td>
                      <td className="px-5 py-2.5 text-right mono">{numFmt(r.total_properties)}</td>
                      <td className="px-5 py-2.5 text-right mono text-red-400">{numFmt(r.unassessed)}</td>
                      <td className="px-5 py-2.5 text-right mono text-amber-400">{numFmt(r.alerts_pending)}</td>
                      <td className="px-5 py-2.5 text-right mono text-emerald-400">{inr(r.revenue_recoverable)}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-border bg-white/[0.03]">
                    <td className="px-5 py-3 font-semibold uppercase text-xs tracking-widest">Total</td>
                    <td className="px-5 py-3 text-right mono font-semibold">{numFmt(summary.totals.total_properties)}</td>
                    <td className="px-5 py-3 text-right mono font-semibold text-red-400">{numFmt(summary.totals.unassessed)}</td>
                    <td className="px-5 py-3 text-right mono font-semibold text-amber-400">{numFmt(summary.totals.alerts_pending)}</td>
                    <td className="px-5 py-3 text-right mono font-semibold text-emerald-400">{inr(summary.totals.revenue_recoverable)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-md border border-border bg-card overflow-hidden">
            <div className="px-5 py-4 border-b border-border">
              <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Detection History</div>
              <div className="text-base font-semibold">Last 50 detections</div>
            </div>
            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-sm">
                <thead className="bg-white/[0.02] text-[11px] uppercase tracking-widest text-muted-foreground sticky top-0">
                  <tr>
                    <th className="text-left px-5 py-2.5">When</th>
                    <th className="text-left px-5 py-2.5">Owner</th>
                    <th className="text-left px-5 py-2.5">Ward</th>
                    <th className="text-right px-5 py-2.5">Confidence</th>
                    <th className="text-center px-5 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.id} className="border-t border-border">
                      <td className="px-5 py-2 mono text-xs text-muted-foreground">
                        {new Date(h.created_at).toLocaleString()}
                      </td>
                      <td className="px-5 py-2">{h.owner_name}</td>
                      <td className="px-5 py-2">{h.ward_name}</td>
                      <td className="px-5 py-2 text-right mono">{Math.round(h.confidence * 100)}%</td>
                      <td className="px-5 py-2 text-center">
                        <span className="text-[10px] uppercase tracking-widest text-muted-foreground">{h.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function MiniStat({ label, value, tone = "default" }) {
  const tones = {
    default: "border-border",
    success: "border-emerald-500/30 bg-emerald-500/5",
    warning: "border-amber-500/30 bg-amber-500/5",
    danger:  "border-red-500/30 bg-red-500/5",
  };
  return (
    <div className={`rounded-md border p-4 ${tones[tone]}`}>
      <div className="text-[11px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight">{value}</div>
    </div>
  );
}
