import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ListChecks,
  CheckCircle2,
  Clock,
  MessageCircle,
  FolderKanban,
  Code2,
  GitBranch,
  Terminal,
  ArrowRight,
  ChevronRight,
  Calendar,
  AlertCircle,
  ExternalLink,
  Layers,
  Sparkles,
  Radio,
  Check,
  Zap,
  Bell,
  Laptop
} from "lucide-react";
import { dashboardApi, dmApi } from "../../api/endpoints";
import { Spinner } from "../../components/ui";
import { StatusBadge } from "../../components/PipelineRail";
import { useAuth } from "../../context/AuthContext";

/* ─── 1. Mini SVG Velocity Bar Chart ─────────────────────────────────────── */
function MiniBarChart({ data = [], color = "#2563EB", height = 48 }) {
  if (!data.length) return null;
  const max = Math.max(...data, 1);
  const w = 100 / data.length;
  return (
    <svg viewBox={`0 0 100 ${height}`} className="w-full h-12" preserveAspectRatio="none">
      {data.map((v, i) => {
        const barH = (v / max) * (height - 6);
        return (
          <rect
            key={i}
            x={i * w + 1.5}
            y={height - barH}
            width={Math.max(w - 3, 2)}
            height={barH}
            rx="2.5"
            fill={color}
            opacity={i === data.length - 1 ? 1 : 0.35 + (i / data.length) * 0.45}
          />
        );
      })}
    </svg>
  );
}

/* ─── 2. SVG Donut Chart ─────────────────────────────────────────────────── */
function DonutChart({ value = 0, total = 100, color = "#2563EB", size = 84 }) {
  const r = 32;
  const circ = 2 * Math.PI * r;
  const pct = total ? (value / total) * circ : 0;
  return (
    <svg width={size} height={size} viewBox="0 0 84 84" className="shrink-0">
      <circle cx="42" cy="42" r={r} fill="none" stroke="#E2E8F0" strokeWidth="9" />
      <circle
        cx="42"
        cy="42"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="9"
        strokeDasharray={`${pct} ${circ}`}
        strokeLinecap="round"
        transform="rotate(-90 42 42)"
        style={{ transition: "stroke-dasharray 0.8s cubic-bezier(0.4, 0, 0.2, 1)" }}
      />
      <text
        x="42"
        y="47"
        textAnchor="middle"
        fontSize="14"
        fontWeight="800"
        fill="#0F172A"
        className="font-mono"
      >
        {total ? Math.round((value / total) * 100) : 0}%
      </text>
    </svg>
  );
}

/* ─── 3. Metric KPI Card ─────────────────────────────────────────────────── */
function KpiCard({ label, value, sub, icon: Icon, badge, color = "text-blue-600", bg = "bg-blue-50" }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-slate-300 transition-all">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 font-mono">
          {label}
        </span>
        <div className={`h-9 w-9 rounded-xl ${bg} border border-slate-100 flex items-center justify-center ${color}`}>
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

/* ─── 4. Developer Project Card ──────────────────────────────────────────── */
function DevProjectCard({ project: p }) {
  const isOverdue = p.deadline && new Date(p.deadline) < new Date() && p.status !== "completed";

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:border-blue-400 hover:shadow-md transition-all flex flex-col justify-between group">
      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <FolderKanban className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-base text-slate-900 tracking-tight truncate leading-snug">
                {p.name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                {p.description || "Active sprint engagement"}
              </p>
            </div>
          </div>
          <StatusBadge status={p.status} />
        </div>

        {/* Progress Bar */}
        <div className="mt-5 mb-4">
          <div className="flex justify-between items-center text-xs font-mono mb-1.5">
            <span className="text-slate-500">Pipeline Completion</span>
            <span className="font-bold text-blue-600">{p.progress ?? 0}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(p.progress ?? 0, 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Card Footer with Target Date & CTA */}
      <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs">
        {p.deadline ? (
          <span className={`flex items-center gap-1.5 font-mono ${isOverdue ? "text-red-600 font-semibold" : "text-slate-500"}`}>
            <Calendar className="h-3.5 w-3.5" />
            {new Date(p.deadline).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
          </span>
        ) : (
          <span className="text-slate-400 font-mono">Sprint in flight</span>
        )}

        <Link
          to={`/projects/${p._id}`}
          className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700 group-hover:translate-x-0.5 transition-transform"
        >
          Open Task Board <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

/* ─── Main Developer Overview Component ──────────────────────────────────── */
export default function DeveloperOverview() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const [unreadMessages, setUnreadMessages] = useState(0);

  useEffect(() => {
    let mounted = true;
    Promise.allSettled([
      dashboardApi.developer(),
      dmApi.listThreads(),
    ])
      .then(([dashRes, dmRes]) => {
        if (!mounted) return;
        if (dashRes.status === "fulfilled") setData(dashRes.value.data.data);
        if (dmRes.status === "fulfilled") {
          const total = (dmRes.value.data?.data || []).reduce((sum, t) => sum + (t.unread || 0), 0);
          setUnreadMessages(total);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center py-32 space-y-3">
        <Spinner size="lg" />
        <p className="text-xs font-mono text-slate-400">Loading developer workspace telemetry…</p>
      </div>
    );
  }

  const devFirstName = user?.name ? user.name.split(" ")[0] : "Engineer";
  const projects = data?.projects || [];
  const totalTasks = data?.totalTasks || 0;
  const pendingTasks = data?.pendingTasks || 0;
  const completedTasks = data?.completedTasks || 0;
  const openFeedback = data?.openFeedback || 0;

  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const weeklySprintData = [3, 6, 4, 8, 7, 10, Math.max(completedTasks, 5)];

  // Filter projects by active tab
  const filteredProjects = projects.filter((p) => {
    if (activeTab === "active") return p.progress < 100;
    if (activeTab === "completed") return p.progress >= 100;
    return true;
  });

  return (
    <div className="space-y-7 pb-10">
      {/* ─── 1. Developer Workstation Header Banner ────────────────────────── */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 border border-slate-800 shadow-xl relative overflow-hidden">
        {/* Subtle geometric dot pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:20px_20px] opacity-40 pointer-events-none" />
        <div className="absolute -top-12 -right-12 h-64 w-64 rounded-full bg-blue-600/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-blue-400 text-xs font-mono font-medium mb-3">
              <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
              <span>REVORA DEVELOPER WORKSTATION • PRO</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-2">
              Sprint Terminal: {devFirstName}
            </h1>
            <p className="text-slate-300 text-sm max-w-xl leading-relaxed">
              Real-time sprint queue, assigned tasks, code reviews, and milestone execution pipelines.
            </p>
          </div>

          {/* Quick Header Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/developer/messages"
              className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold px-4 py-2.5 rounded-xl transition-all"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
              Admin Messages
              {unreadMessages > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none">
                  {unreadMessages > 99 ? "99+" : unreadMessages}
                </span>
              )}
            </Link>
            <Link
              to="/notifications"
              className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold px-4 py-2.5 rounded-xl transition-all"
            >
              <Bell className="h-3.5 w-3.5 text-blue-400" />
              Activity Feed
            </Link>
            <Link
              to="/developer/projects"
              className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4.5 py-2.5 rounded-xl shadow-sm hover:shadow-blue-500/20 active:scale-95 transition-all"
            >
              <FolderKanban className="h-4 w-4" />
              My Projects
            </Link>
          </div>
        </div>

        {/* Real-Time Operational Status Ticker */}
        <div className="relative z-10 mt-6 pt-5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4 text-xs font-mono text-slate-400">
          <div className="flex items-center gap-6">
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Git Synchronizer: Active
            </span>
            <span className="flex items-center gap-2">
              <Radio className="h-3 w-3 text-blue-400 animate-pulse" />
              Staging Environments: Ready
            </span>
          </div>
          <span className="text-slate-400">
            Assigned Workload: {pendingTasks} Open Tasks
          </span>
        </div>
      </div>

      {/* ─── 2. Key Productivity & Velocity KPIs ───────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Assigned Projects"
          value={projects.length}
          sub="Active codebase engagements"
          icon={FolderKanban}
        />
        <KpiCard
          label="Total Tasks Queue"
          value={totalTasks}
          sub="Milestone tickets assigned"
          icon={ListChecks}
        />
        <KpiCard
          label="Pending Execution"
          value={pendingTasks}
          sub="Requires developer action"
          icon={Clock}
          badge={pendingTasks > 0 ? "In Progress" : "Clear"}
        />
        <KpiCard
          label="Completed Sprints"
          value={completedTasks}
          sub="Successfully resolved & merged"
          icon={CheckCircle2}
        />
      </div>

      {/* ─── 3. Velocity & Completion Charts ──────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Task Velocity Sparkline */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <GitBranch className="h-4 w-4" />
              </div>
              <p className="text-sm font-bold text-slate-900">Sprint Resolution Velocity</p>
            </div>
            <span className="text-xs text-slate-400 font-mono">Last 7 Sprints</span>
          </div>
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-2xl font-bold text-slate-900">{completedTasks}</span>
            <span className="text-xs text-slate-500 font-medium">tickets shipped to staging</span>
          </div>
          <MiniBarChart data={weeklySprintData} color="#2563EB" height={48} />
          <p className="text-[11px] text-slate-500 mt-2 font-mono">Consistently tracking delivery sprint throughput</p>
        </div>

        {/* Task Completion Ratio Donut */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <p className="text-sm font-bold text-slate-900">Completion Ratio</p>
            </div>
            <span className="text-xs text-slate-400 font-mono">Queue Status</span>
          </div>
          <div className="flex items-center gap-4">
            <DonutChart value={completedTasks} total={totalTasks || 1} color="#2563EB" size={84} />
            <div className="space-y-1.5 flex-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-blue-600" />
                  Completed
                </span>
                <span className="font-mono font-bold text-slate-900">{completedTasks}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-slate-300" />
                  Remaining
                </span>
                <span className="font-mono font-bold text-slate-900">{pendingTasks}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── 4. Developer Active Projects Section ──────────────────────────── */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Assigned Project Workspaces</h2>
            <p className="text-xs text-slate-500">Repositories and milestone staging boards assigned to you</p>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 self-start sm:self-auto">
            {[
              { id: "all", label: "All Workspaces" },
              { id: "active", label: "In Flight" },
              { id: "completed", label: "Delivered" },
            ].map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  activeTab === id
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredProjects.length === 0 ? (
          /* Empty Workspace Terminal Card */
          <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 shadow-sm text-center">
            <div className="h-12 w-12 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 mx-auto mb-3">
              <Terminal className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-1">
              No project workspaces assigned
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto mb-6 leading-relaxed">
              Your developer account is active and ready. Your agency administrator will assign you to an engineering team roster soon.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 max-w-2xl mx-auto text-left text-xs mb-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-mono text-[10px] text-blue-600 font-bold block mb-1">STAGE 1</span>
                <span className="font-semibold text-slate-900 block mb-0.5">Team Assignment</span>
                <span className="text-slate-500 text-[11px]">Admin pairs your account with client repositories.</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-mono text-[10px] text-blue-600 font-bold block mb-1">STAGE 2</span>
                <span className="font-semibold text-slate-900 block mb-0.5">Kanban Sprints</span>
                <span className="text-slate-500 text-[11px]">Tasks populate to your personalized task board.</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-mono text-[10px] text-blue-600 font-bold block mb-1">STAGE 3</span>
                <span className="font-semibold text-slate-900 block mb-0.5">Milestone Sign-Off</span>
                <span className="text-slate-500 text-[11px]">Push progress to advance stage completion.</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredProjects.map((p) => (
              <DevProjectCard key={p._id} project={p} />
            ))}
          </div>
        )}
      </section>

      {/* ─── 5. Developer Quick Toolbelt ──────────────────────────────────── */}
      <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono mb-3">
          Developer Toolbelt & Fast Actions
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link
            to="/developer/messages"
            className="p-3.5 rounded-xl bg-white border border-slate-200 hover:border-blue-400 hover:shadow-xs transition-all flex items-center gap-3 group"
          >
            <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <MessageCircle className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="font-bold text-xs text-slate-800 flex items-center gap-1.5 group-hover:text-blue-600 transition-colors">
                Admin Messages
                {unreadMessages > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none">
                    {unreadMessages > 99 ? "99+" : unreadMessages}
                  </span>
                )}
              </span>
              <span className="text-[11px] text-slate-400 block truncate">
                Direct chat with admins
              </span>
            </div>
          </Link>

          <Link
            to="/developer/projects"
            className="p-3.5 rounded-xl bg-white border border-slate-200 hover:border-blue-400 hover:shadow-xs transition-all flex items-center gap-3 group"
          >
            <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <FolderKanban className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-xs text-slate-800 block group-hover:text-blue-600 transition-colors">
                All Repositories
              </span>
              <span className="text-[11px] text-slate-400 block truncate">
                View project pipelines
              </span>
            </div>
          </Link>

          <Link
            to="/notifications"
            className="p-3.5 rounded-xl bg-white border border-slate-200 hover:border-blue-400 hover:shadow-xs transition-all flex items-center gap-3 group"
          >
            <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Bell className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-xs text-slate-800 block group-hover:text-blue-600 transition-colors">
                Assigned Alerts
              </span>
              <span className="text-[11px] text-slate-400 block truncate">
                Real-time task notifications
              </span>
            </div>
          </Link>

          <Link
            to="/profile"
            className="p-3.5 rounded-xl bg-white border border-slate-200 hover:border-blue-400 hover:shadow-xs transition-all flex items-center gap-3 group"
          >
            <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Laptop className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-xs text-slate-800 block group-hover:text-blue-600 transition-colors">
                Dev Environment
              </span>
              <span className="text-[11px] text-slate-400 block truncate">
                Manage workspace profile
              </span>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
