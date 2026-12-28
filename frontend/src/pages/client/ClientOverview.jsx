import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import {
  FolderKanban,
  ListChecks,
  MessageCircle,
  ChevronRight,
  Shield,
  MessageSquare,
  Inbox,
  Clock,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Radio,
  Send,
  Calendar,
  Users,
  Check,
  FileText,
  AlertCircle,
  HelpCircle,
  ExternalLink,
  Laptop
} from "lucide-react";
import { dashboardApi, dmApi, clientApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import { PageHeader, Spinner, Modal, Input, Textarea, Button } from "../../components/ui";
import { StatusBadge } from "../../components/PipelineRail";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import DirectChat from "../../components/DirectChat";

/* ─── Metric KPI Card ─────────────────────────────────────────────────────── */
function KpiCard({ label, value, sub, icon: Icon, badge }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-slate-300 transition-all">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 font-mono">
          {label}
        </span>
        <div className="h-9 w-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
          <Icon className="h-4.5 w-4.5" />
        </div>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
          {value ?? 0}
        </span>
        {badge && (
          <span className="text-xs font-mono font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
            {badge}
          </span>
        )}
      </div>
      {sub && <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{sub}</p>}
    </div>
  );
}

/* ─── Project Card for Client ────────────────────────────────────────────── */
function ClientProjectCard({ project: p }) {
  const isOverdue = p.deadline && new Date(p.deadline) < new Date() && p.status !== "completed";

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:border-blue-400 hover:shadow-md transition-all flex flex-col justify-between group">
      <div>
        {/* Top title and status badge */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <FolderKanban className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-base text-slate-900 tracking-tight truncate leading-snug">
                {p.name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 font-mono">
                {p.developers?.length || 0} Developer{p.developers?.length !== 1 ? "s" : ""} Assigned
              </p>
            </div>
          </div>
          <StatusBadge status={p.status} />
        </div>

        {/* Progress Bar */}
        <div className="mt-5 mb-4">
          <div className="flex justify-between items-center text-xs font-mono mb-1.5">
            <span className="text-slate-500">Milestone Completion</span>
            <span className="font-bold text-blue-600">{p.progress ?? 0}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(p.progress ?? 0, 100)}%` }}
            />
          </div>
        </div>

        {/* Assigned Team Avatars */}
        {p.developers?.length > 0 && (
          <div className="flex items-center gap-2 mb-4 pt-1">
            <span className="text-xs text-slate-400 font-mono">Team:</span>
            <div className="flex -space-x-1.5">
              {p.developers.slice(0, 4).map((d) => (
                <div
                  key={d._id}
                  title={d.name}
                  className="h-6 w-6 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white shadow-xs"
                >
                  {d.name?.[0]?.toUpperCase()}
                </div>
              ))}
              {p.developers.length > 4 && (
                <div className="h-6 w-6 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold flex items-center justify-center border-2 border-white">
                  +{p.developers.length - 4}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Card Footer with Target Date & CTA */}
      <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs">
        {p.deadline ? (
          <span className={`flex items-center gap-1.5 font-mono ${isOverdue ? "text-red-600 font-semibold" : "text-slate-500"}`}>
            <Calendar className="h-3.5 w-3.5" />
            {new Date(p.deadline).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
          </span>
        ) : (
          <span className="text-slate-400 font-mono">Continuous Delivery</span>
        )}

        <Link
          to={`/projects/${p._id}`}
          className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700 group-hover:translate-x-0.5 transition-transform"
        >
          Open Workspace <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

/* ─── Main Client Overview Component ──────────────────────────────────────── */
export default function ClientOverview() {
  const { user } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [admins, setAdmins] = useState([]);
  const [chatAdmin, setChatAdmin] = useState(null);

  // Quick feedback modal state
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackForm, setFeedbackForm] = useState({ subject: "", message: "" });
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  const chatRef = useRef(null);

  useEffect(() => {
    let mounted = true;

    Promise.allSettled([
      dashboardApi.client(),
      dmApi.listAdmins(),
    ])
      .then(([dashRes, adminsRes]) => {
        if (!mounted) return;
        if (dashRes.status === "fulfilled") setData(dashRes.value.data.data);
        if (adminsRes.status === "fulfilled") {
          const list = adminsRes.value.data.data || [];
          setAdmins(list);
          if (list.length > 0) setChatAdmin(list[0]);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const scrollToChat = () => {
    chatRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    if (!feedbackForm.message.trim()) return;

    setSubmittingFeedback(true);
    try {
      await clientApi.contactAdmin(feedbackForm);
      toastSuccess("Your message was dispatched to your agency account leads!");
      setFeedbackForm({ subject: "", message: "" });
      setFeedbackOpen(false);
    } catch (err) {
      toastError(getErrorMessage(err));
    } finally {
      setSubmittingFeedback(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center py-32 space-y-3">
        <Spinner size="lg" />
        <p className="text-xs font-mono text-slate-400">Connecting to client workspace telemetry…</p>
      </div>
    );
  }

  const clientFirstName = user?.name ? user.name.split(" ")[0] : "Client";
  const projectCount = data?.projectCount ?? 0;
  const taskCount = data?.tasks ?? 0;
  const openFeedbackCount = data?.openFeedback ?? 0;

  return (
    <div className="space-y-7 pb-10">
      {/* ─── 1. Client Command Banner ──────────────────────────────────────── */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 border border-slate-800 shadow-xl relative overflow-hidden">
        {/* Subtle geometric dot pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:20px_20px] opacity-40 pointer-events-none" />
        <div className="absolute -top-12 -right-12 h-64 w-64 rounded-full bg-blue-600/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-blue-400 text-xs font-mono font-medium mb-3">
              <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
              <span>REVORA CLIENT PORTAL • VERIFIED</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-2">
              Welcome back, {clientFirstName}
            </h1>
            <p className="text-slate-300 text-sm max-w-xl leading-relaxed">
              Track your active deliverables in real time, review sprint milestones, and collaborate directly with your project leadership.
            </p>
          </div>

          {/* Quick Header Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setFeedbackOpen(true)}
              className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold px-4 py-2.5 rounded-xl transition-all"
            >
              <Send className="h-3.5 w-3.5 text-blue-400" />
              Dispatch Feedback
            </button>
            <button
              onClick={scrollToChat}
              className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4.5 py-2.5 rounded-xl shadow-sm hover:shadow-blue-500/20 active:scale-95 transition-all"
            >
              <MessageSquare className="h-4 w-4" />
              Message Manager
            </button>
          </div>
        </div>

        {/* Real-Time Status Ticker */}
        <div className="relative z-10 mt-6 pt-5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4 text-xs font-mono text-slate-400">
          <div className="flex items-center gap-6">
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Direct Support Line Active
            </span>
            <span className="flex items-center gap-2">
              <Radio className="h-3 w-3 text-blue-400 animate-pulse" />
              Milestone Sync: Real-Time
            </span>
          </div>
          <span className="text-slate-400">
            Target SLA: &lt; 15 min response time
          </span>
        </div>
      </div>

      {/* ─── 2. Key Client Metrics Grid ───────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Active Deliverables"
          value={projectCount}
          sub="Current contracts in production"
          icon={FolderKanban}
          badge={projectCount > 0 ? "In Production" : "Ready to Start"}
        />
        <KpiCard
          label="Tasks In Pipeline"
          value={taskCount}
          sub="Engineering sprint items underway"
          icon={ListChecks}
        />
        <KpiCard
          label="Pending Approvals"
          value={openFeedbackCount}
          sub="Milestone reviews requiring sign-off"
          icon={MessageCircle}
        />
      </div>

      {/* ─── 3. Projects Showcase Section ─────────────────────────────────── */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Your Active Projects</h2>
            <p className="text-xs text-slate-500">Live staging rails and milestones for your deliverables</p>
          </div>
          {projectCount > 0 && (
            <Link
              to="/client/projects"
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors inline-flex items-center gap-1"
            >
              View all projects <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {projectCount === 0 ? (
          /* Client Onboarding Guide when no projects exist */
          <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 shadow-sm">
            <div className="max-w-2xl mx-auto text-center mb-8">
              <div className="h-12 w-12 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 mx-auto mb-3">
                <FolderKanban className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-1.5">
                No active project assigned yet
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Your Revora agency administrator is preparing your workspace. Here is how your project will progress once initiated:
              </p>
            </div>

            {/* 3-Step Onboarding Roadmap */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl mx-auto mb-8">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-left">
                <div className="h-7 w-7 rounded-lg bg-blue-600 text-white font-mono font-bold text-xs flex items-center justify-center mb-3">
                  01
                </div>
                <h4 className="font-bold text-xs text-slate-900 mb-1">Scope & Architecture</h4>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Your project scope is converted into a 7-stage delivery pipeline with target deadlines.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-left">
                <div className="h-7 w-7 rounded-lg bg-blue-600 text-white font-mono font-bold text-xs flex items-center justify-center mb-3">
                  02
                </div>
                <h4 className="font-bold text-xs text-slate-900 mb-1">Developer Sprint Execution</h4>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Engineers are assigned to tasks, pushing code and live preview deployments.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-left">
                <div className="h-7 w-7 rounded-lg bg-blue-600 text-white font-mono font-bold text-xs flex items-center justify-center mb-3">
                  03
                </div>
                <h4 className="font-bold text-xs text-slate-900 mb-1">Milestone Sign-Off</h4>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  You review deliverable previews with one-click sign-offs directly inside the workspace.
                </p>
              </div>
            </div>

            <div className="text-center">
              <button
                onClick={scrollToChat}
                className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition-all shadow-sm"
              >
                <MessageSquare className="h-4 w-4" /> Message Account Lead
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {data.projects.map((p) => (
              <ClientProjectCard key={p._id} project={p} />
            ))}
          </div>
        )}
      </section>

      {/* ─── 4. Direct Communication Channel with Management ───────────────── */}
      <section ref={chatRef} className="space-y-4 pt-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-bold text-slate-900">Direct Manager Line</h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-mono font-semibold border border-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Encrypted WebSocket Channel
            </span>
          </div>
          <span className="text-xs font-mono text-slate-400 hidden sm:inline">
            Direct 1:1 Workspace Access
          </span>
        </div>

        {admins.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm shadow-sm">
            <Shield className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            <p className="font-semibold text-slate-700">Account managers currently offline</p>
            <p className="text-xs text-slate-400 mt-1">
              You can dispatch an email inquiry using the "Dispatch Feedback" button above.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Admin Switcher Bar (if more than 1 admin exists) */}
            {admins.length > 1 && (
              <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-slate-500 font-mono">Select Contact:</span>
                {admins.map((a) => (
                  <button
                    key={a._id}
                    onClick={() => setChatAdmin(a)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                      chatAdmin?._id === a._id
                        ? "bg-blue-600 text-white shadow-sm"
                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Shield className="h-3 w-3" />
                    {a.name}
                  </button>
                ))}
              </div>
            )}

            {/* Embedded Live Chat Widget */}
            {chatAdmin && (
              <DirectChat
                partnerId={chatAdmin._id}
                partnerName={chatAdmin.name}
                partnerRole="admin"
                myId={user._id}
                myRole={user.role}
              />
            )}
          </div>
        )}
      </section>

      {/* ─── 5. Dispatch Feedback / Request Revision Modal ─────────────────── */}
      <Modal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        title="Dispatch Direct Feedback"
      >
        <form onSubmit={handleFeedbackSubmit} className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Need changes, scope revisions, or have general feedback? Your note will be immediately sent to your agency administrators.
          </p>

          <Input
            label="Subject"
            placeholder="e.g. Design review update or timeline inquiry"
            value={feedbackForm.subject}
            onChange={(e) => setFeedbackForm({ ...feedbackForm, subject: e.target.value })}
            required
          />

          <Textarea
            label="Message Details"
            placeholder="Provide specific notes, revision requests, or queries..."
            value={feedbackForm.message}
            onChange={(e) => setFeedbackForm({ ...feedbackForm, message: e.target.value })}
            rows={4}
            required
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFeedbackOpen(false)}
              disabled={submittingFeedback}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={submittingFeedback}
            >
              {submittingFeedback ? "Dispatching…" : "Send to Management"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
