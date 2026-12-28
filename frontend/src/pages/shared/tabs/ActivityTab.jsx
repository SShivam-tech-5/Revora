import { useEffect, useState } from "react";
import { Activity, Zap, GitBranch, MessageSquare, CheckCircle2, AlertCircle, Clock, RefreshCw } from "lucide-react";
import { activityApi } from "../../../api/endpoints";
import { getErrorMessage } from "../../../api/client";
import { EmptyState, Spinner, Banner } from "../../../components/ui";

const ACTION_ICON = {
  created:   { Icon: Zap,           bg: "bg-blue-50",     text: "text-blue-600"    },
  updated:   { Icon: RefreshCw,     bg: "bg-slate-100",   text: "text-slate-700"   },
  completed: { Icon: CheckCircle2,  bg: "bg-blue-50",     text: "text-blue-600"    },
  message:   { Icon: MessageSquare, bg: "bg-slate-100",   text: "text-slate-700"   },
  feedback:  { Icon: AlertCircle,   bg: "bg-blue-50",     text: "text-blue-600"    },
  default:   { Icon: Clock,         bg: "bg-slate-50",    text: "text-slate-500"   },
};

function getIconCfg(action = "") {
  const lower = action.toLowerCase();
  if (lower.includes("creat")) return ACTION_ICON.created;
  if (lower.includes("complet") || lower.includes("done")) return ACTION_ICON.completed;
  if (lower.includes("message")) return ACTION_ICON.message;
  if (lower.includes("feedback")) return ACTION_ICON.feedback;
  if (lower.includes("updat") || lower.includes("chang") || lower.includes("mov")) return ACTION_ICON.updated;
  return ACTION_ICON.default;
}

function timeAgo(date) {
  const diff = Date.now() - new Date(date).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins < 1)   return "just now";
  if (mins < 60)  return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7)   return `${days}d ago`;
  return new Date(date).toLocaleDateString();
}

export default function ActivityTab({ project }) {
  const [items,   setItems]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState("");

  useEffect(() => {
    activityApi.listForProject(project._id)
      .then(({ data }) => setItems(data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [project._id]);

  if (loading) return <div className="flex justify-center py-16"><Spinner size="lg" /></div>;
  if (error)   return <Banner variant="error">{error}</Banner>;
  if (!items.length) return <EmptyState icon={Activity} title="No activity logged yet" description="Actions on this project will appear here." />;

  /* Group by date */
  const groups = items.reduce((acc, item) => {
    const day = new Date(item.createdAt).toDateString();
    if (!acc[day]) acc[day] = [];
    acc[day].push(item);
    return acc;
  }, {});

  return (
    <div className="space-y-8 animate-fade-in">
      {Object.entries(groups).map(([day, dayItems]) => (
        <div key={day}>
          {/* Day label */}
          <div className="flex items-center gap-3 mb-4">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-widest px-2">
              {new Date(day).toDateString() === new Date().toDateString() ? "Today" : day}
            </span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          {/* Timeline */}
          <div className="relative pl-10">
            {/* Vertical line */}
            <div className="absolute left-4 top-0 bottom-0 w-px bg-slate-200" />

            <div className="space-y-4">
              {dayItems.map((a, i) => {
                const cfg = getIconCfg(a.action);
                const Icon = cfg.Icon;
                return (
                  <div
                    key={a._id}
                    className="relative animate-fade-in-up"
                    style={{ animationDelay: `${i * 50}ms` }}
                  >
                    {/* Icon bubble */}
                    <div className={`absolute -left-10 top-1 h-8 w-8 rounded-xl ${cfg.bg} flex items-center justify-center shadow-sm border-2 border-white`}>
                      <Icon className={`h-3.5 w-3.5 ${cfg.text}`} />
                    </div>

                    {/* Card */}
                    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 hover:border-blue-300 transition-all duration-200">
                      <p className="text-sm font-semibold text-slate-900 leading-snug">{a.action}</p>
                      <div className="flex items-center gap-3 mt-1.5">
                        {a.actor && (
                          <div className="flex items-center gap-1.5">
                            <div className="h-5 w-5 rounded-full bg-slate-900 flex items-center justify-center text-white text-[9px] font-bold">
                              {a.actor.name?.[0]?.toUpperCase()}
                            </div>
                            <span className="text-xs font-semibold text-slate-700">{a.actor.name}</span>
                          </div>
                        )}
                        <span className="text-[11px] font-mono text-slate-400 ml-auto">{timeAgo(a.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
