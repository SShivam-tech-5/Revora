import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { authApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import RevoraLogo from "../../components/RevoraLogo";
import {
  Lock, User, Eye, EyeOff, ArrowRight, ArrowLeft,
  CheckCircle2, AlertCircle, Laptop, FolderKanban
} from "lucide-react";

export default function AcceptInvite() {
  const [params, setParams] = useSearchParams();
  const token = params.get("token") || "";
  const navigate = useNavigate();

  const [manualInput, setManualInput] = useState("");
  const [verifying, setVerifying] = useState(Boolean(token));
  const [inviteInfo, setInviteInfo] = useState(null);
  const [verifyError, setVerifyError] = useState("");

  const [form, setForm] = useState({ name: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setVerifying(true);
    authApi.verifyInvitation(token)
      .then(({ data }) => {
        if (!active) return;
        setInviteInfo(data.data);
        if (data.data?.existingName) {
          setForm((f) => ({ ...f, name: data.data.existingName }));
        }
      })
      .catch((err) => {
        if (active) setVerifyError(getErrorMessage(err));
      })
      .finally(() => {
        if (active) setVerifying(false);
      });
    return () => { active = false; };
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await authApi.acceptInvitation(token, form);
      setSuccess(true);
      setTimeout(() => navigate("/login"), 1800);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 text-slate-900 font-sans p-6 sm:p-10 selection:bg-blue-600 selection:text-white">
      <div className="max-w-md w-full mx-auto flex items-center justify-between mb-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors py-1.5 px-3 rounded-lg hover:bg-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to website
        </Link>
        <span className="text-xs font-mono text-slate-400">Developer Portal</span>
      </div>

      <div className="max-w-md w-full mx-auto my-auto">
        <div className="flex items-center justify-center mb-7">
          <RevoraLogo size="md" badge="INVITE" />
        </div>

        <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-200 p-7 sm:p-9">
          {!token ? (
            <div className="py-2">
              <div className="text-center mb-5">
                <div className="h-12 w-12 rounded-2xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center mx-auto mb-3">
                  <Laptop className="h-6 w-6" />
                </div>
                <h2 className="text-lg font-bold text-slate-900 mb-1">Enter Invitation Token</h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Paste your invitation link or token below to verify and activate your developer access.
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const raw = manualInput.trim();
                  if (!raw) return;
                  let extracted = raw;
                  try {
                    if (raw.includes("token=")) {
                      extracted = new URL(raw).searchParams.get("token") || raw;
                    }
                  } catch {}
                  setParams({ token: extracted });
                }}
                className="space-y-3"
              >
                <input
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Paste invite URL or token…"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm py-2.5 rounded-xl"
                >
                  Verify Invitation
                </button>
              </form>
            </div>
          ) : verifying ? (
            <div className="text-center py-10 space-y-3">
              <span className="h-7 w-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin inline-block" />
              <p className="text-xs font-mono text-slate-500">Verifying invitation token…</p>
            </div>
          ) : verifyError ? (
            <div className="text-center py-4">
              <div className="h-12 w-12 rounded-2xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 mb-2">Invitation Unavailable</h2>
              <p className="text-sm text-slate-600 mb-6 leading-relaxed">{verifyError}</p>
              <Link to="/login" className="inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm py-2.5 px-5 rounded-xl">
                Go to Sign in
              </Link>
            </div>
          ) : success ? (
            <div className="text-center py-4 animate-fade-in">
              <div className="h-12 w-12 rounded-2xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-bold text-slate-900 mb-2">
                {inviteInfo?.isExistingUser ? "Invitation Accepted!" : "Account Activated!"}
              </h2>
              <p className="text-sm text-slate-600 mb-2">
                {inviteInfo?.isExistingUser
                  ? "Your existing developer account has been added to the team. Redirecting to sign in…"
                  : "Your developer account is active. Redirecting you to sign in…"}
              </p>
              <div className="mt-4 flex items-center justify-center">
                <span className="h-5 w-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-5">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold mb-3">
                  <Laptop className="h-3.5 w-3.5" />
                  Developer Invitation
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  {inviteInfo?.isExistingUser ? "Join project team" : "Accept your invitation"}
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  {inviteInfo?.isExistingUser
                    ? `Confirm your existing password for ${inviteInfo.email} to join the team.`
                    : `Create your developer account for ${inviteInfo?.email}.`}
                </p>
              </div>

              {inviteInfo?.projectName && (
                <div className="mb-5 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs text-slate-700">
                  <FolderKanban className="h-4 w-4 text-blue-600 shrink-0" />
                  <span>Project: <strong>{inviteInfo.projectName}</strong> · Role: <strong>Developer</strong></span>
                </div>
              )}

              {error && (
                <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="flex-1 font-medium">{error}</div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {!inviteInfo?.isExistingUser && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="Alex Rivera"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                    {inviteInfo?.isExistingUser ? "Your Existing Password" : "Create Password"}
                  </label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={8}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder={inviteInfo?.isExistingUser ? "Enter your password" : "At least 8 characters"}
                      autoComplete={inviteInfo?.isExistingUser ? "current-password" : "new-password"}
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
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

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm py-3 px-4 rounded-xl transition-all shadow-sm disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Activating workspace…</span>
                    </>
                  ) : (
                    <>
                      <span>{inviteInfo?.isExistingUser ? "Accept & Join Project" : "Activate Developer Account"}</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-600">
            Already have an active account?{" "}
            <Link to="/login" className="text-blue-600 font-semibold hover:underline underline-offset-2">
              Sign in here
            </Link>
          </div>
        </div>

        <p className="mt-6 text-center text-[11px] text-slate-500">
          Protected by 256-bit SSL encryption. Revora Platform.
        </p>
      </div>

      <div className="h-6" />
    </div>
  );
}
