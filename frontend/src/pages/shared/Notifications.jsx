import { useEffect, useState } from "react";
import { Bell, CheckCheck, Inbox, MessageCircle, ListChecks, AlertCircle, ShieldAlert, Lock } from "lucide-react";
import { notificationApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import { useSocket } from "../../hooks/useSocket";
import { PageHeader, Button, EmptyState, Spinner, Banner } from "../../components/ui";
import { useToast } from "../../context/ToastContext";

function getNotifIcon(n) {
  if (n.type === "MESSAGE_REJECTED" || n.type === "security_alert" || n.type === "security_overdue") {
    return { Icon: ShieldAlert, cls: "bg-red-100 text-red-600" };
  }
  if (n.type === "security_hold" || n.type === "security_redaction_required" || n.type === "security_reupload_required") {
    return { Icon: Lock, cls: "bg-amber-100 text-amber-700" };
  }
  const m = (n.message || "").toLowerCase();
  if (m.includes("task") || m.includes("assign")) return { Icon: ListChecks, cls: "bg-blue-50 text-blue-600" };
  if (m.includes("feedback") || m.includes("approval")) return { Icon: AlertCircle, cls: "bg-slate-100 text-slate-700" };
  if (m.includes("message")) return { Icon: MessageCircle, cls: "bg-blue-50 text-blue-600" };
  return { Icon: Bell, cls: "bg-slate-100 text-slate-600" };
}

function timeAgo(date) {
  const diff  = Date.now() - new Date(date).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins < 1)   return "just now";
  if (mins < 60)  return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

export default function Notifications() {
  const [items,   setItems]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState("");
  const { success } = useToast();
  const socketRef = useSocket();

  const load = () => {
    setLoading(true);
    notificationApi.list()
      .then(({ data }) => setItems(data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  // Live incoming notifications (including rejection warnings on reconnect)
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;
    const onNotif = (notif) => {
      if (!notif?._id) return;
      setItems((prev) => (prev.some((n) => n._id === notif._id) ? prev : [notif, ...prev]));
    };
    socket.on("notification:new", onNotif);
    return () => socket.off("notification:new", onNotif);
  }, [socketRef]);

  const markRead = async (id) => {
    try {
      await notificationApi.markRead(id);
      setItems((p) => p.map((n) => n._id === id ? { ...n, read: true } : n));
    } catch (err) { setError(getErrorMessage(err)); }
  };

  const markAll = async () => {
    try {
      await notificationApi.markAllRead();
      setItems((p) => p.map((n) => ({ ...n, read: true })));
      success("All notifications marked as read");
    } catch (err) { setError(getErrorMessage(err)); }
  };

  const unread = items.filter((n) => !n.read).length;

  return (
    <div>
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        description="Task assignments, security alerts, rejection warnings, and project updates land here."
        actions={
          unread > 0 && (
            <Button variant="outline" size="sm" onClick={markAll}>
              <CheckCheck className="h-4 w-4" /> Mark all read
            </Button>
          )
        }
      />

      {unread > 0 && (
        <div className="mb-6 rounded-2xl bg-blue-50 border border-blue-200 px-5 py-4 flex items-center gap-3 animate-fade-in">
          <div className="h-9 w-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shrink-0 shadow-sm">
            <Bell className="h-4.5 w-4.5" />
          </div>
          <div>
            <p className="text-sm font-bold text-blue-950">{unread} unread notification{unread !== 1 ? "s" : ""}</p>
            <p className="text-xs text-blue-600">You have new updates waiting for you</p>
          </div>
        </div>
      )}

      {error && <Banner variant="error" className="mb-5">{error}</Banner>}

      {loading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm">
          <EmptyState icon={Inbox} title="You're all caught up!" description="No notifications to show right now." />
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((n, i) => {
            const { Icon, cls } = getNotifIcon(n);
            const isRejected = n.type === "MESSAGE_REJECTED";
            return (
              <div
                key={n._id}
                className={[
                  "bg-white rounded-2xl border shadow-sm px-5 py-4 flex items-start gap-4 transition-all duration-200 hover:shadow-card animate-fade-in-up",
                  isRejected && !n.read
                    ? "border-red-300 bg-red-50/40"
                    : !n.read
                      ? "border-blue-200 bg-blue-50/40"
                      : "border-slate-200",
                ].join(" ")}
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${cls}`}>
                  <Icon className="h-4.5 w-4.5" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      {n.title && (
                        <p className={`text-sm font-bold mb-1 ${isRejected ? "text-red-700" : "text-slate-900"}`}>
                          {n.title}
                        </p>
                      )}
                      <p className={`text-sm leading-relaxed whitespace-pre-line ${!n.read ? "font-medium text-slate-900" : "text-slate-600"}`}>
                        {n.message}
                      </p>
                    </div>
                    {!n.read && (
                      <span className={`h-2 w-2 rounded-full mt-1.5 shrink-0 animate-pulse ${isRejected ? "bg-red-600" : "bg-blue-600"}`} />
                    )}
                  </div>

                  {n.reason && (
                    <div className="mt-2 rounded-lg bg-red-50 border border-red-200 px-3 py-1.5 text-xs text-red-800">
                      <span className="font-bold">Reason:</span> {n.reason}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {n.project?.name && (
                      <span className="text-[11px] font-mono font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                        Project: {n.project.name}
                      </span>
                    )}
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {n.read ? "Read" : "Unread"}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {new Date(n.createdAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })} ({timeAgo(n.createdAt)})
                    </span>
                  </div>
                </div>

                {!n.read && (
                  <button
                    onClick={() => markRead(n._id)}
                    className="shrink-0 text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg transition-all"
                  >
                    ✓ Read
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
