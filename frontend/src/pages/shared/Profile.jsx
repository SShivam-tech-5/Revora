import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { authApi } from "../../api/endpoints";
import { getErrorMessage, setTokens } from "../../api/client";
import { PageHeader, Input, Button, Card, Banner, Divider } from "../../components/ui";
import { User, Mail, Shield, Hash, Camera, Key, Save, Lock, Eye, EyeOff } from "lucide-react";

export default function Profile() {
  const { user, setUser } = useAuth();
  const { success } = useToast();
  const [nameForm,  setNameForm]  = useState({ name: user?.name || "" });
  const [passForm,  setPassForm]  = useState({ current: "", next: "", confirm: "" });
  const [showPwd,   setShowPwd]   = useState({ current: false, next: false, confirm: false });
  const [saving,    setSaving]    = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [error,     setError]     = useState("");
  const [pwdMsg,    setPwdMsg]    = useState("");

  const roleGrad = {
    admin:     "bg-slate-900 text-white",
    developer: "bg-blue-600 text-white",
    client:    "bg-slate-800 text-white",
  };
  const roleClass = roleGrad[user?.role] || roleGrad.admin;

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!nameForm.name.trim()) return;
    setSaving(true);
    await new Promise((r) => setTimeout(r, 800)); // simulate
    setSaving(false);
    success("Profile updated successfully!");
  };

  const toggleShow = (field) => {
    setShowPwd((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const renderEyeButton = (field) => (
    <button
      type="button"
      onClick={() => toggleShow(field)}
      className="text-slate-400 hover:text-slate-600 transition-colors"
      aria-label={showPwd[field] ? "Hide password" : "Show password"}
    >
      {showPwd[field] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  );

  const changePassword = async (e) => {
    e.preventDefault();
    setError("");
    setPwdMsg("");

    if (!passForm.current) { setError("Current password is required"); return; }
    if (passForm.next.length < 8) { setError("New password must be at least 8 characters"); return; }
    if (passForm.next !== passForm.confirm) { setError("New passwords don't match"); return; }
    if (passForm.next === passForm.current) { setError("New password must be different from your current password"); return; }

    setSavingPwd(true);
    try {
      const { data } = await authApi.changePassword({
        currentPassword: passForm.current,
        newPassword: passForm.next,
      });
      if (data?.data?.accessToken || data?.data?.refreshToken) {
        setTokens(data.data.accessToken, data.data.refreshToken);
      }
      if (data?.data?.passwordChangedAt) {
        setUser((prev) => prev ? { ...prev, passwordChangedAt: data.data.passwordChangedAt } : prev);
      }
      const msg = data?.message || "Password changed successfully!";
      setPwdMsg(msg);
      success(msg);
      setPassForm({ current: "", next: "", confirm: "" });
      setShowPwd({ current: false, next: false, confirm: false });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingPwd(false);
    }
  };

  const sendResetToMyEmail = async () => {
    if (!user?.email) return;
    setError("");
    setPwdMsg("");
    setSendingReset(true);
    try {
      const { data } = await authApi.forgotPassword(user.email);
      const msg = data?.message || `Password reset link sent to ${user.email}.`;
      setPwdMsg(msg);
      success(msg);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="max-w-2xl animate-fade-in">
      <PageHeader eyebrow="Account" title="My Profile" description="Manage your personal information and security settings." />

      {/* Avatar + identity card */}
      <Card className="p-6 mb-6">
        <div className="flex items-center gap-5">
          {/* Avatar */}
          <div className="relative">
            <div className={`h-20 w-20 rounded-2xl ${roleClass} flex items-center justify-center font-display font-black text-3xl shadow-sm`}>
              {user?.name?.[0]?.toUpperCase() || "?"}
            </div>
            <button className="absolute -bottom-1.5 -right-1.5 h-7 w-7 rounded-lg bg-blue-600 shadow-sm flex items-center justify-center text-white hover:bg-blue-700 transition-all">
              <Camera className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Info */}
          <div>
            <h2 className="font-display font-black text-2xl text-slate-900">{user?.name}</h2>
            <div className="flex flex-wrap items-center gap-3 mt-2">
              <span className="flex items-center gap-1.5 text-xs text-slate-500">
                <Mail className="h-3.5 w-3.5" /> {user?.email}
              </span>
              <span className="flex items-center gap-1.5 text-xs text-slate-500">
                <Hash className="h-3.5 w-3.5 font-mono" /> {user?.publicUserId}
              </span>
            </div>
            <span className={`inline-flex items-center gap-1.5 mt-2 text-[10px] font-mono font-bold uppercase tracking-widest px-2.5 py-1 rounded-full ${roleClass}`}>
              <Shield className="h-3 w-3" /> {user?.role}
            </span>
          </div>
        </div>
      </Card>

      {/* Edit name */}
      <Card className="p-6 mb-5">
        <div className="flex items-center gap-2 mb-5">
          <div className="h-8 w-8 rounded-xl bg-blue-50 flex items-center justify-center">
            <User className="h-4 w-4 text-blue-600" />
          </div>
          <h3 className="font-display font-bold text-slate-900">Personal info</h3>
        </div>
        <form onSubmit={saveProfile} className="space-y-4">
          <Input
            label="Full name"
            value={nameForm.name}
            onChange={(e) => setNameForm({ name: e.target.value })}
            placeholder="Your full name"
            leftIcon={User}
          />
          <Input
            label="Email address"
            value={user?.email || ""}
            disabled
            leftIcon={Mail}
            hint="Email cannot be changed. Contact your admin."
          />
          <Button type="submit" variant="primary" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </form>
      </Card>

      {/* Change password */}
      <Card className="p-6">
        <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-xl bg-blue-50 flex items-center justify-center">
              <Lock className="h-4 w-4 text-blue-600" />
            </div>
            <div>
              <h3 className="font-display font-bold text-slate-900">Change password</h3>
              {user?.passwordChangedAt && (
                <p className="text-[11px] font-mono text-slate-400">
                  Last changed: {new Date(user.passwordChangedAt).toLocaleString()}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={sendResetToMyEmail}
            disabled={sendingReset}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline disabled:opacity-50"
          >
            {sendingReset ? "Sending reset link…" : "Send reset link to my email"}
          </button>
        </div>
        {error && <Banner variant="error" className="mb-4" onClose={() => setError("")}>{error}</Banner>}
        {pwdMsg && <Banner variant="success" className="mb-4" onClose={() => setPwdMsg("")}>{pwdMsg}</Banner>}
        <form onSubmit={changePassword} className="space-y-4">
          <Input
            label="Current password"
            type={showPwd.current ? "text" : "password"}
            value={passForm.current}
            onChange={(e) => setPassForm({ ...passForm, current: e.target.value })}
            placeholder="••••••••"
            icon={Key}
            rightIcon={renderEyeButton("current")}
            autoComplete="current-password"
          />
          <Divider />
          <Input
            label="New password"
            type={showPwd.next ? "text" : "password"}
            value={passForm.next}
            onChange={(e) => setPassForm({ ...passForm, next: e.target.value })}
            placeholder="At least 8 characters"
            icon={Key}
            rightIcon={renderEyeButton("next")}
            autoComplete="new-password"
          />
          <Input
            label="Confirm new password"
            type={showPwd.confirm ? "text" : "password"}
            value={passForm.confirm}
            onChange={(e) => setPassForm({ ...passForm, confirm: e.target.value })}
            placeholder="Repeat the new password"
            icon={Key}
            rightIcon={renderEyeButton("confirm")}
            autoComplete="new-password"
          />
          <Button type="submit" variant="primary" disabled={savingPwd}>
            <Lock className="h-4 w-4" />
            {savingPwd ? "Updating…" : "Update password"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
