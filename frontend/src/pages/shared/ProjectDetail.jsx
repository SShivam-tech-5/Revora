import { useEffect, useState, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Users, Calendar, RefreshCw, Tag, CheckCircle2, ListChecks } from "lucide-react";
import { projectApi, taskApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { Spinner, Banner, Button, Select, Tabs, Badge } from "../../components/ui";
import PipelineRail, { StatusBadge, STAGES } from "../../components/PipelineRail";
import TasksTab from "./tabs/TasksTab";
import FeedbackTab from "./tabs/FeedbackTab";
import ActivityTab from "./tabs/ActivityTab";
import MessagesTab from "./tabs/MessagesTab";
import { useToast } from "../../context/ToastContext";

const TABS = ["Overview", "Tasks", "Feedback", "Messages", "Activity"];

/* Stage index → base % (so even with 0 tasks you see meaningful progress) */
const STAGE_BASE_PCT = {
  planning: 5, design: 15, development: 35,
  testing: 55, staging: 75, live: 90, completed: 100,
};

export default function ProjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [project,  setProject]  = useState(null);
  const [tasks,    setTasks]     = useState([]);
  const [loading,  setLoading]   = useState(true);
  const [error,    setError]     = useState("");
  const [tab,      setTab]       = useState("Overview");
  const [recalculating, setRecalculating] = useState(false);
  const { success: toastSuccess, error: toastErr } = useToast();

  /* ── Load project + tasks in parallel ── */
  const load = async () => {
    setLoading(true);
    try {
      const [{ data: projData }, { data: taskData }] = await Promise.all([
        projectApi.get(id),
        taskApi.listForProject(id, {}),
      ]);
      setProject(projData.data);
      setTasks(taskData.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  /* ── Smart progress: max of (stage-based %, task completion %) ── */
  const smartProgress = useMemo(() => {
    if (!project) return 0;
    const stagePct = STAGE_BASE_PCT[project.status] ?? 0;

    if (!tasks.length) return stagePct;

    const done     = tasks.filter((t) => t.status === "done").length;
    const taskPct  = Math.round((done / tasks.length) * 100);

    // Use the higher of the two so progress never goes backward
    return Math.max(stagePct, taskPct);
  }, [project, tasks]);

  const recalc = async () => {
    setRecalculating(true);
    try {
      // Also refresh tasks
      const [{ data: prog }, { data: taskData }] = await Promise.all([
        projectApi.recalcProgress(id),
        taskApi.listForProject(id, {}),
      ]);
      setProject((p) => ({ ...p, progress: prog.data.progress }));
      setTasks(taskData.data || []);
      toastSuccess("Progress recalculated!");
    } catch (err) { toastErr(getErrorMessage(err)); }
    finally { setRecalculating(false); }
  };

  const updateStatus = async (status) => {
    try {
      const { data } = await projectApi.update(id, { status });
      setProject(data.data);
      toastSuccess("Status updated!");
    } catch (err) { toastErr(getErrorMessage(err)); }
  };

  if (loading) return <div className="flex justify-center items-center py-32"><Spinner size="lg" /></div>;
  if (error && !project) return <Banner variant="error">{error}</Banner>;
  if (!project) return null;

  const doneTasks  = tasks.filter((t) => t.status === "done").length;
  const backTo     = `/${user.role}/projects`;


  return (
    <div className="animate-fade-in">
      {/* Back link */}
      <Link
        to={backTo}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-blueprint-muted hover:text-brand-600 mb-6 transition-colors group"
      >
        <ArrowLeft className="h-3.5 w-3.5 group-hover:-translate-x-0.5 transition-transform" />
        Back to projects
      </Link>

      {error && <Banner variant="error" className="mb-5">{error}</Banner>}

      {/* Hero header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5 mb-6">
        <div>
          <div className="flex items-center gap-3 mb-2 flex-wrap">
            <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-blueprint-ink">{project.name}</h1>
            <StatusBadge status={project.status} />
          </div>
          <p className="text-sm text-blueprint-muted max-w-xl leading-relaxed">
            {project.description || "No description provided."}
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-3">
            {project.client?.name && (
              <Badge variant="blue" size="sm" dot>
                <Users className="h-3 w-3 mr-0.5" /> {project.client.name}
              </Badge>
            )}
            {project.deadline && (
              <Badge variant="default" size="sm" dot>
                <Calendar className="h-3 w-3 mr-0.5" /> {new Date(project.deadline).toLocaleDateString()}
              </Badge>
            )}
          </div>
        </div>

        {/* Admin controls */}
        {user.role === "admin" && (
          <div className="flex items-center gap-2 shrink-0">
            <Select value={project.status} onChange={(e) => updateStatus(e.target.value)} className="w-auto py-2 text-xs">
              {STAGES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
            </Select>
          </div>
        )}
      </div>

      {/* Progress card */}
      <ProgressCard
        progress={smartProgress}
        status={project.status}
        canRecalc={user.role === "admin" || user.role === "developer"}
        recalculating={recalculating}
        onRecalc={recalc}
        isAdmin={user.role === "admin"}
        onStatusChange={updateStatus}
        doneTasks={doneTasks}
        totalTasks={tasks.length}
      />



      {/* Tabs */}
      <div className="mb-6">
        <Tabs tabs={TABS} active={tab} onChange={setTab} />
      </div>

      {/* Tab content */}
      <div>
        {tab === "Overview"  && <OverviewTab project={project} />}
        {tab === "Tasks"     && <TasksTab project={project} user={user} />}
        {tab === "Feedback"  && <FeedbackTab project={project} user={user} />}
        {tab === "Messages"  && <MessagesTab project={project} user={user} />}
        {tab === "Activity"  && <ActivityTab project={project} />}
      </div>
    </div>
  );
}

/* ── Progress Card with SVG ring + bar (pure inline styles) ──── */
function ProgressCard({ progress, status, canRecalc, recalculating, onRecalc, isAdmin, onStatusChange, doneTasks = 0, totalTasks = 0 }) {
  const pct = Math.min(100, Math.max(0, progress ?? 0));

  /* SVG ring */
  const r    = 36;
  const circ = 2 * Math.PI * r;
  const fill = (pct / 100) * circ;

  const ringColor = "#2563EB";

  return (
    <div style={{ background: "#fff", borderRadius: "1rem", border: "1px solid #E2E8F0", boxShadow: "0 1px 3px rgba(15,23,42,0.05)", padding: "1.5rem", marginBottom: "1.5rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "1.5rem" }}>

        {/* ── SVG Ring */}
        <div style={{ position: "relative", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="100" height="100" viewBox="0 0 100 100">
            {/* Track */}
            <circle cx="50" cy="50" r={r} fill="none" stroke="#F1F5F9" strokeWidth="10" />
            {/* Fill — only render if pct > 0 */}
            {pct > 0 && (
              <circle
                cx="50" cy="50" r={r}
                fill="none"
                stroke={ringColor}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={`${fill} ${circ}`}
                transform="rotate(-90 50 50)"
                style={{ transition: "stroke-dasharray 1.2s ease" }}
              />
            )}
          </svg>
          {/* Label inside ring */}
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <span style={{ fontFamily: "inherit", fontWeight: 800, fontSize: "1.1rem", color: "#0F172A", lineHeight: 1 }}>
              {pct}%
            </span>
          </div>
        </div>

        {/* ── Right side */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* Header row */}
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.75rem" }}>
            <div>
              <p style={{ fontFamily: "inherit", fontSize: "0.65rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "#64748B", margin: 0 }}>
                Project Progress
              </p>
              <p style={{ fontFamily: "inherit", fontWeight: 800, fontSize: "1.5rem", color: "#0F172A", lineHeight: 1.1, margin: "2px 0 0" }}>
                {pct}% complete
              </p>
              <p style={{ fontSize: "0.75rem", color: "#64748B", margin: "4px 0 0", display: "flex", alignItems: "center", gap: "4px" }}>
                {totalTasks > 0 ? (
                  <>✅ {doneTasks}/{totalTasks} tasks completed</>
                ) : (
                  <>📍 Stage-based estimate</>
                )}
              </p>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              {isAdmin && (
                <Select value={status} onChange={(e) => onStatusChange(e.target.value)} className="w-auto py-1.5 text-xs">
                  {STAGES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
                </Select>
              )}
              {canRecalc && (
                <Button size="sm" variant="outline" onClick={onRecalc} disabled={recalculating}>
                  <RefreshCw className={`h-3.5 w-3.5 ${recalculating ? "animate-spin" : ""}`} />
                  Recalculate
                </Button>
              )}
            </div>
          </div>

          {/* ── Bar track */}
          <div style={{ width: "100%", height: "10px", borderRadius: "999px", background: "#E2E8F0", overflow: "hidden" }}>
            <div style={{
              height: "100%",
              width: `${pct}%`,
              minWidth: pct > 0 ? "10px" : "0px",
              borderRadius: "999px",
              background: "linear-gradient(90deg, #3B82F6, #2563EB)",
              transition: "width 1.2s cubic-bezier(0.25,0.46,0.45,0.94)",
            }} />
          </div>

          {/* ── Segment labels */}
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: "4px" }}>
            <span style={{ fontSize: "10px", color: "#94A3B8" }}>0%</span>
            <span style={{ fontSize: "10px", color: "#94A3B8" }}>50%</span>
            <span style={{ fontSize: "10px", color: "#94A3B8" }}>100%</span>
          </div>

          {/* ── Pipeline */}
          <div className="mt-5">
            <PipelineRail activeStage={status} />
          </div>
        </div>
      </div>
    </div>
  );
}

function OverviewTab({ project }) {
  return (
    <div className="grid md:grid-cols-2 gap-5">
      {/* Client */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <p className="font-mono text-[10px] uppercase tracking-widest text-slate-500 mb-3">Client</p>
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 font-bold font-display">
            {project.client?.name?.[0]?.toUpperCase() || "?"}
          </div>
          <div>
            <p className="font-semibold text-slate-900">{project.client?.name}</p>
            <p className="text-xs text-slate-500">{project.client?.email}</p>
          </div>
        </div>
      </div>

      {/* Team */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <p className="font-mono text-[10px] uppercase tracking-widest text-slate-500 mb-3">
          Team ({project.developers?.length || 0})
        </p>
        <div className="space-y-2.5">
          {project.developers?.map((d) => {
            const isLead = project.leadDeveloper?._id === d._id || project.leadDeveloper === d._id;
            return (
              <div key={d._id} className="flex items-center gap-3">
                <div className={`h-8 w-8 rounded-xl flex items-center justify-center text-white text-xs font-bold shrink-0 ${isLead ? "bg-amber-500" : "bg-slate-900"}`}>
                  {d.name?.[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900 truncate">{d.name}</p>
                    {isLead && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-600 bg-amber-50 border border-amber-200 rounded-full px-1.5 py-0.5">
                        👑 Lead
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-mono text-slate-500">{d.publicUserId}</p>
                </div>
              </div>
            );
          })}
          {!project.developers?.length && (
            <p className="text-sm text-slate-500">No developers assigned yet.</p>
          )}
        </div>
      </div>

      {/* Tags */}
      {project.tags?.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:col-span-2">
          <p className="font-mono text-[10px] uppercase tracking-widest text-slate-500 mb-3">Tags</p>
          <div className="flex flex-wrap gap-2">
            {project.tags.map((t) => (
              <Badge key={t} variant="blue" size="md"><Tag className="h-3 w-3" /> {t}</Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
