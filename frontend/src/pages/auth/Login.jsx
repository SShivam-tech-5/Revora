import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation, Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { authApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import RevoraLogo from "../../components/RevoraLogo";
import {
  Zap,
  ArrowRight,
  ArrowLeft,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  CheckCircle2,
  ShieldCheck,
  Check,
  AlertCircle,
  Building2,
  Users,
  FolderKanban,
  MessageSquare,
  Sparkles,
  Info,
  Clock,
  Radio,
  KeyRound,
  Laptop
} from "lucide-react";

export default function Login({ defaultMode = "login" }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { login, register, inactiveInfo, setInactiveInfo, user, loading: authLoading } = useAuth();

  // Detect mode based on URL or prop
  const isRegisterRoute = location.pathname === "/register" || defaultMode === "register";
  const [mode, setMode] = useState(isRegisterRoute ? "register" : "login");

  // Form states — ALL hooks must be declared before any conditional return
  const [loginForm, setLoginForm]       = useState({ email: "", password: "" });
  const [registerForm, setRegisterForm] = useState({ name: "", email: "", password: "", company: "" });
  const [showPassword, setShowPassword]       = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError]           = useState("");
  const [loading, setLoading]       = useState(false);
  const [reactivateMsg, setReactivateMsg] = useState("");
  const [forgotOpen, setForgotOpen]       = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMsg, setForgotMsg]         = useState("");
  const [forgotErr, setForgotErr]         = useState("");
  const [activeDemo, setActiveDemo]       = useState(null);
  const [leftTab, setLeftTab]             = useState("milestones");

  // Keep mode in sync if user navigates with back/forward buttons
  useEffect(() => {
    if (location.pathname === "/register") {
      setMode("register");
    } else if (location.pathname === "/login") {
      setMode("login");
    }
  }, [location.pathname]);

  // Redirect already-logged-in users back to their previous page
  // (placed after all hooks to comply with React Rules of Hooks)
  if (!authLoading && user) {
    const fromStorage = sessionStorage.getItem("revora_redirect_after_login");
    if (fromStorage) sessionStorage.removeItem("revora_redirect_after_login");
    return <Navigate to={fromStorage || location.state?.from?.pathname || `/${user.role}`} replace />;
  }

  // Mode switcher handler with URL sync
  const handleModeChange = (newMode) => {
    setError("");
    setMode(newMode);
    if (newMode === "register" && location.pathname !== "/register") {
      navigate("/register", { replace: true });
    } else if (newMode === "login" && location.pathname !== "/login") {
      navigate("/login", { replace: true });
    }
  };

  // Quick demo credentials
  const fillDemo = (role) => {
    handleModeChange("login");
    setActiveDemo(role);
    setError("");
    if (role === "admin") {
      setLoginForm({ email: "admin1234@gmail.com", password: "Admin1234" });
    } else if (role === "developer") {
      setLoginForm({ email: "dev1234@gmail.com", password: "Dev12345" });
    } else if (role === "client") {
      setLoginForm({ email: "client1234@gmail.com", password: "Client1234" });
    }
  };

  // Login submission
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setReactivateMsg("");
    setLoading(true);

    try {
      const result = await login(loginForm.email, loginForm.password);
      if (result.success) {
        // Priority: react-router state → sessionStorage (token-expired redirect) → role default
        const fromState    = location.state?.from?.pathname;
        const fromStorage  = sessionStorage.getItem("revora_redirect_after_login");
        sessionStorage.removeItem("revora_redirect_after_login");
        navigate(fromState || fromStorage || `/${result.user.role}`, { replace: true });
      } else if (!result.inactive) {
        setError(result.message || "Invalid email or password");
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Register submission
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await register({
        name: registerForm.name,
        email: registerForm.email,
        password: registerForm.password,
      });
      if (result.success) {
        navigate("/client", { replace: true });
      } else {
        setError(result.message || "Failed to create account");
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Forgot password submission — always uses the entered Work Email (verified in DB)
  const handleForgotPassword = async () => {
    const emailToSend = (loginForm.email || "").trim();
    if (!emailToSend) {
      setForgotErr("Enter your registered work email in the field above first.");
      return;
    }
    setForgotErr("");
    setForgotMsg("");
    setForgotLoading(true);
    try {
      const { data } = await authApi.forgotPassword(emailToSend);
      setForgotMsg(data.message || "Password reset link sent to your registered email.");
    } catch (err) {
      setForgotErr(getErrorMessage(err));
    } finally {
      setForgotLoading(false);
    }
  };

  // Reactivation request
  const requestReactivation = async () => {
    if (!inactiveInfo?.publicUserId) return;
    try {
      await authApi.requestReactivation({ publicUserId: inactiveInfo.publicUserId });
      setReactivateMsg("Reactivation request sent. An administrator will review your account shortly.");
    } catch (err) {
      setReactivateMsg(getErrorMessage(err));
    }
  };

  // Password strength calculation
  const getPasswordStrength = (pwd) => {
    if (!pwd) return { score: 0, label: "Empty", percent: 0, color: "bg-slate-200" };
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;

    if (score <= 1) return { score: 1, label: "Weak", percent: 25, color: "bg-red-500", text: "text-red-600" };
    if (score === 2) return { score: 2, label: "Fair", percent: 50, color: "bg-amber-500", text: "text-amber-600" };
    if (score === 3) return { score: 3, label: "Good", percent: 75, color: "bg-blue-500", text: "text-blue-600" };
    return { score: 4, label: "Strong", percent: 100, color: "bg-blue-600", text: "text-blue-600" };
  };

  const strength = getPasswordStrength(registerForm.password);

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 font-sans selection:bg-blue-600 selection:text-white">

      {/* ─── LEFT SHOWCASE PANEL (Desktop) ─────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-[48%] xl:w-[44%] relative flex-col justify-between p-10 xl:p-14 bg-slate-900 text-white overflow-hidden border-r border-slate-800">
        {/* Subtle geometric dot pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:24px_24px] opacity-40 pointer-events-none" />

        {/* Ambient glow accent */}
        <div className="absolute -top-24 -left-24 h-96 w-96 rounded-full bg-blue-600/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />

        {/* Top brand header */}
        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" className="group">
            <RevoraLogo size="md" dark={true} />
          </Link>

          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800/80 border border-slate-700/80 text-xs font-mono text-slate-300">
            <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
            <span>v2.0 LIVE</span>
          </div>
        </div>

        {/* Middle interactive showcase */}
        <div className="relative z-10 my-auto py-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-900/40 border border-blue-700/50 text-blue-300 text-xs font-semibold mb-4">
            <Sparkles className="h-3.5 w-3.5 text-blue-400" />
            <span>Agency & Client Delivery Operating System</span>
          </div>

          <h2 className="text-3xl xl:text-4xl font-extrabold text-white tracking-tight leading-tight mb-4">
            Total transparency for every stage of your build.
          </h2>

          <p className="text-slate-300 text-sm leading-relaxed mb-7 max-w-lg">
            Say goodbye to endless status emails and lost feedback. Revora gives clients and teams real-time milestone tracking, task boards, and direct chat in one unified workspace.
          </p>

          {/* Interactive tabs in showcase */}
          <div className="flex items-center gap-2 mb-4 p-1 rounded-xl bg-slate-800/80 border border-slate-700 max-w-md">
            {[
              { id: "milestones", label: "Pipeline", icon: FolderKanban },
              { id: "chat",       label: "Live Chat", icon: MessageSquare },
              { id: "security",   label: "RBAC & Security", icon: ShieldCheck },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setLeftTab(id)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-medium transition-all ${
                  leftTab === id
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-white hover:bg-slate-700/50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Showcase visual card */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4.5 max-w-md shadow-2xl backdrop-blur-sm">
            {leftTab === "milestones" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-800">
                  <span className="font-semibold text-slate-200">Active Delivery Rail</span>
                  <span className="font-mono text-blue-400 font-bold">75% Completed</span>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <span className="flex items-center gap-2 text-slate-300">
                      <CheckCircle2 className="h-4 w-4 text-blue-500" />
                      Design & Architecture Signoff
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-900/50 text-blue-300 border border-blue-700/40">Approved</span>
                  </div>
                  <div className="flex items-center justify-between text-xs p-2 rounded-lg bg-blue-950/40 border border-blue-800/50">
                    <span className="flex items-center gap-2 text-white font-medium">
                      <Clock className="h-4 w-4 text-blue-400 animate-spin" style={{ animationDuration: "3s" }} />
                      Core API & WebSocket Messaging
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-600 text-white">In Progress</span>
                  </div>
                </div>
              </div>
            )}

            {leftTab === "chat" && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-800">
                  <span className="font-semibold text-slate-200">Direct Workspace Channel</span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-blue-400 font-mono">
                    <Radio className="h-3 w-3 animate-pulse" /> Connected
                  </span>
                </div>
                <div className="flex gap-2">
                  <div className="h-6 w-6 rounded-full bg-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-200 shrink-0">CL</div>
                  <div className="bg-slate-900 p-2 rounded-lg rounded-tl-none border border-slate-800 text-[11px] text-slate-300">
                    Latest auth preview looks razor sharp! When can we test the role switcher?
                  </div>
                </div>
                <div className="flex gap-2 justify-end">
                  <div className="bg-blue-600 p-2 rounded-lg rounded-tr-none text-[11px] text-white max-w-[85%]">
                    Ready now — you can switch between Admin, Dev, and Client with one click!
                  </div>
                </div>
              </div>
            )}

            {leftTab === "security" && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-800">
                  <span className="font-semibold text-slate-200">Security & Permissions</span>
                  <span className="text-[10px] font-mono text-slate-400">SOC2 Type II</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <span className="text-[11px] text-slate-400 block mb-0.5 font-mono">RBAC</span>
                    <span className="font-semibold text-slate-200">3 Isolated Roles</span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <span className="text-[11px] text-slate-400 block mb-0.5 font-mono">Encryption</span>
                    <span className="font-semibold text-slate-200">AES-256 at rest</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Social Proof Quote */}
          <div className="mt-7 pt-6 border-t border-slate-800/80 flex items-start gap-3">
            <div className="h-9 w-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-slate-300 shrink-0">
              SV
            </div>
            <div>
              <p className="text-xs text-slate-300 italic mb-1">
                "Revora eliminated 90% of back-and-forth status meetings. Our clients know exactly where their project stands 24/7."
              </p>
              <p className="text-[11px] font-medium text-slate-400 font-mono">
                Shivam Verma — Technical Lead & Super Admin
              </p>
            </div>
          </div>
        </div>

        {/* Bottom footer specs */}
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-500 font-mono">
          <span>© {new Date().getFullYear()} Revora. All rights reserved.</span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-400" /> Enterprise-ready
          </span>
        </div>
      </div>

      {/* ─── RIGHT FORM PANEL ─────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-12 overflow-y-auto">
        {/* Top utility row */}
        <div className="max-w-md w-full mx-auto flex items-center justify-between mb-6">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors py-1.5 px-3 rounded-lg hover:bg-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to website
          </Link>

          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="h-2 w-2 rounded-full bg-emerald-500 inline-block" />
            <span className="hidden sm:inline">Systems operational</span>
          </div>
        </div>

        {/* Main Auth Container */}
        <div className="max-w-md w-full mx-auto my-auto">
          {/* Mobile Brand Logo */}
          <div className="lg:hidden flex items-center justify-center mb-6">
            <RevoraLogo size="md" />
          </div>

          {/* Quick Demo Credentials Bar */}
          <div className="mb-6 bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-blue-600" />
                Quick-test demo credentials:
              </span>
              <span className="text-[10px] font-mono text-slate-400">1-click fill</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillDemo("admin")}
                className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all border text-center ${
                  activeDemo === "admin"
                    ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                    : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                }`}
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => fillDemo("developer")}
                className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all border text-center ${
                  activeDemo === "developer"
                    ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                    : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                }`}
              >
                Developer
              </button>
              <button
                type="button"
                onClick={() => fillDemo("client")}
                className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all border text-center ${
                  activeDemo === "client"
                    ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                    : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                }`}
              >
                Client
              </button>
            </div>
            <div className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-1 text-[11px] font-mono text-slate-600">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate"><strong className="text-slate-800 font-sans">Admin:</strong> admin1234@gmail.com</span>
                <span className="shrink-0">Admin1234</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate"><strong className="text-slate-800 font-sans">Dev:</strong> dev1234@gmail.com</span>
                <span className="shrink-0">Dev12345</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate"><strong className="text-slate-800 font-sans">Client:</strong> client1234@gmail.com</span>
                <span className="shrink-0">Client1234</span>
              </div>
            </div>
          </div>

          {/* Card Container */}
          <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-200 p-7 sm:p-9">
            {/* Segmented Mode Selector Tabs */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200 mb-7">
              <button
                type="button"
                onClick={() => handleModeChange("login")}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                  mode === "login"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => handleModeChange("register")}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                  mode === "register"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Create Account
              </button>
            </div>

            {/* Title & Subtitle */}
            <div className="mb-6">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {mode === "login" ? "Welcome back" : "Create client workspace"}
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                {mode === "login"
                  ? "Access your projects, milestones, and direct chat."
                  : "Start managing your deliverables with complete transparency."}
              </p>
            </div>

            {/* Error Banner */}
            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div className="flex-1 font-medium">{error}</div>
              </div>
            )}

            {/* Inactive Account Warning & Reactivation */}
            {inactiveInfo && (
              <div className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <div className="flex items-center gap-2 font-bold mb-1">
                  <AlertCircle className="h-4 w-4 text-amber-600" />
                  Account Inactive
                </div>
                <p className="text-amber-800 mb-2 leading-relaxed">
                  {inactiveInfo.message} (User ID: <span className="font-mono font-bold">{inactiveInfo.publicUserId}</span>)
                </p>
                <button
                  type="button"
                  onClick={requestReactivation}
                  className="font-bold text-blue-600 hover:text-blue-800 underline underline-offset-2"
                >
                  Request immediate reactivation →
                </button>
                {reactivateMsg && (
                  <p className="mt-2 font-medium text-slate-800 bg-white/80 p-2 rounded border border-amber-200">
                    {reactivateMsg}
                  </p>
                )}
              </div>
            )}

            {/* ─── 1. SIGN IN FORM ────────────────────────────────────────── */}
            {mode === "login" && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                    Work Email
                  </label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={loginForm.email}
                      onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                      placeholder="you@company.com"
                      autoComplete="email"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setForgotOpen(!forgotOpen)}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={loginForm.password}
                      onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* Interactive Forgot Password Reset Panel (auto-uses registered Work Email) */}
                {forgotOpen && (
                  <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 space-y-2.5 animate-fade-in">
                    <p className="font-semibold flex items-center gap-1.5">
                      <Info className="h-3.5 w-3.5 text-blue-600" /> Reset Password via Registered Email
                    </p>
                    <p className="text-slate-600 leading-relaxed">
                      {loginForm.email.trim()
                        ? "We will automatically send a 1-hour reset link if this email is registered with an active Revora account."
                        : "Enter your registered work email in the field above, then click Send Reset Link."}
                    </p>
                    {forgotErr && (
                      <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-red-700 font-medium">
                        {forgotErr}
                      </div>
                    )}
                    {forgotMsg && (
                      <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium">
                        {forgotMsg}
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <div className="flex-1 min-w-0 truncate rounded-lg border border-blue-200 bg-white/80 px-2.5 py-1.5 text-xs text-slate-700 font-mono">
                        {loginForm.email.trim() || "Enter work email above"}
                      </div>
                      <button
                        type="button"
                        onClick={handleForgotPassword}
                        disabled={forgotLoading || !loginForm.email.trim()}
                        className="shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
                      >
                        {forgotLoading ? "Sending…" : "Send Reset Link"}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                    />
                    <span>Remember this browser for 30 days</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-sm py-3 px-4 rounded-xl transition-all shadow-sm hover:shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Authenticating…</span>
                    </>
                  ) : (
                    <>
                      <span>Sign in to Revora</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* ─── 2. CREATE CLIENT ACCOUNT FORM ───────────────────────────── */}
            {mode === "register" && (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={registerForm.name}
                      onChange={(e) => setRegisterForm({ ...registerForm, name: e.target.value })}
                      placeholder="Jordan Rivera"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                    Work Email
                  </label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={registerForm.email}
                      onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                      placeholder="jordan@company.com"
                      autoComplete="email"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showRegPassword ? "text" : "password"}
                      required
                      minLength={8}
                      value={registerForm.password}
                      onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                      placeholder="At least 8 characters"
                      autoComplete="new-password"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword(!showRegPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showRegPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>

                  {/* Password strength visual indicator */}
                  {registerForm.password && (
                    <div className="mt-2 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-slate-500">Security:</span>
                        <span className={`font-semibold ${strength.text}`}>{strength.label}</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
                        <div
                          className={`h-full transition-all duration-300 ${strength.color}`}
                          style={{ width: `${strength.percent}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Developer invitation notice badge */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2.5">
                  <Laptop className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                  <div className="leading-relaxed">
                    <span className="font-semibold text-slate-800">Developer?</span> Developers join via email invite.{" "}
                    <Link to="/accept-invite" className="text-blue-600 font-semibold hover:underline">
                      Activate invite token →
                    </Link>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-sm py-3 px-4 rounded-xl transition-all shadow-sm hover:shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Creating workspace…</span>
                    </>
                  ) : (
                    <>
                      <span>Create Client Account</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Switch Mode Prompt */}
            <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-600">
              {mode === "login" ? (
                <span>
                  Don't have a workspace yet?{" "}
                  <button
                    type="button"
                    onClick={() => handleModeChange("register")}
                    className="text-blue-600 font-semibold hover:underline underline-offset-2"
                  >
                    Create a client account
                  </button>
                </span>
              ) : (
                <span>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => handleModeChange("login")}
                    className="text-blue-600 font-semibold hover:underline underline-offset-2"
                  >
                    Sign in here
                  </button>
                </span>
              )}
            </div>
          </div>

          {/* Legal / Security disclaimer */}
          <div className="mt-6 text-center space-y-2">
            <p className="text-[11px] text-slate-500">
              Protected by 256-bit SSL encryption. By continuing you agree to Revora's{" "}
              <span className="underline cursor-pointer hover:text-slate-800">Terms of Service</span>
              {" & "}
              <span className="underline cursor-pointer hover:text-slate-800">Privacy Policy</span>.
            </p>
          </div>
        </div>

        {/* Empty bottom spacer for symmetrical alignment */}
        <div className="hidden lg:block h-6" />
      </div>
    </div>
  );
}

// Retain legacy AuthLayout export for backwards compatibility with any nested components
export function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 font-sans">
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-8 sm:p-10">
          <div className="mb-6">
            <Link to="/" className="inline-block mb-4 group">
              <RevoraLogo size="sm" showBadge={false} />
            </Link>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
            {subtitle && <p className="text-sm text-slate-600 mt-1">{subtitle}</p>}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
