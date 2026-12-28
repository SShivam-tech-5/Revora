import { useEffect, useRef, useState } from "react";
import { Send, MessageSquare, Shield, Code2, Users as UsersIcon, Trash2, Lock, Edit3, AlertTriangle } from "lucide-react";
import { messageApi, aiAgentApi } from "../../../api/endpoints";
import { getErrorMessage } from "../../../api/client";
import { useSocket } from "../../../hooks/useSocket";
import { Spinner, Banner } from "../../../components/ui";
import { AttachmentField, AttachmentPreview } from "../../../components/AttachmentField";

const ROLE_STYLE = {
  admin:     { label: "Admin",  bg: "bg-slate-100",  text: "text-slate-800", icon: Shield    },
  developer: { label: "Dev",    bg: "bg-blue-100",   text: "text-blue-700",  icon: Code2     },
  client:    { label: "Client", bg: "bg-blue-50",    text: "text-blue-600",  icon: UsersIcon },
};

const HELD_STATUSES = new Set([
  "PROCESSING",
  "PENDING_ADMIN_REVIEW",
  "OVERDUE",
  "REDACTION_REQUIRED",
  "REUPLOAD_REQUIRED",
  "ANALYSIS_FAILED",
]);

export default function MessagesTab({ project, user }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [securityNotice, setSecurityNotice] = useState("");
  const [text, setText] = useState("");
  const [attachment, setAttachment] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [editingMsg, setEditingMsg] = useState(null); // { _id, text }
  const [resubmitting, setResubmitting] = useState(false);
  const socketRef = useSocket();
  const bottomRef = useRef(null);

  useEffect(() => {
    setLoading(true);
    messageApi.listForProject(project._id)
      .then(({ data }) => setMessages(data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [project._id]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;
    const join = () => socket.emit("project:join", project._id);
    if (socket.connected) join();
    socket.on("connect", join);

    // Sender-only PROCESSING placeholder while AI scans before delivery
    const onProcessing = ({ messageId, projectId: pid, text: t, attachment: att, createdAt }) => {
      if (pid !== project._id) return;
      setMessages((prev) => {
        if (prev.find((m) => m._id === messageId)) return prev;
        return [
          ...prev,
          {
            _id:        messageId,
            project:    pid,
            sender:     { _id: user._id, name: user.name, role: user.role, publicUserId: user.publicUserId },
            text:       t,
            attachment: att,
            aiStatus:   "PROCESSING",
            isBlocked:  true,
            createdAt,
          },
        ];
      });
    };

    // Delivered message (either immediate SAFE or after admin APPROVE)
    const onMsg = (msg) => {
      if (msg.project === project._id || msg.project?._id === project._id) {
        setMessages((prev) => {
          const exists = prev.find((m) => m._id === msg._id);
          if (exists) {
            return prev.map((m) => (m._id === msg._id ? msg : m));
          }
          return [...prev, msg];
        });
      }
    };

    const onHeld = ({ messageId, projectId: pid, status, notice, reason, redactedSuggestion }) => {
      if (pid && pid !== project._id) return;
      setSecurityNotice(notice);
      setMessages((prev) =>
        prev.map((m) =>
          m._id === messageId
            ? { ...m, aiStatus: status, isBlocked: true, blockedReason: reason, redactedSuggestion }
            : m
        )
      );
    };

    const onRedactionRequired = ({ messageId, status, reason, redactedSuggestion }) => {
      setSecurityNotice(`Redaction requested: ${reason}`);
      setMessages((prev) =>
        prev.map((m) =>
          m._id === messageId
            ? { ...m, aiStatus: status, isBlocked: true, blockedReason: reason, redactedSuggestion }
            : m
        )
      );
    };

    const onRejected = ({ messageId, reason }) => {
      setSecurityNotice(`Message rejected by administrator: ${reason}`);
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
    };

    const onDeleted = ({ messageId }) => {
      setMessages((prev) =>
        prev.map((m) =>
          m._id === messageId ? { ...m, text: "", attachment: undefined, deletedAt: new Date().toISOString() } : m
        )
      );
    };

    const onBlocked = ({ messageId }) => {
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
    };

    const onUnblocked = ({ messageId, message: unblockedMsg }) => {
      setMessages((prev) => {
        const exists = prev.find((m) => m._id === messageId);
        if (exists) return prev.map((m) => (m._id === messageId ? unblockedMsg : m));
        return [...prev, unblockedMsg].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      });
    };

    socket.on("message:processing",         onProcessing);
    socket.on("message:new",                onMsg);
    socket.on("message:held",               onHeld);
    socket.on("message:redaction_required", onRedactionRequired);
    socket.on("message:reupload_required",  onRedactionRequired);
    socket.on("message:rejected",           onRejected);
    socket.on("message:deleted",            onDeleted);
    socket.on("message:blocked",            onBlocked);
    socket.on("message:unblocked",          onUnblocked);
    socket.on("socket:error",               (e) => setError(e.message));
    return () => {
      socket.off("connect",                    join);
      socket.off("message:processing",         onProcessing);
      socket.off("message:new",                onMsg);
      socket.off("message:held",               onHeld);
      socket.off("message:redaction_required", onRedactionRequired);
      socket.off("message:reupload_required",  onRedactionRequired);
      socket.off("message:rejected",           onRejected);
      socket.off("message:deleted",            onDeleted);
      socket.off("message:blocked",            onBlocked);
      socket.off("message:unblocked",          onUnblocked);
    };
  }, [socketRef, project._id, user._id, user.name, user.role, user.publicUserId]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const send = (e) => {
    e.preventDefault();
    if ((!text.trim() && !attachment) || !socketRef.current) return;
    setSecurityNotice("");
    socketRef.current.emit("message:send", {
      projectId:  project._id,
      text:       text.trim(),
      attachment: attachment || undefined,
    });
    setText("");
    setAttachment(null);
  };

  const handleResubmit = async (e) => {
    e.preventDefault();
    if (!editingMsg) return;
    setResubmitting(true);
    try {
      const { data } = await aiAgentApi.resubmitMessage(editingMsg._id, {
        text:        editingMsg.text,
        messageType: "project_message",
      });
      setSecurityNotice(data.message);
      setEditingMsg(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setResubmitting(false);
    }
  };

  const handleDelete = async (messageId) => {
    if (!window.confirm("Delete this message?")) return;
    setDeleting(messageId);
    try {
      await messageApi.delete(messageId);
      setMessages((prev) =>
        prev.map((m) =>
          m._id === messageId ? { ...m, text: "", attachment: undefined, deletedAt: new Date().toISOString() } : m
        )
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDeleting(null);
    }
  };

  const rs = ROLE_STYLE[user.role] ?? ROLE_STYLE.client;
  const placeholder = user.role === "client"
    ? "Message the team (admin & developers)…"
    : user.role === "admin"
      ? "Reply as admin…"
      : "Message the team…";

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col" style={{ height: "580px" }}>
      <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-blue-600" />
          <p className="font-display font-bold text-sm text-slate-900">Project conversation</p>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            AI Privacy Protected
          </span>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {[project.client, ...(project.developers || [])].filter(Boolean).slice(0, 4).map((p, idx) => {
            const s = ROLE_STYLE[p.role] ?? ROLE_STYLE.client;
            return (
              <span key={p._id || p.publicUserId || idx} className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${s.bg} ${s.text}`}>
                {p.name?.split(" ")[0]}
              </span>
            );
          })}
        </div>
      </div>

      {error && <div className="px-4 pt-3"><Banner variant="error">{error}</Banner></div>}
      {securityNotice && (
        <div className="px-4 pt-3">
          <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <span className="flex-1">{securityNotice}</span>
            <button onClick={() => setSecurityNotice("")} className="text-amber-600 font-bold">×</button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
        {loading ? (
          <div className="flex justify-center py-16"><Spinner size="lg" /></div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
            <div className="h-14 w-14 rounded-2xl bg-blue-50 flex items-center justify-center">
              <MessageSquare className="h-7 w-7 text-blue-600" />
            </div>
            <p className="font-display font-bold text-slate-900">No messages yet</p>
            <p className="text-sm text-slate-500">Messages are verified by Revora Security AI before delivery.</p>
          </div>
        ) : (
          messages.map((m, idx) => {
            const isMe = m.sender?._id === user._id || m.sender === user._id;
            const sndRs = ROLE_STYLE[m.sender?.role] ?? ROLE_STYLE.client;
            const Icon = sndRs.icon;
            const isDeleted = !!m.deletedAt;
            const isHeld = m.isBlocked && HELD_STATUSES.has(m.aiStatus);
            const canDelete = !isDeleted && (isMe || user.role === "admin");
            return (
              <div key={m._id || `${m.createdAt || "msg"}-${idx}`} className={`flex ${isMe ? "justify-end" : "justify-start"} gap-2 group`}>
                {!isMe && (
                  <div className={`h-7 w-7 rounded-xl ${sndRs.bg} flex items-center justify-center shrink-0 mt-1`}>
                    <Icon className={`h-3.5 w-3.5 ${sndRs.text}`} />
                  </div>
                )}

                <div className={`max-w-[75%] flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                  {!isMe && (
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-[11px] font-bold text-slate-900">{m.sender?.name}</span>
                      <span className={`text-[9px] font-mono font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full ${sndRs.bg} ${sndRs.text}`}>
                        {sndRs.label}
                      </span>
                    </div>
                  )}

                  <div className="flex items-end gap-1.5">
                    {canDelete && isMe && (
                      <button
                        onClick={() => handleDelete(m._id)}
                        disabled={deleting === m._id}
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 shrink-0 mb-1"
                        title="Delete message"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {isDeleted ? (
                      <div className="rounded-2xl px-4 py-2.5 text-sm bg-slate-100 text-slate-400 border border-slate-200 border-dashed italic rounded-tl-none">
                        🗑 This message was deleted
                      </div>
                    ) : (
                      <div
                        className={`rounded-2xl px-4 py-2.5 text-sm ${
                          isHeld
                            ? "bg-amber-50 text-amber-950 border border-amber-300 rounded-tr-none"
                            : isMe
                              ? "text-white rounded-tr-none"
                              : "bg-slate-100 text-slate-900 rounded-tl-none border border-slate-200"
                        }`}
                        style={!isHeld && isMe ? { background: "#2563EB" } : {}}
                      >
                        {m.attachment?.url && <AttachmentPreview attachment={m.attachment} className="mb-1.5" />}
                        {m.text && <p className="leading-relaxed">{m.text}</p>}

                        {isHeld && (
                          <div className="mt-2 pt-2 border-t border-amber-200 text-[11px] space-y-1">
                            <p className="font-mono font-bold text-amber-800 flex items-center gap-1">
                              <Lock className="h-3 w-3" />
                              {m.aiStatus === "PROCESSING"
                                ? "Scanning by Revora Security AI…"
                                : `${m.aiStatus.replace(/_/g, " ")} — Hidden from recipient`}
                            </p>
                            {isMe && m.aiStatus !== "PROCESSING" && (
                              <button
                                type="button"
                                onClick={() => setEditingMsg({ _id: m._id, text: m.redactedSuggestion || m.text })}
                                className="inline-flex items-center gap-1 text-blue-700 font-semibold hover:underline"
                              >
                                <Edit3 className="h-3 w-3" /> Edit / Apply Smart Redaction & Resubmit
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {canDelete && !isMe && (
                      <button
                        onClick={() => handleDelete(m._id)}
                        disabled={deleting === m._id}
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 shrink-0 mb-1"
                        title="Delete message"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <span className="text-[10px] font-mono text-slate-400 mt-1 px-1">
                    {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Resubmission modal/bar for smart redaction */}
      {editingMsg && (
        <form onSubmit={handleResubmit} className="border-t border-amber-200 bg-amber-50 px-4 py-3 space-y-2 shrink-0">
          <div className="flex items-center justify-between text-xs font-bold text-amber-900">
            <span>Review & Edit Redacted Content (Will re-run security scan)</span>
            <button type="button" onClick={() => setEditingMsg(null)} className="text-amber-700">Cancel</button>
          </div>
          <div className="flex gap-2">
            <input
              value={editingMsg.text}
              onChange={(e) => setEditingMsg({ ...editingMsg, text: e.target.value })}
              className="flex-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm outline-none"
            />
            <button
              type="submit"
              disabled={resubmitting}
              className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50"
            >
              {resubmitting ? "Scanning…" : "Resubmit"}
            </button>
          </div>
        </form>
      )}

      <form onSubmit={send} className="border-t border-slate-200 px-4 py-3 bg-white shrink-0">
        {attachment && (
          <div className="mb-2">
            <AttachmentField value={attachment} onChange={setAttachment} />
          </div>
        )}
        <div className="flex items-center gap-2">
          {!attachment && <AttachmentField value={null} onChange={setAttachment} />}
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={placeholder}
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
          />
          <button
            type="submit"
            className="h-10 w-10 rounded-xl flex items-center justify-center text-white transition-all hover:bg-blue-700 active:scale-95 shrink-0 bg-blue-600"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
        <p className="text-[10px] font-mono text-slate-500 mt-1.5 flex items-center gap-1">
          <span className={`inline-block h-1.5 w-1.5 rounded-full ${rs.text.replace("text-", "bg-")}`} />
          Sending as <span className={`font-bold ${rs.text}`}>{user.name} ({rs.label})</span>
        </p>
      </form>
    </div>
  );
}
