import { useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { ShieldCheck, Lightning, ArrowRight } from "@phosphor-icons/react";

export default function Login() {
  const { user, login, loading } = useAuth();
  const [email, setEmail] = useState("officer@gvmc.gov.in");
  const [password, setPassword] = useState("gvmc123");
  const navigate = useNavigate();

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    try {
      await login(email, password);
      toast.success("Welcome, Revenue Officer.");
      navigate("/");
    } catch (err) {
      toast.error("Invalid credentials. Try the demo account below.");
    }
  };

  return (
    <div className="dark min-h-screen bg-[#0a0a0a] text-white grid md:grid-cols-2">
      {/* Left brand panel */}
      <div className="relative hidden md:flex flex-col justify-between p-10 border-r border-white/10 overflow-hidden">
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 30%, rgba(0,122,255,0.25), transparent 55%), radial-gradient(circle at 80% 70%, rgba(16,185,129,0.15), transparent 60%)",
          }}
        />
        <div className="relative">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 grid place-items-center bg-primary/15 border border-primary/30 rounded-md">
              <ShieldCheck size={22} weight="fill" className="text-primary" />
            </div>
            <div>
              <div className="text-sm font-semibold">GVMC · Revenue Intelligence</div>
              <div className="text-[10px] uppercase tracking-widest text-white/50">Shared Change Detection Engine</div>
            </div>
          </div>
        </div>

        <div className="relative space-y-6">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
            AI-powered <br />
            property assessment <br />
            <span className="text-primary">for civic revenue.</span>
          </h1>
          <p className="text-white/60 max-w-md text-sm leading-relaxed">
            Compare historical and recent satellite imagery to detect newly constructed
            buildings, surface unassessed properties, and estimate recoverable
            municipal revenue in real time.
          </p>
          <div className="flex items-center gap-4 text-[11px] uppercase tracking-widest text-white/40">
            <span>OpenCV Pipeline</span>
            <span className="h-1 w-1 rounded-full bg-white/30" />
            <span>150+ Wards</span>
            <span className="h-1 w-1 rounded-full bg-white/30" />
            <span>Live Dashboard</span>
          </div>
        </div>

        <div className="relative text-[10px] uppercase tracking-widest text-white/40">
          © 2026 · Andhra Pradesh · HackYatra Prototype
        </div>
      </div>

      {/* Right form */}
      <div className="flex items-center justify-center p-6 md:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <div className="text-[10px] uppercase tracking-widest text-white/40 mb-2">Officer Sign-in</div>
            <h2 className="text-3xl font-semibold tracking-tight">Access the Command Center</h2>
            <p className="text-white/50 text-sm mt-2">Authorized personnel only. All actions are audit-logged.</p>
          </div>

          <form onSubmit={submit} className="space-y-4" data-testid="login-form">
            <div>
              <label className="text-[11px] uppercase tracking-widest text-white/50">Official Email</label>
              <input
                data-testid="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full bg-white/5 border border-white/10 rounded-md px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
                placeholder="officer@gvmc.gov.in"
                required
              />
            </div>
            <div>
              <label className="text-[11px] uppercase tracking-widest text-white/50">Password</label>
              <input
                data-testid="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full bg-white/5 border border-white/10 rounded-md px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
                placeholder="••••••••"
                required
              />
            </div>

            <button
              data-testid="login-submit"
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-md py-2.5 text-sm font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors disabled:opacity-60"
            >
              {loading ? "Authenticating..." : "Sign in"}
              <ArrowRight size={16} weight="bold" />
            </button>
          </form>

          <div className="mt-8 p-4 border border-white/10 rounded-md bg-white/[0.02]">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-primary">
              <Lightning size={14} weight="fill" />
              Judge Demo Credentials
            </div>
            <div className="mt-2 mono text-xs text-white/70">
              officer@gvmc.gov.in · gvmc123
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
