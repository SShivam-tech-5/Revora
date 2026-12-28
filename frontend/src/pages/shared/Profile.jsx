import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { PageHeader, Input, Button, Card, Banner, Divider } from "../../components/ui";
import { User, Mail, Shield, Hash, Camera, Key, Save, Lock } from "lucide-react";

export default function Profile() {
  const { user } = useAuth();
  const { success, error: toastError } = useToast();
  const [nameForm,  setNameForm]  = useState({ name: user?.name || "" });
  const [passForm,  setPassForm]  = useState({ current: "", next: "", confirm: "" });
  const [saving,    setSaving]    = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [error,     setError]     = useState("");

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

  const changePassword = async (e) => {
    e.preventDefault();
    setError("");
    if (passForm.next !== passForm.confirm) { setError("Passwords don't match"); return; }
    if (passForm.next.length < 8) { setError("Password must be at least 8 characters"); return; }
    setSavingPwd(true);
    await new Promise((r) => setTimeout(r, 800));
    setSavingPwd(false);
    success("Password changed successfully!");
    setPassForm({ current: "", next: "", confirm: "" });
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
        <div className="flex items-center gap-2 mb-5">
          <div className="h-8 w-8 rounded-xl bg-blue-50 flex items-center justify-center">
            <Lock className="h-4 w-4 text-blue-600" />
          </div>
          <h3 className="font-display font-bold text-slate-900">Change password</h3>
        </div>
        {error && <Banner variant="error" className="mb-4">{error}</Banner>}
        <form onSubmit={changePassword} className="space-y-4">
          <Input
            label="Current password"
            type="password"
            value={passForm.current}
            onChange={(e) => setPassForm({ ...passForm, current: e.target.value })}
            placeholder="••••••••"
            leftIcon={Key}
          />
          <Divider />
          <Input
            label="New password"
            type="password"
            value={passForm.next}
            onChange={(e) => setPassForm({ ...passForm, next: e.target.value })}
            placeholder="At least 8 characters"
            leftIcon={Key}
          />
          <Input
            label="Confirm new password"
            type="password"
            value={passForm.confirm}
            onChange={(e) => setPassForm({ ...passForm, confirm: e.target.value })}
            placeholder="Repeat the new password"
            leftIcon={Key}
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
