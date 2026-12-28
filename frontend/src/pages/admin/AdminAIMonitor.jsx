import { useEffect, useState, useCallback } from "react";
import {
  ShieldAlert, ShieldCheck, AlertTriangle, Activity,
  CheckCircle2, ArrowUpRight, Filter, RefreshCw, Eye,
  Clock, User, FolderKanban, MessageSquare, Image, Video,
  Zap, Trash2, Edit3, UploadCloud, Flag, FileText, Volume2, Shield
} from "lucide-react";
import { aiAgentApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import { useSocket } from "../../hooks/useSocket";
import { Spinner } from "../../components/ui";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDateTime(date) {
  if (!date) return "—";
  return new Date(date).toLocaleString([], {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function formatRemaining(deadline, status) {
  if (!deadline) return null;
  if (["APPROVED", "REJECTED", "approved", "dismissed"].includes(status)) return null;
  const diff = new Date(deadline).getTime() - Date.now();
  if (diff <= 0) {
    const overMins = Math.floor(Math.abs(diff) / 60000);
    const h = Math.floor(overMins / 60);
    const m = overMins % 60;
    return { text: `OVERDUE by ${h}h ${m}m`, overdue: true };
  }
  const mins = Math.floor(diff / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return { text: `${h}h ${m}m left`, overdue: false, urgent: h < 4 };
}

function RiskBadge({ score, level }) {
  const lvl = (level || "MEDIUM").toUpperCase();
  const styles = {
    CRITICAL: "bg-rose-100 text-rose-800 border-rose-300",
    HIGH:     "bg-red-100 text-red-700 border-red-200",
    MEDIUM:   "bg-amber-100 text-amber-700 border-amber-200",
    LOW:      "bg-emerald-100 text-emerald-700 border-emerald-200",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border font-mono ${styles[lvl] || styles.MEDIUM}`}>
      <span>{lvl}</span>
      <span>•</span>
      <span>{score}/100</span>
    </span>
  );
}

function StatusBadge({ status }) {
  const styles = {
    PENDING_ADMIN_REVIEW: "bg-amber-50 text-amber-700 border-amber-200",
    pending:              "bg-amber-50 text-amber-700 border-amber-200",
    OVERDUE:              "bg-rose-100 text-rose-800 border-rose-300",
    ANALYSIS_FAILED:      "bg-orange-50 text-orange-700 border-orange-200",
    REDACTION_REQUIRED:   "bg-indigo-50 text-indigo-700 border-indigo-200",
    REUPLOAD_REQUIRED:    "bg-purple-50 text-purple-700 border-purple-200",
    APPROVED:             "bg-emerald-50 text-emerald-700 border-emerald-200",
    approved:             "bg-emerald-50 text-emerald-700 border-emerald-200",
    REJECTED:             "bg-red-50 text-red-700 border-red-200",
    dismissed:            "bg-slate-100 text-slate-600 border-slate-200",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border font-mono ${styles[status] || styles.PENDING_ADMIN_REVIEW}`}>
      {status?.replace(/_/g, " ")}
    </span>
  );
}

function ActivityTypeIcon({ type }) {
  const icons = {
    project_message:   <MessageSquare className="h-3.5 w-3.5" />,
    direct_message:    <MessageSquare className="h-3.5 w-3.5" />,
    image_upload:      <Image className="h-3.5 w-3.5" />,
    screenshot_upload: <Image className="h-3.5 w-3.5" />,
    video_upload:      <Video className="h-3.5 w-3.5" />,
    screen_recording:  <Video className="h-3.5 w-3.5" />,
    document_upload:   <FileText className="h-3.5 w-3.5" />,
    audio_upload:      <Volume2 className="h-3.5 w-3.5" />,
  };
  return icons[type] || <Activity className="h-3.5 w-3.5" />;
}

function KpiCard({ label, value, sub, icon: Icon, color = "blue" }) {
  const colorMap = {
    blue:   "bg-blue-50 border-blue-100 text-blue-600",
    red:    "bg-red-50 border-red-100 text-red-600",
    amber:  "bg-amber-50 border-amber-100 text-amber-600",
    green:  "bg-emerald-50 border-emerald-100 text-emerald-600",
    rose:   "bg-rose-50 border-rose-200 text-rose-700",
    slate:  "bg-slate-100 border-slate-200 text-slate-600",
  };
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition-all">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 font-mono">{label}</span>
        <div className={`h-8 w-8 rounded-xl border flex items-center justify-center ${colorMap[color]}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="text-2xl font-extrabold text-slate-900 tracking-tight">{value ?? 0}</div>
      {sub && <p className="text-[11px] text-slate-500 mt-1">{sub}</p>}
    </div>
  );
}

const REVIEWABLE = new Set([
  "PENDING_ADMIN_REVIEW",
  "OVERDUE",
  "ANALYSIS_FAILED",
  "REDACTION_REQUIRED",
  "REUPLOAD_REQUIRED",
  "pending",
]);

// ─── Alert Row ────────────────────────────────────────────────────────────────
function AlertRow({ alert, onDecide }) {
  const [acting, setActing] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [note, setNote] = useState("");
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const isReviewable = REVIEWABLE.has(alert.status);
  const remaining = formatRemaining(alert.reviewDeadline, alert.status);

  const handleDecision = async (action) => {
    if (action === "REJECT" && !window.confirm("Reject and permanently remove this message/content and issue a warning to the sender?")) {
      return;
    }
    setActing(true);
    await onDecide(alert._id, action, note);
    setActing(false);
    setShowNote(false);
  };

  const toggleEvidence = async () => {
    if (detail) {
      setDetail(null);
      return;
    }
    setLoadingDetail(true);
    try {
      const { data } = await aiAgentApi.getAlert(alert._id);
      setDetail(data.data);
    } catch (err) {
      window.alert(getErrorMessage(err));
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <div className={`p-5 border-b border-slate-100 last:border-b-0 transition-colors ${alert.isOverdue ? "bg-rose-50/40" : "hover:bg-slate-50/70"}`}>
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          {/* Top badges */}
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            <span className="font-bold text-sm text-slate-900">{alert.alertTitle}</span>
            <StatusBadge status={alert.status} />
            {alert.escalated && (
              <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold font-mono">
                ESCALATED
              </span>
            )}
            {alert.falsePositive && (
              <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold font-mono">
                FALSE POSITIVE
              </span>
            )}
            {remaining && (
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                remaining.overdue
                  ? "bg-rose-100 text-rose-800 border-rose-300"
                  : remaining.urgent
                    ? "bg-amber-100 text-amber-800 border-amber-300"
                    : "bg-slate-100 text-slate-700 border-slate-200"
              }`}>
                <Clock className="h-3 w-3" />
                {remaining.text}
              </span>
            )}
          </div>

          {/* Detection Reason */}
          <p className="text-xs text-slate-700 leading-relaxed mb-2.5">{alert.aiExplanation}</p>

          {/* Masked Detections & Video Timestamps */}
          {alert.detections?.length > 0 && (
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {alert.detections.map((d, i) => (
                <span key={i} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-red-50 border border-red-200 text-[11px] font-mono text-red-800">
                  <span className="font-bold">{d.category}:</span>
                  <span>{d.masked_value}</span>
                  {d.timestamp && <span className="text-red-600">@ {d.timestamp}</span>}
                </span>
              ))}
            </div>
          )}

          {alert.videoTimestamps?.length > 0 && (
            <div className="mb-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-mono font-bold text-slate-500 uppercase mb-1">Video Detection Timestamps</p>
              <div className="space-y-1">
                {alert.videoTimestamps.map((vt, idx) => (
                  <p key={idx} className="text-xs text-slate-700 font-mono">
                    [{vt.timestamp}] {vt.category} ({vt.maskedValue}) — {vt.description}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Masked preview */}
          {alert.contentSnapshot?.maskedText && (
            <div className="mb-2.5 p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-slate-800">
              <span className="font-mono font-bold text-[10px] text-amber-700 uppercase block mb-0.5">
                Masked Preview (Held from Recipient)
              </span>
              {alert.contentSnapshot.maskedText}
            </div>
          )}

          {/* Media attachment preview */}
          {alert.contentSnapshot?.fileUrl && (
            <div className="mb-2.5 flex items-center gap-2 text-xs text-blue-700 font-mono">
              <ActivityTypeIcon type={alert.activityType} />
              <span>File: {alert.contentSnapshot.fileName || "Uploaded media"}</span>
              <a href={alert.contentSnapshot.fileUrl} target="_blank" rel="noreferrer" className="underline">
                Inspect Evidence ↗
              </a>
            </div>
          )}

          {/* Full admin-only decrypted preview (on-demand over HTTPS) */}
          {detail && (
            <div className="mb-3 p-3 rounded-xl bg-slate-900 text-slate-100 text-xs space-y-1.5">
              <p className="font-mono text-[10px] text-amber-400 uppercase font-bold">
                Admin-Only Decrypted Evidence Preview
              </p>
              <p className="whitespace-pre-wrap break-words">
                {detail.adminEvidenceText || alert.contentSnapshot?.maskedText || "No text payload (media/file only or wiped after rejection)."}
              </p>
              {detail.redactedSuggestion && (
                <p className="text-[11px] text-emerald-300 pt-1 border-t border-slate-700">
                  Suggested Redaction: {detail.redactedSuggestion}
                </p>
              )}
            </div>
          )}

          {/* Metadata row */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-slate-500">
            <span className="flex items-center gap-1">
              <User className="h-3 w-3" />
              Sender: {alert.user?.publicUserId || "USR"} ({alert.user?.role || alert.senderRole || "user"})
            </span>
            {alert.recipient && (
              <span>
                Recipient: {alert.recipient.publicUserId || "USR"} ({alert.recipient.role})
              </span>
            )}
            {alert.project && (
              <span className="flex items-center gap-1">
                <FolderKanban className="h-3 w-3" />
                {alert.project.name} ({String(alert.project._id).slice(-6)})
              </span>
            )}
            <span className="flex items-center gap-1">
              <ActivityTypeIcon type={alert.activityType} />
              {alert.contentType || alert.activityType}
            </span>
            <span>Confidence: {alert.confidence ?? 80}%</span>
            <span>Flagged: {formatDateTime(alert.flaggedAt || alert.createdAt)}</span>
            {alert.reviewDeadline && (
              <span>Deadline: {formatDateTime(alert.reviewDeadline)}</span>
            )}
          </div>

          {showNote && (
            <div className="mt-3">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Reason / admin note for sender & audit log…"
                className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
              />
            </div>
          )}
        </div>

        {/* Right: Risk Score + 6 Admin Actions */}
        <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
          <RiskBadge score={alert.riskScore} level={alert.riskLevel || alert.severity} />

          <button
            onClick={toggleEvidence}
            disabled={loadingDetail}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-blue-600"
          >
            <Eye className="h-3.5 w-3.5" />
            {loadingDetail ? "Loading…" : detail ? "Hide Evidence" : "Inspect Evidence"}
          </button>

          {isReviewable && (
            <div className="flex flex-wrap lg:justify-end gap-1.5 max-w-xs">
              {acting ? (
                <Spinner size="sm" />
              ) : (
                <>
                  <button
                    onClick={() => handleDecision("APPROVE")}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
                  >
                    <CheckCircle2 className="h-3 w-3" /> Approve
                  </button>
                  <button
                    onClick={() => handleDecision("REJECT")}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
                  >
                    <Trash2 className="h-3 w-3" /> Reject
                  </button>
                  <button
                    onClick={() => handleDecision("REQUEST_REDACTION")}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100"
                  >
                    <Edit3 className="h-3 w-3" /> Req. Redaction
                  </button>
                  <button
                    onClick={() => handleDecision("REQUEST_REUPLOAD")}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-purple-700 bg-purple-50 border border-purple-200 rounded-lg hover:bg-purple-100"
                  >
                    <UploadCloud className="h-3 w-3" /> Req. Re-upload
                  </button>
                  <button
                    onClick={() => handleDecision("ESCALATE")}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-orange-700 bg-orange-50 border border-orange-200 rounded-lg hover:bg-orange-100"
                  >
                    <ArrowUpRight className="h-3 w-3" /> Escalate
                  </button>
                  <button
                    onClick={() => handleDecision("MARK_FALSE_POSITIVE")}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200"
                  >
                    <Flag className="h-3 w-3" /> False Positive
                  </button>
                  <button
                    onClick={() => setShowNote((v) => !v)}
                    className="w-full text-[10px] text-slate-400 hover:text-slate-600 text-right pt-0.5"
                  >
                    {showNote ? "Hide reason note" : "+ Add reason / audit note"}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function AdminAIMonitor() {
  const [stats, setStats] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [violations, setViolations] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState("queue"); // "queue" | "violations"

  const [statusFilter, setStatusFilter] = useState("PENDING_QUEUE");
  const [riskFilter, setRiskFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const LIMIT = 15;
  const socketRef = useSocket();

  const fetchDashboard = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    try {
      const [dashRes, violRes] = await Promise.all([
        aiAgentApi.dashboard(),
        aiAgentApi.userViolations(),
      ]);
      setStats(dashRes.data.data);
      setViolations(violRes.data.data || []);
    } catch (err) {
      console.error("Dashboard fetch failed:", err);
    } finally {
      if (showRefresh) setRefreshing(false);
    }
  }, []);

  const fetchAlerts = useCallback(async () => {
    try {
      const params = { page, limit: LIMIT };
      if (statusFilter) params.status = statusFilter;
      if (riskFilter) params.riskLevel = riskFilter;
      if (typeFilter) params.activityType = typeFilter;

      const { data } = await aiAgentApi.listAlerts(params);
      setAlerts(data.data || []);
      setTotal(data.pagination?.total || 0);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, [page, statusFilter, riskFilter, typeFilter]);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      await Promise.allSettled([fetchDashboard(), fetchAlerts()]);
      if (mounted) setLoading(false);
    };
    load();
    return () => { mounted = false; };
  }, [fetchDashboard, fetchAlerts]);

  useEffect(() => {
    if (!loading) fetchAlerts();
  }, [statusFilter, riskFilter, typeFilter, page]); // eslint-disable-line

  // Real-time refresh on socket events
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;
    const reload = () => {
      fetchDashboard();
      fetchAlerts();
    };
    socket.on("ai:alert", reload);
    socket.on("ai:alert_overdue", reload);
    socket.on("ai:alert_reviewed", reload);
    return () => {
      socket.off("ai:alert", reload);
      socket.off("ai:alert_overdue", reload);
      socket.off("ai:alert_reviewed", reload);
    };
  }, [socketRef, fetchDashboard, fetchAlerts]);

  const handleDecide = async (alertId, action, note) => {
    try {
      await aiAgentApi.decideAlert(alertId, { action, note });
      await Promise.all([fetchDashboard(), fetchAlerts()]);
    } catch (err) {
      window.alert(getErrorMessage(err));
    }
  };

  const totalPages = Math.ceil(total / LIMIT);
  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center py-32 space-y-3">
        <Spinner size="lg" />
        <p className="text-xs font-mono text-slate-400">Loading Revora Security AI Dashboard…</p>
      </div>
    );
  }

  const s = stats?.stats || {};

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-emerald-400 text-xs font-mono font-medium mb-3">
              <Zap className="h-3 w-3" />
              <span>REVORA AI AGENT • PRE-DELIVERY PRIVACY GATE</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-1.5">
              Security Review Dashboard
            </h1>
            <p className="text-slate-300 text-sm max-w-2xl">
              Safe content delivers immediately. Flagged or failed scans remain hidden with a strict 24-hour review SLA and never auto-approve.
            </p>
          </div>
          <button
            onClick={() => { fetchDashboard(true); fetchAlerts(); }}
            disabled={refreshing}
            className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold px-4 py-2.5 rounded-xl"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Grid (All 6+ required metrics) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <KpiCard label="Total Flagged"   value={s.totalFlagged}    sub={`${s.totalAnalyses ?? 0} total scans`} icon={Shield}        color="blue" />
        <KpiCard label="Pending Reviews" value={s.pendingReviews}  sub="24h SLA active"                       icon={ShieldAlert}   color="amber" />
        <KpiCard label="Overdue Reviews" value={s.overdueReviews}  sub="Escalated, blocked"                   icon={Clock}         color="rose" />
        <KpiCard label="Critical Alerts" value={s.criticalAlerts}  sub="Secrets / financial"                  icon={AlertTriangle} color="red" />
        <KpiCard label="Approved"        value={s.approvedContent} sub="Delivered after review"               icon={ShieldCheck}   color="green" />
        <KpiCard label="Rejected"        value={s.rejectedContent} sub="Deleted + warned"                     icon={Trash2}        color="slate" />
      </div>

      {/* View Switcher */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setTab("queue")}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
            tab === "queue" ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
        >
          Admin Review Queue ({total})
        </button>
        <button
          onClick={() => setTab("violations")}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
            tab === "violations" ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
        >
          User Violation History ({violations.length})
        </button>
      </div>

      {tab === "queue" ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="h-4.5 w-4.5 text-red-500" />
                Held Content & Security Alerts
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{total} item{total !== 1 ? "s" : ""} matching filters</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Filter className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 font-medium"
              >
                <option value="PENDING_QUEUE">Active Review Queue</option>
                <option value="">All Statuses</option>
                <option value="PENDING_ADMIN_REVIEW">Pending Review</option>
                <option value="OVERDUE">Overdue (&gt;24h)</option>
                <option value="ANALYSIS_FAILED">Analysis Failed</option>
                <option value="REDACTION_REQUIRED">Redaction Required</option>
                <option value="REUPLOAD_REQUIRED">Re-upload Required</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
              </select>

              <select
                value={riskFilter}
                onChange={(e) => { setRiskFilter(e.target.value); setPage(1); }}
                className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 font-medium"
              >
                <option value="">All Risk Levels</option>
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>

              <select
                value={typeFilter}
                onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
                className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 font-medium"
              >
                <option value="">All Content Types</option>
                <option value="project_message">Project Message</option>
                <option value="direct_message">Direct Message</option>
                <option value="image_upload">Image</option>
                <option value="screenshot_upload">Screenshot</option>
                <option value="video_upload">Video</option>
                <option value="screen_recording">Screen Recording</option>
                <option value="document_upload">Document</option>
                <option value="audio_upload">Audio</option>
              </select>
            </div>
          </div>

          {error ? (
            <div className="py-16 text-center">
              <AlertTriangle className="h-8 w-8 text-red-400 mx-auto mb-2" />
              <p className="text-sm text-red-600">{error}</p>
            </div>
          ) : alerts.length === 0 ? (
            <div className="py-16 text-center px-6">
              <ShieldCheck className="h-10 w-10 text-emerald-500 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-900">Queue is clear</h3>
              <p className="text-xs text-slate-500 mt-1">No items match the current filters.</p>
            </div>
          ) : (
            <div>
              {alerts.map((alert) => (
                <AlertRow key={alert._id} alert={alert} onDecide={handleDecide} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>Page {page} of {totalPages} ({total} total)</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">User-Wise Violation & Warning History</h2>
            <p className="text-xs text-slate-500 mt-0.5">Private to administrators and the respective user.</p>
          </div>
          {violations.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-500">No user violation records yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {violations.map((v) => (
                <div key={v._id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {v.user?.name || "Unknown"} ({v.user?.publicUserId || "USR"}) · <span className="uppercase font-mono text-xs text-slate-500">{v.user?.role}</span>
                    </p>
                    <p className="text-xs text-slate-500 font-mono mt-1">
                      Avg Risk: {v.averageRiskScore}/100 · Peak: {v.peakRiskScore}/100 · Trend: {v.riskTrend} · False Positives: {v.falsePositiveCount || 0}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 border border-red-200 font-bold">
                      Warnings: {v.warningCount || 0}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-200">
                      Critical: {v.criticalRiskCount || 0}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                      High: {v.highRiskCount || 0}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
