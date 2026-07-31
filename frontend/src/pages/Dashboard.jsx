import { useEffect, useState } from "react";
import api, { inr, numFmt } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { StatCard } from "@/components/StatCard";
import { Buildings, Bell, Warning, CurrencyInr, Clock, TrendUp } from "@phosphor-icons/react";
import { Bar, Doughnut } from "react-chartjs-2";
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement,
  Tooltip, Legend, Title
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend, Title);

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    api.get("/dashboard/stats")
      .then((r) => alive && setStats(r.data))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  if (loading || !stats) {
    return (
      <div className="p-6" data-testid="dashboard-loading">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 rounded-md border border-border animate-pulse bg-white/[0.02]" />
          ))}
        </div>
      </div>
    );
  }

  const barData = {
    labels: stats.wards.map((w) => w.name),
    datasets: [
      {
        label: "Total Properties",
        data: stats.wards.map((w) => w.total_properties),
        backgroundColor: "rgba(0,122,255,0.75)",
        borderRadius: 4,
      },
      {
        label: "Unassessed",
        data: stats.wards.map((w) => w.unassessed),
        backgroundColor: "rgba(239,68,68,0.85)",
        borderRadius: 4,
      },
    ],
  };
  const barOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: "#a1a1aa", font: { size: 11 } } },
      tooltip: { backgroundColor: "#121212", borderColor: "#27272a", borderWidth: 1 },
    },
    scales: {
      x: { ticks: { color: "#a1a1aa", font: { size: 10 } }, grid: { color: "rgba(255,255,255,0.05)" } },
      y: { ticks: { color: "#a1a1aa", font: { size: 10 } }, grid: { color: "rgba(255,255,255,0.05)" } },
    },
  };

  const donutData = {
    labels: ["Assessed", "Unassessed", "Pending"],
    datasets: [
      {
        data: [stats.assessed, stats.unassessed, stats.pending],
        backgroundColor: ["#10b981", "#ef4444", "#f59e0b"],
        borderColor: "#0a0a0a",
        borderWidth: 2,
      },
    ],
  };
  const donutOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: "bottom", labels: { color: "#a1a1aa", font: { size: 11 }, boxWidth: 12 } },
      tooltip: { backgroundColor: "#121212", borderColor: "#27272a", borderWidth: 1 },
    },
    cutout: "68%",
  };

  return (
    <div className="p-6 space-y-6" data-testid="dashboard-page">
      <PageHeader
        title="Revenue Intelligence Dashboard"
        subtitle="AI-detected changes across GVMC wards · Live from OpenCV pipeline"
      />

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard testid="kpi-total-properties" label="Total Properties" value={numFmt(stats.total_properties)}
                  sub={`${numFmt(stats.assessed)} assessed`} icon={Buildings} tone="primary" />
        <StatCard testid="kpi-detected-changes" label="Detected Changes" value={numFmt(stats.total_alerts)}
                  sub={`${numFmt(stats.pending_alerts)} pending review`} icon={TrendUp} tone="default" />
        <StatCard testid="kpi-high-priority" label="High Priority Alerts" value={numFmt(stats.high_priority_alerts)}
                  sub="Confidence ≥ 85%" icon={Warning} tone="danger" />
        <StatCard testid="kpi-estimated-revenue" label="Estimated Revenue" value={inr(stats.estimated_revenue)}
                  sub="Recoverable annually" icon={CurrencyInr} tone="success" />
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-md border border-border p-5 bg-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Ward Statistics</div>
              <div className="text-lg font-semibold tracking-tight">Properties by Ward</div>
            </div>
          </div>
          <div className="h-64">
            <Bar data={barData} options={barOpts} />
          </div>
        </div>

        <div className="rounded-md border border-border p-5 bg-card">
          <div className="mb-4">
            <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Tax Status Split</div>
            <div className="text-lg font-semibold tracking-tight">Assessment Coverage</div>
          </div>
          <div className="h-64">
            <Doughnut data={donutData} options={donutOpts} />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-md border border-border bg-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div>
              <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Ward Overview</div>
              <div className="text-base font-semibold tracking-tight">Revenue potential per ward</div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-white/[0.02] text-[11px] uppercase tracking-widest text-muted-foreground">
                <tr>
                  <th className="text-left px-5 py-2.5">Ward</th>
                  <th className="text-right px-5 py-2.5">Properties</th>
                  <th className="text-right px-5 py-2.5">Unassessed</th>
                  <th className="text-right px-5 py-2.5">Pending Alerts</th>
                  <th className="text-right px-5 py-2.5">Est. Revenue</th>
                </tr>
              </thead>
              <tbody data-testid="ward-table-body">
                {stats.wards.map((w) => (
                  <tr key={w.code} className="border-t border-border hover:bg-white/[0.03]">
                    <td className="px-5 py-2.5">
                      <div className="font-medium">{w.name}</div>
                      <div className="text-[10px] mono text-muted-foreground">{w.code}</div>
                    </td>
                    <td className="px-5 py-2.5 text-right mono">{numFmt(w.total_properties)}</td>
                    <td className="px-5 py-2.5 text-right mono text-red-400">{numFmt(w.unassessed)}</td>
                    <td className="px-5 py-2.5 text-right mono text-amber-400">{numFmt(w.pending_alerts)}</td>
                    <td className="px-5 py-2.5 text-right mono text-emerald-400">{inr(w.estimated_revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-md border border-border bg-card">
          <div className="px-5 py-4 border-b border-border">
            <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Recent Activity</div>
            <div className="text-base font-semibold tracking-tight">Latest detections</div>
          </div>
          <ul className="divide-y divide-border" data-testid="recent-activity-list">
            {stats.recent_activity.slice(0, 8).map((a) => (
              <li key={a.id} className="px-5 py-3 flex items-start gap-3">
                <div className={`mt-1 h-2 w-2 rounded-full ${
                  a.status === "verified" ? "bg-emerald-500" :
                  a.status === "rejected" ? "bg-amber-500" : "bg-red-500"
                }`} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{a.owner_name}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {a.ward_name} · {Math.round((a.confidence || 0) * 100)}% confidence
                  </div>
                </div>
                <Clock size={13} className="text-muted-foreground mt-1" />
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
