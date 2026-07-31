export function StatCard({ label, value, sub, icon: Icon, tone = "default", testid }) {
  const tones = {
    default: "border-border",
    primary: "border-primary/30 bg-primary/5",
    success: "border-emerald-500/30 bg-emerald-500/5",
    warning: "border-amber-500/30 bg-amber-500/5",
    danger:  "border-red-500/30 bg-red-500/5",
  };
  const iconTones = {
    default: "text-muted-foreground",
    primary: "text-primary",
    success: "text-emerald-500",
    warning: "text-amber-500",
    danger:  "text-red-500",
  };
  return (
    <div
      data-testid={testid}
      className={`relative rounded-md border p-5 transition-colors hover:border-white/25 ${tones[tone]}`}
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[11px] uppercase tracking-widest text-muted-foreground">{label}</div>
          <div className="mt-2 text-3xl font-semibold tracking-tight">{value}</div>
          {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
        </div>
        {Icon && <Icon size={20} weight="regular" className={iconTones[tone]} />}
      </div>
    </div>
  );
}
