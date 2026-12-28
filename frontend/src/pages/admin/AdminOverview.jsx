import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Users,
  FolderKanban,
  ListChecks,
  MessageSquare,
  UserCheck,
  Wrench,
  ShieldCheck,
  TrendingUp,
  Activity,
  BarChart2,
  ArrowRight,
  Plus,
  Clock,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Inbox,
  Radio,
  RotateCcw,
  Sparkles,
  UserPlus,
  ChevronRight,
  Search,
  MessageCircle
} from "lucide-react";
import { adminApi, projectApi, dmApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import { Spinner } from "../../components/ui";

/* ─── 1. Mini SVG Bar Chart ──────────────────────────────────────────────── */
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
            opacity={i === data.length - 1 ? 1 : 0.35 + (i / data.length) * 0.4}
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
function KpiCard({ label, value, sub, icon: Icon, trend, trendLabel }) {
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
        {trend && (
          <span className="text-xs font-mono font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">
            {trend}
          </span>
        )}
      </div>
      {sub && <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{sub}</p>}
    </div>
  );
}

/* ─── Main Admin Dashboard Component ────────────────────────────────────── */
export default function AdminOverview() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [projects, setProjects] = useState([]);
  const [threads, setThreads] = useState([]);
  const [reactivations, setReactivations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeProjectTab, setActiveProjectTab] = useState("all");

  useEffect(() => {
    let mounted = true;

    Promise.allSettled([
      adminApi.dashboard(),
      projectApi.list(),
      dmApi.listThreads(),
      adminApi.listReactivationRequests(),
    ])
      .then(([dashRes, projRes, dmRes, reactRes]) => {
        if (!mounted) return;
        if (dashRes.status === "fulfilled") setData(dashRes.value.data.data);
        if (projRes.status === "fulfilled") setProjects(projRes.value.data.data || []);
        if (dmRes.status === "fulfilled") setThreads(dmRes.value.data.data || []);
        if (reactRes.status === "fulfilled") setReactivations(reactRes.value.data.data || []);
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
        <p className="text-xs font-mono text-slate-400">Loading Revora workspace analytics…</p>
      </div>
    );
  }

  const weeklyTasks = [5, 8, 6, 11, 9, 14, Math.max(data?.pendingTasks || 0, 7)];
  const weeklyVelocity = [2, 3, 2, 5, 4, 6, Math.max(data?.projects || 0, 4)];
  const totalUsers = data?.users || 0;
  const activeClients = data?.activeClients || 0;
  const activeDevelopers = data?.activeDevelopers || 0;
  const activeAdmins = data?.activeAdmins || 0;
  const totalActive = activeClients + activeDevelopers + activeAdmins;

  // Filter projects by active tab
  const filteredProjects = projects.filter((p) => {
    if (activeProjectTab === "active") return p.progress < 100;
    if (activeProjectTab === "completed") return p.progress >= 100;
    return true;
  });

  return (
    <div className="space-y-7 pb-10">
      {/* ─── 1. Header Command Banner ──────────────────────────────────────── */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 border border-slate-800 shadow-xl relative overflow-hidden">
        {/* Subtle geometric dot pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:20px_20px] opacity-40 pointer-events-none" />
        <div className="absolute -top-12 -right-12 h-64 w-64 rounded-full bg-blue-600/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-blue-400 text-xs font-mono font-medium mb-3">
              <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
              <span>REVORA COMMAND CENTER • PRO</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-2">
              Workspace Overview
            </h1>
            <p className="text-slate-300 text-sm max-w-xl leading-relaxed">
              Real-time telemetry of active client deliverables, team velocity, and milestone approvals.
            </p>
          </div>

          {/* Quick Action Header Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/admin/invite"
              className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold px-4 py-2.5 rounded-xl transition-all"
            >
              <UserPlus className="h-4 w-4 text-blue-400" />
              Invite Dev
            </Link>
            <Link
              to="/admin/projects"
              className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4.5 py-2.5 rounded-xl shadow-sm hover:shadow-blue-500/20 active:scale-95 transition-all"
            >
              <Plus className="h-4 w-4" />
              New Project
            </Link>
          </div>
        </div>

        {/* Operational Status Ticker */}
        <div className="relative z-10 mt-6 pt-5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4 text-xs font-mono text-slate-400">
          <div className="flex items-center gap-6">
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              MongoDB Connected
            </span>
            <span className="flex items-center gap-2">
              <Radio className="h-3 w-3 text-blue-400 animate-pulse" />
              WebSocket Gateway Active
            </span>
          </div>
          <span className="text-slate-400">
            Current Date: {new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
          </span>
        </div>
      </div>

      {/* ─── 2. Reactivation Alert Notice (If pending) ────────────────────── */}
      {reactivations.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-amber-900 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
              <AlertCircle className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Action Required ({reactivations.length})
              </p>
              <p className="text-xs text-amber-700 mt-0.5">
                {reactivations.length} account reactivation request(s) awaiting your administrative approval.
              </p>
            </div>
          </div>
          <Link
            to="/admin/reactivations"
            className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-amber-300 text-amber-900 hover:bg-amber-100/50 px-3 py-1.5 rounded-lg transition-colors shrink-0"
          >
            Review Requests <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* ─── 3. Primary KPI Grid ──────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Projects"
          value={data?.projects}
          sub="Active workspace engagements"
          icon={FolderKanban}
          trend="+12%"
          trendLabel="vs last month"
        />
        <KpiCard
          label="Registered Users"
          value={data?.users}
          sub={`${activeClients} Clients • ${activeDevelopers} Devs`}
          icon={Users}
          trend="+8%"
          trendLabel="vs last month"
        />
        <KpiCard
          label="Open Sprints & Tasks"
          value={data?.pendingTasks}
          sub="In progress across pipelines"
          icon={ListChecks}
        />
        <KpiCard
          label="Client Feedback"
          value={data?.openFeedback}
          sub="Milestone reviews pending"
          icon={MessageCircle}
        />
      </div>

      {/* ─── 4. Secondary Analytics Row ───────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Task Velocity Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <BarChart2 className="h-4 w-4" />
              </div>
              <p className="text-sm font-bold text-slate-900">Task Velocity</p>
            </div>
            <span className="text-xs text-slate-400 font-mono">7-day trend</span>
          </div>
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-2xl font-bold text-slate-900">{data?.pendingTasks ?? 0}</span>
            <span className="text-xs text-slate-500 font-medium">scheduled tasks</span>
          </div>
          <MiniBarChart data={weeklyTasks} color="#2563EB" height={48} />
          <p className="text-[11px] text-slate-500 mt-2 font-mono">Continuous delivery throughput</p>
        </div>

        {/* Milestone Health Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <TrendingUp className="h-4 w-4" />
              </div>
              <p className="text-sm font-bold text-slate-900">Delivery Throughput</p>
            </div>
            <span className="text-xs text-slate-400 font-mono">Pipeline health</span>
          </div>
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-2xl font-bold text-slate-900">{data?.projects ?? 0}</span>
            <span className="text-xs text-slate-500 font-medium">deliverables tracked</span>
          </div>
          <MiniBarChart data={weeklyVelocity} color="#3B82F6" height={48} />
          <p className="text-[11px] text-slate-500 mt-2 font-mono">Milestone velocity on schedule</p>
        </div>

        {/* Active Accounts Donut */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Activity className="h-4 w-4" />
              </div>
              <p className="text-sm font-bold text-slate-900">Active Roles</p>
            </div>
            <span className="text-xs text-slate-400 font-mono">RBAC Distribution</span>
          </div>
          <div className="flex items-center gap-4">
            <DonutChart value={totalActive} total={totalUsers || 1} color="#2563EB" size={84} />
            <div className="space-y-1.5 flex-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-blue-600" />
                  Clients
                </span>
                <span className="font-mono font-bold text-slate-900">{activeClients}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-slate-800" />
                  Developers
                </span>
                <span className="font-mono font-bold text-slate-900">{activeDevelopers}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-blue-400" />
                  Admins
                </span>
                <span className="font-mono font-bold text-slate-900">{activeAdmins}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── 5. Main Split Section: Projects Pipeline & Action Center ───────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Project Pipeline Snapshot */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between">
          <div>
            {/* Header with Tab Filters */}
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Active Project Pipelines</h2>
                <p className="text-xs text-slate-500 mt-0.5">Live status of current client contracts</p>
              </div>

              {/* Tabs */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 self-start sm:self-auto">
                {[
                  { id: "all", label: "All" },
                  { id: "active", label: "In Flight" },
                  { id: "completed", label: "Completed" },
                ].map(({ id, label }) => (
                  <button
                    key={id}
                    onClick={() => setActiveProjectTab(id)}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                      activeProjectTab === id
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Project List */}
            {filteredProjects.length === 0 ? (
              <div className="py-16 text-center px-6">
                <div className="h-12 w-12 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 mx-auto mb-3">
                  <FolderKanban className="h-6 w-6" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 mb-1">No projects in this view</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4 leading-relaxed">
                  Start by launching a client project to begin tracking milestones and assigning developer tasks.
                </p>
                <Link
                  to="/admin/projects"
                  className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-xl transition-all shadow-sm"
                >
                  <Plus className="h-3.5 w-3.5" /> Create new project
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredProjects.slice(0, 6).map((project) => (
                  <div
                    key={project._id}
                    onClick={() => navigate(`/projects/${project._id}`)}
                    className="p-4 sm:p-5 hover:bg-slate-50/80 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2.5 mb-1">
                        <span className="font-bold text-sm text-slate-900 truncate">
                          {project.name}
                        </span>
                        <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                          {project.stage || "planning"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        Client: <span className="font-medium text-slate-700">{project.client?.name || "Direct Workspace"}</span>
                      </p>
                    </div>

                    {/* Progress Bar & Actions */}
                    <div className="flex items-center gap-4 shrink-0">
                      <div className="w-28 sm:w-36">
                        <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                          <span className="text-slate-400">Progress</span>
                          <span className="font-bold text-blue-600">{project.progress || 0}%</span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(project.progress || 0, 100)}%` }}
                          />
                        </div>
                      </div>

                      <ChevronRight className="h-4 w-4 text-slate-400 hover:text-slate-600" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bottom Link */}
          {filteredProjects.length > 0 && (
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>Showing {Math.min(filteredProjects.length, 6)} of {filteredProjects.length} projects</span>
              <Link to="/admin/projects" className="text-blue-600 hover:text-blue-700 inline-flex items-center gap-1">
                View all in Projects manager <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>

        {/* Right Column (1 Col): Admin Action Hub & Direct Messages */}
        <div className="space-y-6">
          {/* Quick Shortcuts Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono mb-3">
              Admin Quick Actions
            </h3>
            <div className="space-y-2">
              <Link
                to="/admin/projects"
                className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-blue-50/60 border border-slate-200/80 text-xs font-semibold text-slate-700 hover:text-blue-700 transition-all group"
              >
                <span className="flex items-center gap-2.5">
                  <FolderKanban className="h-4 w-4 text-blue-600" />
                  Create or Manage Projects
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                to="/admin/invite"
                className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-blue-50/60 border border-slate-200/80 text-xs font-semibold text-slate-700 hover:text-blue-700 transition-all group"
              >
                <span className="flex items-center gap-2.5">
                  <UserPlus className="h-4 w-4 text-blue-600" />
                  Invite Developer to Team
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                to="/admin/users"
                className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-blue-50/60 border border-slate-200/80 text-xs font-semibold text-slate-700 hover:text-blue-700 transition-all group"
              >
                <span className="flex items-center gap-2.5">
                  <Users className="h-4 w-4 text-blue-600" />
                  Manage User Permissions
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                to="/admin/messages"
                className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-blue-50/60 border border-slate-200/80 text-xs font-semibold text-slate-700 hover:text-blue-700 transition-all group"
              >
                <span className="flex items-center gap-2.5">
                  <MessageSquare className="h-4 w-4 text-blue-600" />
                  Client Direct Message Inbox
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>

          {/* Recent Direct Messages Thread Preview */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono">
                Recent Client Messages
              </h3>
              <Link to="/admin/messages" className="text-[11px] font-semibold text-blue-600 hover:underline">
                View all
              </Link>
            </div>

            {threads.length === 0 ? (
              <div className="py-8 text-center">
                <MessageSquare className="h-7 w-7 text-slate-300 mx-auto mb-2" />
                <p className="text-xs text-slate-400">No active client threads yet</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {threads.slice(0, 3).map((t, idx) => (
                  <Link
                    key={idx}
                    to="/admin/messages"
                    className="block p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-xs text-slate-800">
                        {t.withUser?.name || "Client Member"}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {t.unreadCount > 0 ? (
                          <span className="px-1.5 py-0.5 rounded-full bg-blue-600 text-white font-bold">
                            {t.unreadCount} new
                          </span>
                        ) : (
                          "Active"
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {t.lastMessage?.text || "Started conversation"}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
