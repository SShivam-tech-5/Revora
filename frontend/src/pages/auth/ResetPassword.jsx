import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { authApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import RevoraLogo from "../../components/RevoraLogo";
import { Lock, Eye, EyeOff, ArrowLeft, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [doneMsg, setDoneMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await authApi.resetPassword({ token, password });
      setDoneMsg(data.message || "Password updated successfully.");
      setTimeout(() => navigate("/login"), 2000);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 text-slate-900 font-sans p-6 sm:p-10">
      <div className="max-w-md w-full mx-auto flex items-center justify-between mb-4">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 py-1.5 px-3 rounded-lg hover:bg-slate-100">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
        </Link>
        <span className="text-xs font-mono text-slate-400">Account Recovery</span>
      </div>

      <div className="max-w-md w-full mx-auto my-auto">
        <div className="flex items-center justify-center mb-7">
          <RevoraLogo size="md" badge="RESET" />
        </div>

        <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-200 p-7 sm:p-9">
          {!token ? (
            <div className="text-center py-4">
              <div className="h-12 w-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 mb-2">Reset Token Missing</h2>
              <p className="text-sm text-slate-600 mb-6">
                Please open the full password reset link sent to your email address.
              </p>
              <Link to="/login" className="inline-flex items-center justify-center bg-slate-900 text-white text-sm font-semibold py-2.5 px-5 rounded-xl">
                Go to Sign in
              </Link>
            </div>
          ) : doneMsg ? (
            <div className="text-center py-4">
              <div className="h-12 w-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-bold text-slate-900 mb-2">Password Reset Complete</h2>
              <p className="text-sm text-slate-600 mb-2">{doneMsg}</p>
              <p className="text-xs text-slate-400">Redirecting to sign in…</p>
            </div>
          ) : (
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mb-1">Set a new password</h1>
              <p className="text-sm text-slate-600 mb-5">Choose a strong password of at least 8 characters.</p>

              {error && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">New Password</label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPwd ? "text" : "password"}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                      {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">Confirm Password</label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPwd ? "text" : "password"}
                      required
                      minLength={8}
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      placeholder="Repeat new password"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm py-3 px-4 rounded-xl disabled:opacity-50"
                >
                  {loading ? "Updating Password…" : <><span>Update Password</span><ArrowRight className="h-4 w-4" /></>}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
      <div className="h-6" />
    </div>
  );
}
