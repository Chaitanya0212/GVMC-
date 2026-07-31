import { useTheme } from "@/context/ThemeContext";
import { useAuth } from "@/context/AuthContext";
import { PageHeader } from "@/components/PageHeader";
import { Sun, Moon, User, ShieldCheck, Gauge } from "@phosphor-icons/react";

export default function Settings() {
  const { theme, toggle } = useTheme();
  const { user } = useAuth();

  return (
    <div className="p-6 space-y-6" data-testid="settings-page">
      <PageHeader title="Settings" subtitle="Personalize the command center to your workflow" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-md border border-border p-5 bg-card">
          <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Appearance</div>
          <div className="text-base font-semibold mb-4">Theme</div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {theme === "dark" ? <Moon size={20} className="text-primary" /> : <Sun size={20} className="text-amber-500" />}
              <div>
                <div className="text-sm font-medium">{theme === "dark" ? "Dark mode" : "Light mode"}</div>
                <div className="text-xs text-muted-foreground">
                  Dark mode is recommended for high-contrast satellite imagery review.
                </div>
              </div>
            </div>
            <button
              data-testid="settings-theme-toggle"
              onClick={toggle}
              className="px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-white/5 border border-border rounded-md hover:bg-white/10"
            >
              Switch to {theme === "dark" ? "Light" : "Dark"}
            </button>
          </div>
        </div>

        <div className="rounded-md border border-border p-5 bg-card">
          <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Account</div>
          <div className="text-base font-semibold mb-4">Profile</div>
          <div className="space-y-3 text-sm">
            <Row icon={User} label="Name" value={user?.name} />
            <Row icon={ShieldCheck} label="Role" value={user?.designation || user?.role} />
            <Row icon={Gauge} label="Email" value={user?.email} />
          </div>
        </div>

        <div className="rounded-md border border-border p-5 bg-card lg:col-span-2">
          <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Detection Engine</div>
          <div className="text-base font-semibold mb-4">Pipeline Configuration</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <ConfigCard label="Threshold" value="35" hint="Grayscale absolute-diff threshold" />
            <ConfigCard label="Min. Contour Area" value="400 px" hint="Ignore small changes (noise)" />
            <ConfigCard label="Confidence Floor" value="0.55" hint="Base confidence for accepted contours" />
            <ConfigCard label="Morphology Kernel" value="5 × 5" hint="Open + Close operations" />
            <ConfigCard label="Blur" value="Gaussian 5 × 5" hint="Applied to both inputs" />
            <ConfigCard label="Tile Source" value="OpenStreetMap" hint="Basemap for interactive map" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3">
      <Icon size={16} className="text-muted-foreground" />
      <span className="text-[11px] uppercase tracking-widest text-muted-foreground w-16">{label}</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}

function ConfigCard({ label, value, hint }) {
  return (
    <div className="rounded-md border border-border p-4">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold mono">{value}</div>
      <div className="text-[11px] text-muted-foreground mt-1">{hint}</div>
    </div>
  );
}
