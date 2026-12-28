import { useEffect, useState } from "react";
import { Plus, Trash2, GripVertical, CheckCircle2, Clock, Eye, ListChecks } from "lucide-react";
import { taskApi } from "../../../api/endpoints";
import { getErrorMessage } from "../../../api/client";
import { Button, Select, EmptyState, Spinner, Banner, Modal, Input, Textarea, Badge } from "../../../components/ui";
import { AttachmentField, AttachmentPreview } from "../../../components/AttachmentField";
import { useToast } from "../../../context/ToastContext";

const COLUMNS = [
  { key: "todo",        label: "To Do",       icon: ListChecks,   lane: "bg-slate-50/60",  badge: "slate",   border: "border-slate-200" },
  { key: "in_progress", label: "In Progress",  icon: Clock,        lane: "bg-blue-50/40",   badge: "blue",    border: "border-blue-200"  },
  { key: "review",      label: "In Review",    icon: Eye,          lane: "bg-slate-50/60",  badge: "primary", border: "border-slate-300" },
  { key: "done",        label: "Done",         icon: CheckCircle2, lane: "bg-emerald-50/30",badge: "success", border: "border-emerald-200" },
];

const PRIORITY_BADGE = {
  low:    { cls: "bg-slate-100 text-slate-500",    dot: "bg-slate-400"   },
  medium: { cls: "bg-blue-100 text-blue-600",      dot: "bg-blue-500"    },
  high:   { cls: "bg-amber-100 text-amber-700",    dot: "bg-amber-500"   },
  urgent: { cls: "bg-red-100 text-red-600",        dot: "bg-red-500"     },
};

export default function TasksTab({ project, user }) {
  const [tasks,      setTasks]      = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState("");
  const [modalOpen,  setModalOpen]  = useState(false);
  const [view,       setView]       = useState("kanban"); // kanban | list
  const { success, error: toastErr } = useToast();

  // Lead developer check
  const leadId = project.leadDeveloper?._id || project.leadDeveloper;
  const isLeadDev = user.role === "developer" && leadId && String(leadId) === String(user._id);
  const canAssignOthers = user.role === "admin" || isLeadDev;

  const canCreate  = user.role === "admin" || user.role === "developer";
  const canDelete  = user.role === "admin";
  const canEditTask = (t) =>
    user.role === "admin" ||
    isLeadDev ||
    (user.role === "developer" && t.assignedTo?._id === user._id);

  const load = () => {
    setLoading(true);
    taskApi.listForProject(project._id, {})
      .then(({ data }) => setTasks(data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(load, [project._id]);

  const updateStatus = async (task, status) => {
    try {
      await taskApi.update(task._id, { status });
      setTasks((prev) => prev.map((t) => t._id === task._id ? { ...t, status } : t));
      success("Task status updated");
    } catch (err) { toastErr(getErrorMessage(err)); }
  };

  const addAttachment = async (task, att) => {
    try {
      await taskApi.update(task._id, { attachments: [...(task.attachments || []), att] });
      load();
    } catch (err) { toastErr(getErrorMessage(err)); }
  };

  const remove = async (task) => {
    if (!confirm(`Delete task "${task.title}"?`)) return;
    try { await taskApi.remove(task._id); setTasks((p) => p.filter((t) => t._id !== task._id)); success("Task deleted"); }
    catch (err) { toastErr(getErrorMessage(err)); }
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;

  return (
    <div>
      {error && <Banner variant="error" className="mb-4">{error}</Banner>}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
          {[["kanban", "Kanban"], ["list", "List"]].map(([v, l]) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-4 py-1.5 text-sm font-semibold rounded-lg transition-all ${view === v ? "bg-white shadow-sm text-blue-600" : "text-slate-600 hover:text-slate-900"}`}
            >
              {l}
            </button>
          ))}
        </div>
        {canCreate && (
          <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> New task
          </Button>
        )}
      </div>

      {tasks.length === 0 ? (
        <EmptyState icon={ListChecks} title="No tasks yet" description="Add the first task to get the project moving." action={canCreate && <Button variant="primary" onClick={() => setModalOpen(true)}><Plus className="h-4 w-4" />Add first task</Button>} />
      ) : view === "kanban" ? (
        <KanbanBoard tasks={tasks} canEditTask={canEditTask} canDelete={canDelete} onStatusChange={updateStatus} onDelete={remove} onAttach={addAttachment} />
      ) : (
        <ListView tasks={tasks} canEditTask={canEditTask} canDelete={canDelete} onStatusChange={updateStatus} onDelete={remove} onAttach={addAttachment} />
      )}

      <NewTaskModal open={modalOpen} onClose={() => setModalOpen(false)} onCreated={load} project={project} canAssignOthers={canAssignOthers} user={user} />
    </div>
  );
}

/* ── Kanban Board ─────────────────────────────────── */
function KanbanBoard({ tasks, canEditTask, canDelete, onStatusChange, onDelete, onAttach }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {COLUMNS.map((col) => {
        const colTasks = tasks.filter((t) => t.status === col.key);
        const Icon = col.icon;
        return (
          <div key={col.key} className={`rounded-2xl border ${col.border} p-4 min-h-[300px] flex flex-col gap-3 ${col.lane}`}>
            {/* Column header */}
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-slate-500" />
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">{col.label}</span>
              </div>
              <Badge variant={col.badge} size="sm">{colTasks.length}</Badge>
            </div>
            {/* Cards */}
            {colTasks.map((t) => (
              <KanbanCard
                key={t._id}
                task={t}
                columns={COLUMNS}
                canEdit={canEditTask(t)}
                canDelete={canDelete}
                onStatusChange={onStatusChange}
                onDelete={onDelete}
                onAttach={onAttach}
              />
            ))}
            {colTasks.length === 0 && (
              <div className="flex-1 flex items-center justify-center">
                <p className="text-xs text-slate-400 text-center">No tasks</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function KanbanCard({ task: t, columns, canEdit, canDelete, onStatusChange, onDelete, onAttach }) {
  const pri = PRIORITY_BADGE[t.priority] ?? PRIORITY_BADGE.medium;
  const overdue = t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "done";

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3.5 hover:shadow-card hover:border-blue-300 transition-all duration-200 group">
      {/* Priority dot + title */}
      <div className="flex items-start gap-2 mb-2">
        <span className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${pri.dot}`} />
        <p className="text-sm font-semibold text-slate-900 leading-snug">{t.title}</p>
      </div>

      {/* Description */}
      {t.description && (
        <p className="text-xs text-slate-500 line-clamp-2 mb-2 ml-4">{t.description}</p>
      )}

      {/* Attachments */}
      {t.attachments?.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2 ml-4">
          {t.attachments.map((a, i) => <AttachmentPreview key={a.publicId || i} attachment={a} />)}
        </div>
      )}

      {/* Add attachment */}
      {canEdit && (
        <div className="ml-4 mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <AttachmentField value={null} onChange={(att) => att && onAttach(t, att)} />
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between mt-2 ml-4 gap-2">
        <div className="flex flex-col gap-0.5">
          {t.assignedTo && <span className="text-[11px] text-slate-500 font-medium">{t.assignedTo.name}</span>}
          {t.dueDate && (
            <span className={`text-[10px] font-mono ${overdue ? "text-red-500 font-bold" : "text-slate-400"}`}>
              {overdue ? "⚠ " : ""}Due {new Date(t.dueDate).toLocaleDateString()}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {canEdit && (
            <select
              value={t.status}
              onChange={(e) => onStatusChange(t, e.target.value)}
              className="text-[10px] font-mono bg-blue-50 text-blue-700 border border-blue-200 rounded-lg px-1.5 py-1 outline-none cursor-pointer hover:bg-blue-100 transition-colors"
            >
              {columns.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
          )}
          {canDelete && (
            <button onClick={() => onDelete(t)} className="text-slate-400 hover:text-red-500 transition-colors">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── List View ────────────────────────────────────── */
function ListView({ tasks, canEditTask, canDelete, onStatusChange, onDelete, onAttach }) {
  const STATUS_COLOR = { todo: "slate", in_progress: "blue", review: "primary", done: "success" };
  const STATUS_LABEL = { todo: "To Do", in_progress: "In Progress", review: "In Review", done: "Done" };
  return (
    <div className="space-y-2">
      {tasks.map((t) => {
        const pri = PRIORITY_BADGE[t.priority] ?? PRIORITY_BADGE.medium;
        return (
          <div key={t._id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex items-start justify-between gap-4 hover:border-blue-300 hover:shadow-card transition-all">
            <div className="flex items-start gap-3 min-w-0">
              <span className={`mt-2 h-2.5 w-2.5 rounded-full shrink-0 ${pri.dot}`} />
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 text-sm">{t.title}</p>
                {t.description && <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{t.description}</p>}
                <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-500">
                  {t.assignedTo && <span>→ {t.assignedTo.name}</span>}
                  {t.dueDate && <span className={new Date(t.dueDate) < new Date() && t.status !== "done" ? "text-red-500 font-semibold" : ""}>Due {new Date(t.dueDate).toLocaleDateString()}</span>}
                </div>
                {t.attachments?.length > 0 && <div className="flex gap-1.5 mt-2">{t.attachments.map((a, i) => <AttachmentPreview key={i} attachment={a} />)}</div>}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Badge variant={STATUS_COLOR[t.status] || "slate"} size="sm" dot>{STATUS_LABEL[t.status]}</Badge>
              {canEditTask(t) && (
                <select value={t.status} onChange={(e) => onStatusChange(t, e.target.value)} className="text-[10px] font-mono bg-blue-50 text-blue-700 border border-blue-200 rounded-lg px-2 py-1 outline-none cursor-pointer">
                  {COLUMNS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                </select>
              )}
              {canDelete && <button onClick={() => onDelete(t)} className="text-slate-400 hover:text-red-500 transition-colors"><Trash2 className="h-4 w-4" /></button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ── New Task Modal ───────────────────────────────── */
function NewTaskModal({ open, onClose, onCreated, project, canAssignOthers, user }) {
  const [form, setForm] = useState({ title: "", description: "", assignedTo: "", priority: "medium", dueDate: "" });
  const [attachment, setAttachment] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { success } = useToast();

  // Pre-fill assignedTo for regular devs (they can only assign to themselves)
  useEffect(() => {
    if (!canAssignOthers && user?.role === "developer") {
      setForm((f) => ({ ...f, assignedTo: user._id }));
    }
  }, [canAssignOthers, user?._id, open]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (canAssignOthers && !form.assignedTo) return setError("Please assign the task to a developer");
    setLoading(true);
    try {
      await taskApi.create({ ...form, project: project._id, attachments: attachment ? [attachment] : [] });
      setForm({ title: "", description: "", assignedTo: canAssignOthers ? "" : user._id, priority: "medium", dueDate: "" });
      setAttachment(null);
      onCreated();
      onClose();
      success("Task created successfully!");
    } catch (err) { setError(err?.response?.data?.message || "Failed to create task"); }
    finally { setLoading(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Create new task">
      {error && <Banner variant="error" className="mb-4">{error}</Banner>}
      <form onSubmit={submit} className="space-y-4">
        <Input label="Task title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="What needs to be done?" />
        <Textarea label="Description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional details…" />

        {/* Assign to — admin/lead sees full dropdown; regular dev sees read-only own name */}
        {canAssignOthers ? (
          <Select label="Assign to developer" value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}>
            <option value="">Select a developer…</option>
            {project.developers?.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
          </Select>
        ) : (
          <div>
            <span className="block text-sm font-semibold text-blueprint-ink mb-1.5">Assigned to</span>
            <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
              {project.developers?.find((d) => d._id === user._id)?.name || user.name} <span className="text-slate-400">(you)</span>
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Select label="Priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            {["low", "medium", "high", "urgent"].map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}
          </Select>
          <Input label="Due date" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
        </div>
        <div>
          <span className="block text-sm font-semibold text-blueprint-ink mb-1.5">Attachment (optional)</span>
          <AttachmentField value={attachment} onChange={setAttachment} />
        </div>
        <Button type="submit" variant="primary" className="w-full" disabled={loading}>
          {loading ? "Creating…" : "Create task"}
        </Button>
      </form>
    </Modal>
  );
}
