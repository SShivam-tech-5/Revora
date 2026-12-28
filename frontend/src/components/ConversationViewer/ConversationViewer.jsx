import { useEffect, useRef, useState } from "react";
import { X, Send, MessageSquare, Shield, Code2, Users } from "lucide-react";
import { messageApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import { useSocket } from "../../hooks/useSocket";
import { Spinner, Banner } from "../ui";
import { AttachmentField, AttachmentPreview } from "../AttachmentField";
import { useAuth } from "../../context/AuthContext";

const ROLE_STYLE = {
  admin:     { label: "Admin",     bg: "bg-slate-100",  text: "text-slate-800", icon: Shield    },
  developer: { label: "Dev",       bg: "bg-blue-100",   text: "text-blue-700",  icon: Code2     },
  client:    { label: "Client",    bg: "bg-blue-50",    text: "text-blue-600",  icon: Users     },
};

export default function ConversationViewer({ project, onClose }) {
  const { user } = useAuth();
  const [messages,   setMessages]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState("");
  const [text,       setText]       = useState("");
  const [attachment, setAttachment] = useState(null);
  const socketRef = useSocket();
  const bottomRef = useRef(null);

  /* Load history */
  useEffect(() => {
    setLoading(true);
    messageApi.listForProject(project._id)
      .then(({ data }) => setMessages(data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [project._id]);

  /* Socket: join room + listen */
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;
    const join = () => socket.emit("project:join", project._id);
    if (socket.connected) join();
    socket.on("connect", join);
    const onMsg = (msg) => {
      if (msg.project === project._id || msg.project?._id === project._id) {
        setMessages((m) => [...m, msg]);
      }
    };
    socket.on("message:new", onMsg);
    return () => { socket.off("connect", join); socket.off("message:new", onMsg); };
  }, [socketRef, project._id]);

  /* Auto-scroll */
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const send = (e) => {
    e.preventDefault();
    if ((!text.trim() && !attachment) || !socketRef.current) return;
    socketRef.current.emit("message:send", {
      projectId: project._id,
      text: text.trim(),
      attachment: attachment || undefined,
    });
    setText("");
    setAttachment(null);
  };

  return (
    /* Backdrop */
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(15,23,42,0.6)", backdropFilter: "blur(4px)" }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-scale-in"
        style={{ height: "min(680px, 90vh)" }}>

        {/* Header */}
        <div style={{ background: "#0F172A" }} className="px-5 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center">
              <MessageSquare className="h-4.5 w-4.5 text-white" />
            </div>
            <div>
              <p className="font-display font-bold text-white leading-none">{project.name}</p>
              <p className="text-slate-400 text-[11px] font-mono mt-0.5">
                {project.developers?.length} developer{project.developers?.length !== 1 ? "s" : ""} · {project.client?.name}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="h-8 w-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Participants strip */}
        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-slate-200 bg-slate-50 overflow-x-auto shrink-0 flex-wrap">
          <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500 mr-1 shrink-0">Participants:</span>
          {[project.client, ...(project.developers || [])].filter(Boolean).map((p) => {
            const rs = ROLE_STYLE[p.role] ?? ROLE_STYLE.client;
            const Icon = rs.icon;
            return (
              <span key={p._id} className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${rs.bg} ${rs.text} shrink-0`}>
                <Icon className="h-3 w-3" /> {p.name}
              </span>
            );
          })}
        </div>

        {/* Message list */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {loading ? (
            <div className="flex justify-center py-16"><Spinner size="lg" /></div>
          ) : error ? (
            <Banner variant="error">{error}</Banner>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
              <div className="h-14 w-14 rounded-2xl bg-blue-50 flex items-center justify-center">
                <MessageSquare className="h-7 w-7 text-blue-600" />
              </div>
              <p className="font-display font-bold text-slate-900">No messages yet</p>
              <p className="text-sm text-slate-500">The team hasn't started chatting about this project.</p>
            </div>
          ) : (
            messages.map((m) => {
              const isMe = m.sender?._id === user._id;
              const rs   = ROLE_STYLE[m.sender?.role] ?? ROLE_STYLE.client;
              const Icon = rs.icon;
              return (
                <div key={m._id} className={`flex ${isMe ? "justify-end" : "justify-start"} gap-2.5`}>
                  {/* Avatar (other side) */}
                  {!isMe && (
                    <div className={`h-7 w-7 rounded-xl ${rs.bg} flex items-center justify-center shrink-0 mt-1`}>
                      <Icon className={`h-3.5 w-3.5 ${rs.text}`} />
                    </div>
                  )}
                  <div className={`max-w-[70%] flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                    {/* Sender name + role badge */}
                    {!isMe && (
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-[11px] font-bold text-slate-900">{m.sender?.name}</span>
                        <span className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded-full ${rs.bg} ${rs.text}`}>
                          {rs.label}
                        </span>
                      </div>
                    )}
                    {/* Bubble */}
                    <div
                      className={`rounded-2xl px-4 py-2.5 text-sm ${
                        isMe
                          ? "text-white rounded-tr-none"
                          : "bg-slate-100 text-slate-900 rounded-tl-none border border-slate-200"
                      }`}
                      style={isMe ? { background: "#2563EB" } : {}}
                    >
                      {m.attachment?.url && <AttachmentPreview attachment={m.attachment} className="mb-1.5" />}
                      {m.text && <p className="leading-relaxed">{m.text}</p>}
                    </div>
                    {/* Timestamp */}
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

        {/* Input */}
        <form onSubmit={send} className="border-t border-slate-200 px-4 py-3 shrink-0 bg-white">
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
              placeholder="Reply as admin…"
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
            />
            <button
              type="submit"
              className="h-10 w-10 rounded-xl flex items-center justify-center text-white transition-all hover:bg-blue-700 active:scale-95 bg-blue-600"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
