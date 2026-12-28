import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Plus, FolderKanban, ArrowRight, Trash2, MessageSquare,
  Eye, Search, AlertTriangle,
} from "lucide-react";
import { projectApi, adminApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import {
  PageHeader, Button, Input, Textarea, EmptyState,
  Spinner, Banner, Modal, Badge,
} from "../../components/ui";
import { StatusBadge } from "../../components/PipelineRail";
import { useToast } from "../../context/ToastContext";
import ConversationViewer from "../../components/ConversationViewer";

export default function AdminProjects() {
  const [projects,   setProjects]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState("");
  const [search,     setSearch]     = useState("");
  const [modalOpen,  setModalOpen]  = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null); // project to confirm-delete
  const [convProject,  setConvProject]  = useState(null); // project whose convo to view
  const { success, error: toastErr } = useToast();
  const navigate = useNavigate();

  const load = () => {
    setLoading(true);
    projectApi.list()
      .then(({ data }) => setProjects(data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await projectApi.delete(deleteTarget._id);
      setProjects((p) => p.filter((x) => x._id !== deleteTarget._id));
      success(`"${deleteTarget.name}" deleted successfully`);
      setDeleteTarget(null);
    } catch (err) {
      toastErr(getErrorMessage(err));
      setDeleteTarget(null);
    }
  };

  const filtered = projects.filter((p) =>
    !search.trim() ||
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.client?.name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Projects"
        description="Manage every engagement — create, view conversations, or remove projects."
        actions={
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> New project
          </Button>
        }
      />

      {error && <Banner variant="error" className="mb-5">{error}</Banner>}

      {/* Search bar */}
      <div className="relative mb-6">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by project name or client…"
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Spinner size="lg" /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm">
          <EmptyState
            icon={FolderKanban}
            title="No projects yet"
            description="Create your first project and assign a team to get started."
            action={<Button variant="primary" onClick={() => setModalOpen(true)}><Plus className="h-4 w-4" />New project</Button>}
          />
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((p) => (
            <ProjectAdminCard
              key={p._id}
              project={p}
              onOpen={() => navigate(`/projects/${p._id}`)}
              onViewConvo={() => setConvProject(p)}
              onDelete={() => setDeleteTarget(p)}
            />
          ))}
        </div>
      )}

      {/* New project modal */}
      <NewProjectModal open={modalOpen} onClose={() => setModalOpen(false)} onCreated={load} />

      {/* Delete confirm modal */}
      <DeleteConfirmModal
        project={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />

      {/* Conversation viewer modal */}
      {convProject && (
        <ConversationViewer
          project={convProject}
          onClose={() => setConvProject(null)}
        />
      )}
    </div>
  );
}

/* ── Project admin card ─────────────────────────── */
function ProjectAdminCard({ project: p, onOpen, onViewConvo, onDelete }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 hover:border-blue-300 hover:shadow-card transition-all group">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
            <FolderKanban className="h-4 w-4 text-blue-600" />
          </div>
          <div>
            <h3 className="font-display font-bold text-slate-900 leading-snug">{p.name}</h3>
            {p.client?.name && (
              <p className="text-xs text-slate-500 mt-0.5">{p.client.name}</p>
            )}
          </div>
        </div>
        <StatusBadge status={p.status} />
      </div>

      <p className="text-sm text-slate-500 line-clamp-2 mb-4">{p.description || "No description provided."}</p>

      {/* Progress bar */}
      <div className="mb-4">
        <div className="flex justify-between text-[11px] font-mono mb-1">
          <span className="text-slate-500">Progress</span>
          <span className="font-bold text-blue-600">{p.progress ?? 0}%</span>
        </div>
        <div style={{ height: "8px", borderRadius: "999px", background: "#E2E8F0", overflow: "hidden" }}>
          <div style={{
            height: "100%",
            width: `${p.progress ?? 0}%`,
            minWidth: p.progress > 0 ? "8px" : "0",
            borderRadius: "999px",
            background: "linear-gradient(90deg, #3B82F6, #2563EB)",
            transition: "width 0.8s ease",
          }} />
        </div>
      </div>

      {/* Team avatars + lead badge */}
      {p.developers?.length > 0 && (
        <div className="mb-4">
          <div className="flex -space-x-2 mb-1.5">
            {p.developers.slice(0, 4).map((d) => (
              <div
                key={d._id}
                title={`${d.name}${p.leadDeveloper?._id === d._id || p.leadDeveloper === d._id ? " 👑 Lead" : ""}`}
                className={`h-6 w-6 rounded-full text-white text-[10px] font-bold flex items-center justify-center border-2 border-white ${p.leadDeveloper?._id === d._id || p.leadDeveloper === d._id ? "bg-amber-500" : "bg-slate-900"}`}
              >
                {d.name?.[0]?.toUpperCase()}
              </div>
            ))}
            {p.developers.length > 4 && (
              <div className="h-6 w-6 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold flex items-center justify-center border-2 border-white">
                +{p.developers.length - 4}
              </div>
            )}
          </div>
          {p.leadDeveloper?.name && (
            <p className="text-[11px] text-amber-600 font-semibold">👑 {p.leadDeveloper.name}</p>
          )}
        </div>
      )}

      {/* Action buttons */}
      <div className="flex items-center gap-2 pt-4 border-t border-slate-100">
        <button
          onClick={onOpen}
          className="flex-1 flex items-center justify-center gap-1.5 text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl py-2 transition-colors"
        >
          <Eye className="h-3.5 w-3.5" /> Open project
        </button>
        <button
          onClick={onViewConvo}
          className="flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl px-3 py-2 transition-colors"
          title="View conversation"
        >
          <MessageSquare className="h-3.5 w-3.5" /> Chat
        </button>
        <button
          onClick={onDelete}
          className="flex items-center gap-1.5 text-xs font-bold text-red-500 bg-red-50 hover:bg-red-100 rounded-xl px-3 py-2 transition-colors"
          title="Delete project"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/* ── Delete confirmation modal ──────────────────── */
function DeleteConfirmModal({ project, onClose, onConfirm }) {
  if (!project) return null;
  return (
    <Modal open={!!project} onClose={onClose} title="Delete project">
      <div className="text-center py-2">
        <div className="h-14 w-14 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="h-7 w-7 text-red-500" />
        </div>
        <p className="font-display font-bold text-blueprint-ink text-lg mb-2">
          Delete "{project.name}"?
        </p>
        <p className="text-sm text-blueprint-muted mb-6 leading-relaxed">
          This will permanently delete the project and all its <strong>tasks, messages, feedback, activities,</strong> and <strong>notifications</strong>. This cannot be undone.
        </p>
        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
          <button
            onClick={onConfirm}
            className="flex-1 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-bold py-2.5 px-4 transition-colors"
          >
            Yes, delete forever
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ── New project modal ── */
function NewProjectModal({ open, onClose, onCreated }) {
  const [form,       setForm]       = useState({ name: "", description: "", client: "", developers: [], leadDeveloper: "", deadline: "" });
  const [clients,    setClients]    = useState([]);
  const [developers, setDevelopers] = useState([]);
  const [error,      setError]      = useState("");
  const [loading,    setLoading]    = useState(false);

  useEffect(() => {
    if (!open) return;
    adminApi.listUsers({ role: "client",    isActive: "true" }).then(({ data }) => setClients(data.data));
    adminApi.listUsers({ role: "developer", isActive: "true" }).then(({ data }) => setDevelopers(data.data));
  }, [open]);

  const toggleDev = (id) =>
    setForm((f) => {
      const next = f.developers.includes(id)
        ? f.developers.filter((d) => d !== id)
        : [...f.developers, id];
      // auto-clear leadDeveloper if they were deselected
      const lead = next.includes(f.leadDeveloper) ? f.leadDeveloper : (next[0] || "");
      return { ...f, developers: next, leadDeveloper: lead };
    });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.client) return setError("Select a client");
    if (form.developers.length < 1) return setError("Assign at least one developer");
    setLoading(true);
    try {
      await projectApi.create({ ...form, leadDeveloper: form.leadDeveloper || form.developers[0] });
      setForm({ name: "", description: "", client: "", developers: [], leadDeveloper: "", deadline: "" });
      onCreated();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // developers that are currently selected in the form
  const selectedDevObjs = developers.filter((d) => form.developers.includes(d._id));

  return (
    <Modal open={open} onClose={onClose} title="New project">
      {error && <Banner variant="error" className="mb-4">{error}</Banner>}
      <form onSubmit={submit} className="space-y-4">
        <Input label="Project name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Brand website redesign" />
        <Textarea label="Description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What is this project about?" />

        <div>
          <label className="block text-sm font-semibold text-blueprint-ink mb-1.5">Client</label>
          <select
            className="w-full rounded-xl border border-blueprint-line bg-white px-3.5 py-2.5 text-sm focus:border-brand-400 focus:ring-2 focus:ring-brand-100 outline-none"
            value={form.client}
            onChange={(e) => setForm({ ...form, client: e.target.value })}
          >
            <option value="">Select a client…</option>
            {clients.map((c) => <option key={c._id} value={c._id}>{c.name} ({c.publicUserId})</option>)}
          </select>
        </div>

        <div>
          <span className="block text-sm font-semibold text-blueprint-ink mb-1.5">Developers</span>
          <div className="border border-blueprint-line rounded-xl max-h-40 overflow-y-auto divide-y divide-blueprint-line">
            {developers.length === 0 && <p className="p-3 text-xs text-blueprint-muted">No active developers available.</p>}
            {developers.map((d) => (
              <label key={d._id} className="flex items-center gap-2.5 px-3 py-2.5 text-sm cursor-pointer hover:bg-brand-50 transition-colors">
                <input type="checkbox" checked={form.developers.includes(d._id)} onChange={() => toggleDev(d._id)} className="accent-brand-500 h-4 w-4" />
                <span className="font-medium text-blueprint-ink">{d.name}</span>
                <span className="text-xs text-blueprint-muted font-mono ml-auto">{d.publicUserId}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Lead developer picker — only visible once at least one dev is selected */}
        {selectedDevObjs.length > 0 && (
          <div>
            <label className="block text-sm font-semibold text-blueprint-ink mb-1.5">👑 Lead Developer</label>
            <select
              className="w-full rounded-xl border border-blueprint-line bg-white px-3.5 py-2.5 text-sm focus:border-brand-400 focus:ring-2 focus:ring-brand-100 outline-none"
              value={form.leadDeveloper || form.developers[0]}
              onChange={(e) => setForm({ ...form, leadDeveloper: e.target.value })}
            >
              {selectedDevObjs.map((d) => (
                <option key={d._id} value={d._id}>{d.name}</option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1">The lead developer can assign tasks to all team members.</p>
          </div>
        )}

        <Input label="Deadline" type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />

        <Button type="submit" variant="primary" className="w-full" disabled={loading}>
          {loading ? "Creating…" : "Create project"}
        </Button>
      </form>
    </Modal>
  );
}
