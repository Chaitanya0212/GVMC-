import { NavLink, useNavigate } from "react-router-dom";
import { useState } from "react";
import { toast } from "sonner";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import {
  ChartPieSlice, Buildings, MapTrifold, Bell, FileText, GearSix,
  MagnifyingGlassMinus, SignOut, Sun, Moon, ShieldCheck, Lightning
} from "@phosphor-icons/react";

const NAV = [
  { to: "/",          label: "Dashboard",          icon: ChartPieSlice,   testid: "nav-dashboard" },
  { to: "/wards",     label: "Ward Overview",      icon: Buildings,       testid: "nav-wards" },
  { to: "/detection", label: "Property Detection", icon: MagnifyingGlassMinus, testid: "nav-detection" },
  { to: "/map",       label: "Interactive Map",    icon: MapTrifold,      testid: "nav-map" },
  { to: "/alerts",    label: "Alerts",             icon: Bell,            testid: "nav-alerts" },
  { to: "/reports",   label: "Reports",            icon: FileText,        testid: "nav-reports" },
  { to: "/settings",  label: "Settings",           icon: GearSix,         testid: "nav-settings" },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [running, setRunning] = useState(false);

  const runDemo = async () => {
    setRunning(true);
    const t = toast.loading("Demo Mode: running AI change detection on GVMC satellite tiles...");
    try {
      const { data } = await api.post("/detection/demo");
      toast.success(
        `Detected ${data.detected} new buildings · Est. revenue ₹${data.estimated_revenue.toLocaleString("en-IN")}`,
        { id: t, duration: 4000 }
      );
      navigate("/map?fromDemo=1");
    } catch (e) {
      toast.error("Demo failed. Please try again.", { id: t });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Sidebar */}
      <aside className="relative grain w-64 shrink-0 border-r border-border bg-[hsl(var(--card))] hidden md:flex flex-col">
        <div className="px-5 py-5 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 grid place-items-center bg-primary/15 border border-primary/30 rounded-md">
              <ShieldCheck size={20} weight="fill" className="text-primary" />
            </div>
            <div className="leading-tight">
              <div className="text-[13px] font-semibold tracking-wide">GVMC</div>
              <div className="text-[10px] text-muted-foreground uppercase tracking-widest">Change Engine</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-2.5 py-4 space-y-0.5 relative z-10">
          {NAV.map(({ to, label, icon: Icon, testid }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              data-testid={testid}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                  isActive
                    ? "bg-primary/12 text-foreground border border-primary/25"
                    : "text-muted-foreground hover:text-foreground hover:bg-white/5 border border-transparent"
                }`
              }
            >
              <Icon size={17} weight="regular" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-border relative z-10">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="h-8 w-8 rounded-full bg-primary/20 border border-primary/40 grid place-items-center text-xs font-semibold">
              {user?.name?.[0] || "O"}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium truncate">{user?.name || "Officer"}</div>
              <div className="text-[10px] text-muted-foreground truncate">{user?.email}</div>
            </div>
            <button
              data-testid="btn-logout"
              onClick={logout}
              className="p-1.5 rounded hover:bg-white/5 text-muted-foreground hover:text-foreground"
              title="Logout"
            >
              <SignOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-14 border-b border-border flex items-center justify-between px-5 gap-4 bg-background/70 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Greater Visakhapatnam Municipal Corporation</div>
            <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium border border-primary/30 bg-primary/10 text-primary rounded">
              LIVE
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              data-testid="btn-demo-mode"
              onClick={runDemo}
              disabled={running}
              className="demo-glow inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-60 transition-colors"
            >
              <Lightning size={15} weight="fill" />
              {running ? "Running..." : "Demo Mode"}
            </button>
            <button
              data-testid="btn-theme-toggle"
              onClick={toggle}
              className="p-2 rounded-md border border-border hover:bg-white/5"
              title="Toggle theme"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-auto">{children}</main>
      </div>
    </div>
  );
}
