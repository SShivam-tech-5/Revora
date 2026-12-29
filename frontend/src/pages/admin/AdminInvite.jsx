import { useEffect, useState, useCallback } from "react";
import {
  Mail, RefreshCw, Ban, RotateCw, CheckCircle2, AlertTriangle,
  Clock, XCircle, FolderKanban, Sparkles, Send, Server, Copy, Check
} from "lucide-react";
import { adminApi, projectApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import { PageHeader, Card, Button, Input, Banner, Spinner } from "../../components/ui";

const STATUS_BADGE = {
  Pending:  "bg-amber-50 text-amber-700 border-amber-200",
  Accepted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Expired:  "bg-slate-100 text-slate-600 border-slate-200",
  Revoked:  "bg-red-50 text-red-700 border-red-200",
};

const EMAIL_BADGE = {
  sent:    "bg-blue-50 text-blue-700 border-blue-200",
  failed:  "bg-rose-50 text-rose-700 border-rose-200",
  pending: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function AdminInvite() {
  const [email, setEmail] = useState("");
  const [projectId, setProjectId] = useState("");
  const [projects, setProjects] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [loadingList, setLoadingList] = useState(true);
  const [sending, setSending] = useState(false);
  const [actingId, setActingId] = useState(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [smtpStatus, setSmtpStatus] = useState(null);
  const [testTo, setTestTo] = useState("");
  const [testingMail, setTestingMail] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [testError, setTestError] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  const loadData = useCallback(async () => {
    setLoadingList(true);
    try {
      const [invRes, projRes, mailRes] = await Promise.all([
        adminApi.listInvitations(),
        projectApi.list({ limit: 100 }),
        adminApi.emailStatus().catch(() => null),
      ]);
      setInvitations(invRes.data.data || []);
      setProjects(projRes.data.data || []);
      if (mailRes?.data?.data) setSmtpStatus(mailRes.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoadingList(false);
    }
  }, []);

  const handleTestEmail = async (e) => {
    e.preventDefault();
    setTestingMail(true);
    setTestError("");
    setTestResult(null);
    try {
      const { data } = await adminApi.sendTestEmail(testTo.trim());
      setTestResult(data);
      const statusRes = await adminApi.emailStatus().catch(() => null);
      if (statusRes?.data?.data) setSmtpStatus(statusRes.data.data);
    } catch (err) {
      setTestError(getErrorMessage(err));
    } finally {
      setTestingMail(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError("");
    setResult(null);
    try {
      const payload = { email: email.trim() };
      if (projectId) payload.projectId = projectId;
      const { data } = await adminApi.inviteDeveloper(payload);
      setResult(data.data);
      setEmail("");
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const handleResend = async (id) => {
    setActingId(id);
    setError("");
    setResult(null);
    try {
      const { data } = await adminApi.resendInvitation(id);
      setResult(data.data);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActingId(null);
    }
  };

  const handleRevoke = async (id) => {
    if (!window.confirm("Revoke this developer invitation? The link will stop working immediately.")) return;
    setActingId(id);
    setError("");
    try {
      await adminApi.revokeInvitation(id);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActingId(null);
    }
  };

  const filtered = statusFilter === "All"
    ? invitations
    : invitations.filter((i) => i.status === statusFilter);

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        eyebrow="Admin"
        title="Invite Developer"
        description="Enter a developer's email address and let Revora AI Agent automate validation, secure token creation, project assignment, and email delivery."
      />

      {/* Invite Form */}
      <Card className="p-6 max-w-2xl">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-blue-600 mb-4">
          <Sparkles className="h-3.5 w-3.5" />
          <span>AUTOMATED DEVELOPER ONBOARDING</span>
        </div>

        {error && <Banner variant="error" className="mb-4">{error}</Banner>}

        {result && (
          <Banner variant={result.emailDelivered ? "success" : "warning"} className="mb-4">
            <div className="flex items-start gap-2">
              {result.emailDelivered ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              )}
              <div className="text-xs space-y-1 flex-1 min-w-0">
                <p className="font-bold">
                  {result.emailDelivered
                    ? `Invitation email sent to ${result.email || "developer"}`
                    : `Invitation created, but email delivery failed`}
                </p>
                {result.emailError && (
                  <p className="text-rose-700 font-medium break-words">{result.emailError}</p>
                )}
                <p>
                  Expires {new Date(result.expiresAt).toLocaleString()}
                  {result.projectName ? ` · Project: ${result.projectName}` : " · Revora Developer Team"}
                </p>
                {result.emailDelivered && (
                  <p className="text-slate-600">
                    If testing locally, check Spam/Promotions if it doesn't appear in Primary Inbox immediately.
                  </p>
                )}
                {result.inviteUrl && (
                  <div className="pt-2 flex items-center gap-2 min-w-0">
                    <code className="flex-1 min-w-0 truncate text-[11px] bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700">
                      {result.inviteUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(result.inviteUrl);
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 1500);
                      }}
                      className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-semibold"
                    >
                      {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedLink ? "Copied" : "Copy Link"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </Banner>
        )}

        <form onSubmit={submit} className="space-y-4">
          <Input
            label="Developer Email Address"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="developer@company.com"
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Project / Team Association <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
            >
              <option value="">Revora Developer Team (No specific project)</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>{p.name}</option>
              ))}
            </select>
          </div>

          <Button type="submit" variant="primary" className="w-full" disabled={sending}>
            <Mail className="h-4 w-4" />
            {sending ? "Orchestrating & Sending Invitation…" : "Send Invitation"}
          </Button>
        </form>
      </Card>

      {/* Gmail SMTP Diagnostics & Test Email */}
      <Card className="p-6 max-w-2xl">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900">Gmail SMTP Status & Test Email</h2>
          </div>
          {smtpStatus && (
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
              smtpStatus.verified
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-red-50 text-red-700 border-red-200"
            }`}>
              {smtpStatus.verified ? `VERIFIED (${smtpStatus.host}:${smtpStatus.port})` : "SMTP ERROR"}
            </span>
          )}
        </div>

        {smtpStatus && !smtpStatus.verified && smtpStatus.error && (
          <Banner variant="error" className="mb-4">{smtpStatus.error}</Banner>
        )}
        {testError && <Banner variant="error" className="mb-4">{testError}</Banner>}
        {testResult && (
          <Banner variant="success" className="mb-4">
            <p className="font-bold">{testResult.message}</p>
            <p className="text-xs mt-1 font-mono">Message ID: {testResult.data?.messageId}</p>
          </Banner>
        )}

        <form onSubmit={handleTestEmail} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="email"
            value={testTo}
            onChange={(e) => setTestTo(e.target.value)}
            placeholder="Recipient email (blank = your admin email)"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 outline-none"
          />
          <Button type="submit" variant="outline" disabled={testingMail}>
            <Send className="h-3.5 w-3.5" />
            {testingMail ? "Sending Test…" : "Send Test Email"}
          </Button>
        </form>
      </Card>

      {/* Invitation Management */}
      <Card className="overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Invitation Management</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Track pending, accepted, expired, and revoked developer invitations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {["All", "Pending", "Accepted", "Expired", "Revoked"].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  statusFilter === s
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {s}
              </button>
            ))}
            <button
              onClick={loadData}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
              title="Refresh"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {loadingList ? (
          <div className="flex justify-center py-12"><Spinner size="md" /></div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            No invitations match the selected filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((inv) => {
              const canManage = inv.status === "Pending" || inv.status === "Expired";
              return (
                <div key={inv._id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-slate-900">{inv.email}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${STATUS_BADGE[inv.status] || STATUS_BADGE.Pending}`}>
                        {inv.status}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border uppercase ${EMAIL_BADGE[inv.emailStatus] || EMAIL_BADGE.pending}`}>
                        Email: {inv.emailStatus || "pending"}
                      </span>
                      {inv.isExistingUser && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-indigo-50 text-indigo-700 border border-indigo-200">
                          Existing Developer
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 font-mono">
                      <span className="flex items-center gap-1">
                        <FolderKanban className="h-3.5 w-3.5" />
                        {inv.project?.name || "Revora Developer Team"}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        Invited: {new Date(inv.createdAt).toLocaleDateString()}
                      </span>
                      <span>
                        Expires: {new Date(inv.expiresAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>

                    {inv.emailError && (
                      <p className="text-[11px] text-rose-600 flex items-center gap-1">
                        <XCircle className="h-3.5 w-3.5 shrink-0" />
                        {inv.emailError}
                      </p>
                    )}
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleResend(inv._id)}
                        disabled={actingId === inv._id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 disabled:opacity-50"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                        Resend Invitation
                      </button>
                      <button
                        onClick={() => handleRevoke(inv._id)}
                        disabled={actingId === inv._id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 disabled:opacity-50"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        Revoke
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
