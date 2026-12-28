import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FolderKanban, Search, SlidersHorizontal } from "lucide-react";
import { projectApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import { PageHeader, Spinner, EmptyState, Banner, ProgressBar, Badge } from "../../components/ui";
import { StatusBadge } from "../../components/PipelineRail";
import { useAuth } from "../../context/AuthContext";

export default function ProjectList() {
  const { user }  = useAuth();
  const [projects, setProjects] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState("");
  const [status,   setStatus]   = useState("");
  const [search,   setSearch]   = useState("");

  useEffect(() => {
    setLoading(true);
    const params = {};
    if (status) params.status = status;
    projectApi.list(params)
      .then(({ data }) => setProjects(data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [status]);

  const filtered = projects.filter((p) =>
    !search.trim() || p.name.toLowerCase().includes(search.toLowerCase()) || p.description?.toLowerCase().includes(search.toLowerCase())
  );

  const STAGES = ["planning","design","development","testing","staging","live","completed"];

  return (
    <div>
      <PageHeader
        eyebrow={user?.role === "developer" ? "Developer" : user?.role === "admin" ? "Admin" : "Client"}
        title="My projects"
        description="Every project you're part of, in one place."
      />

      {error && <Banner variant="error" className="mb-5">{error}</Banner>}

      {/* Filter bar */}
      <div className="flex flex-wrap gap-3 mb-6">
        {/* Search */}
        <div className="flex-1 min-w-[180px] relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-blueprint-muted pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects…"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
          />
        </div>

        {/* Status filter pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <SlidersHorizontal className="h-4 w-4 text-slate-400 shrink-0" />
          {["", ...STAGES].slice(0, 5).map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={[
                "text-xs font-semibold px-3 py-1.5 rounded-full border transition-all duration-200",
                status === s
                  ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                  : "bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900",
              ].join(" ")}
            >
              {s === "" ? "All" : s[0].toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm">
          <EmptyState icon={FolderKanban} title="No projects found" description="Try adjusting your search or filter." />
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {filtered.map((p, i) => (
            <ProjectCard key={p._id} project={p} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}

function ProjectCard({ project: p, index }) {
  const overdue = p.deadline && new Date(p.deadline) < new Date() && p.status !== "completed";

  return (
    <Link to={`/projects/${p._id}`} className="block">
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 hover-lift hover:border-blue-300 hover:shadow-card transition-all duration-300 animate-fade-in-up h-full flex flex-col"
        style={{ animationDelay: `${index * 60}ms` }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-start gap-3">
            {/* Project icon */}
            <div className="h-10 w-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
              <FolderKanban className="h-5 w-5 text-blue-600" />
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

        {/* Description */}
        <p className="text-sm text-slate-500 line-clamp-2 mb-4 flex-1">{p.description || "No description provided."}</p>

        {/* Progress */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wide">Progress</span>
            <span className="text-xs font-bold text-blue-600">{p.progress ?? 0}%</span>
          </div>
          <ProgressBar value={p.progress ?? 0} color="blue" showLabel={false} />
        </div>

        {/* Footer meta */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <div className="flex items-center gap-3">
            {p.developers?.length > 0 && (
              <div className="flex -space-x-2">
                {p.developers.slice(0, 3).map((d) => (
                  <div
                    key={d._id}
                    title={d.name}
                    className="h-6 w-6 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white shadow-sm"
                  >
                    {d.name?.[0]?.toUpperCase()}
                  </div>
                ))}
                {p.developers.length > 3 && (
                  <div className="h-6 w-6 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold flex items-center justify-center border-2 border-white">
                    +{p.developers.length - 3}
                  </div>
                )}
              </div>
            )}
          </div>
          {p.deadline && (
            <span className={`text-[11px] font-mono font-semibold ${overdue ? "text-red-500" : "text-slate-400"}`}>
              {overdue ? "⚠ Overdue · " : ""}
              {new Date(p.deadline).toLocaleDateString()}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
