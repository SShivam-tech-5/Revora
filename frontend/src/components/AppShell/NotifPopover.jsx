import { NavLink } from "react-router-dom";
import { X, Inbox } from "lucide-react";
import { NOTIF_ICONS } from "./constants";
import { timeAgo } from "./utils";

export default function NotifPopover({ notifications, onMarkAll, onMarkOne, onClose }) {
  const unread = notifications.filter((n) => !n.read);

  return (
    <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-card-xl border border-slate-200 z-50 animate-scale-in overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-900">Notifications</span>
          {unread.length > 0 && (
            <span className="h-5 px-2 rounded-full bg-blue-50 text-blue-600 text-[11px] font-bold flex items-center justify-center">
              {unread.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {unread.length > 0 && (
            <button
              onClick={onMarkAll}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors"
            >
              Mark all read
            </button>
          )}
          <button
            onClick={onClose}
            className="h-6 w-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="max-h-80 overflow-y-auto divide-y divide-slate-50">
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center px-4">
            <Inbox className="h-8 w-8 text-slate-300 mb-2" />
            <p className="text-sm text-slate-400">All caught up!</p>
          </div>
        ) : (
          notifications.slice(0, 10).map((n) => {
            const config = NOTIF_ICONS[n.type] || NOTIF_ICONS.default;
            const Icon = config.Icon;
            const isRejected = n.type === "MESSAGE_REJECTED";
            return (
              <button
                key={n._id}
                onClick={() => onMarkOne(n._id)}
                className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-colors ${
                  isRejected && !n.read
                    ? "bg-red-50/60 hover:bg-red-50"
                    : !n.read
                      ? "bg-blue-50/40 hover:bg-blue-50/70"
                      : "hover:bg-slate-50"
                }`}
              >
                <div
                  className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                  style={{ background: config.bg }}
                >
                  <Icon className="h-4 w-4" style={{ color: config.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  {n.title && (
                    <p className={`text-xs font-bold mb-0.5 ${isRejected ? "text-red-700" : "text-slate-900"}`}>
                      {n.title}
                    </p>
                  )}
                  <p className={`text-xs leading-snug line-clamp-3 ${n.read ? "text-slate-600" : "text-slate-900 font-medium"}`}>
                    {n.message}
                  </p>
                  {n.reason && (
                    <p className="text-[10px] text-red-600 font-mono mt-1 truncate">
                      Reason: {n.reason}
                    </p>
                  )}
                  <p className="text-[10px] text-slate-400 mt-1 font-mono">
                    {n.project?.name ? `${n.project.name} · ` : ""}
                    {timeAgo(n.createdAt)}
                  </p>
                </div>
                {!n.read && (
                  <span className={`h-2 w-2 rounded-full mt-1.5 shrink-0 ${isRejected ? "bg-red-600" : "bg-blue-600"}`} />
                )}
              </button>
            );
          })
        )}
      </div>

      <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50">
        <NavLink
          to="/notifications"
          onClick={onClose}
          className="block text-center text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors"
        >
          View all notifications →
        </NavLink>
      </div>
    </div>
  );
}
