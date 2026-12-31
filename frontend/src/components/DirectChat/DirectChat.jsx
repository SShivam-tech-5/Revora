import { useEffect, useRef, useState } from "react";
import { Send, X, Shield, Users as UsersIcon, MessageSquare, Trash2, Lock, Edit3, AlertTriangle } from "lucide-react";
import { dmApi, aiAgentApi } from "../../api/endpoints";
import { useSocket } from "../../hooks/useSocket";
import { Spinner } from "../ui";

const ROLE_STYLE = {
  admin:     { label: "Admin",     dot: "#2563EB", bubble: "#2563EB" },
  client:    { label: "Client",    dot: "#0F172A", bubble: "#0F172A" },
  developer: { label: "Developer", dot: "#15803D", bubble: "#15803D" },
};

const HELD_STATUSES = new Set([
  "PROCESSING",
  "PENDING_ADMIN_REVIEW",
  "OVERDUE",
  "REDACTION_REQUIRED",
  "REUPLOAD_REQUIRED",
  "ANALYSIS_FAILED",
]);

function timeStr(d) {
  return new Date(d).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function DirectChat({
  partnerId, partnerName, partnerRole,
  myId, myRole,
  onClose, floating = false, height = "500px",
}) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState("");
  const [editingMsg, setEditingMsg] = useState(null);
  const [resubmitting, setResubmitting] = useState(false);
  const socketRef = useSocket();
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!partnerId) return;
    setLoading(true);
    dmApi.getThread(partnerId)
      .then(({ data }) => {
        setMessages(data.data.messages);
        window.dispatchEvent(new CustomEvent("revora:dm-read"));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [partnerId]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;

    const onProcessing = ({ messageId, recipientId, text: t, createdAt }) => {
      if (String(recipientId) !== String(partnerId)) return;
      setMessages((prev) => {
        if (prev.find((m) => m._id === messageId)) return prev;
        return [
          ...prev,
          {
            _id:       messageId,
            sender:    { _id: myId, role: myRole },
            recipient: { _id: recipientId },
            text:      t,
            aiStatus:  "PROCESSING",
            isBlocked: true,
            createdAt,
          },
        ];
      });
    };

    const isForThisThread = (msg) => {
      const sId = String(msg?.sender?._id || msg?.sender || "");
      const rId = String(msg?.recipient?._id || msg?.recipient || "");
      const pId = String(partnerId || "");
      const mId = String(myId || "");
      return (sId === pId && rId === mId) || (sId === mId && rId === pId);
    };

    const onDM = (msg) => {
      if (isForThisThread(msg)) {
        setMessages((prev) => {
          const exists = prev.find((m) => m._id === msg._id);
          if (exists) return prev.map((m) => (m._id === msg._id ? msg : m));
          return [...prev, msg];
        });
      }
    };

    const onHeld = ({ messageId, status, notice: n, reason, redactedSuggestion }) => {
      setNotice(n);
      setMessages((prev) =>
        prev.map((m) =>
          m._id === messageId
            ? { ...m, aiStatus: status, isBlocked: true, blockedReason: reason, redactedSuggestion }
            : m
        )
      );
    };

    const onRejected = ({ messageId, reason }) => {
      setNotice(`Message rejected by administrator: ${reason}`);
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
    };

    const onDeleted = ({ messageId }) => {
      setMessages((prev) =>
        prev.map((m) =>
          m._id === messageId ? { ...m, text: "", deletedAt: new Date().toISOString() } : m
        )
      );
    };

    const onBlocked = ({ messageId }) => {
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
    };

    const onUnblocked = ({ messageId, message: unblockedMsg }) => {
      if (unblockedMsg && !isForThisThread(unblockedMsg)) return;
      setMessages((prev) => {
        const exists = prev.find((m) => m._id === messageId);
        if (exists) return prev.map((m) => (m._id === messageId ? unblockedMsg : m));
        return [...prev, unblockedMsg].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      });
    };

    socket.on("dm:processing",         onProcessing);
    socket.on("dm:new",                onDM);
    socket.on("dm:held",               onHeld);
    socket.on("dm:redaction_required", onHeld);
    socket.on("dm:reupload_required",  onHeld);
    socket.on("dm:rejected",           onRejected);
    socket.on("dm:deleted",            onDeleted);
    socket.on("dm:blocked",            onBlocked);
    socket.on("dm:unblocked",          onUnblocked);
    return () => {
      socket.off("dm:processing",         onProcessing);
      socket.off("dm:new",                onDM);
      socket.off("dm:held",               onHeld);
      socket.off("dm:redaction_required", onHeld);
      socket.off("dm:reupload_required",  onHeld);
      socket.off("dm:rejected",           onRejected);
      socket.off("dm:deleted",            onDeleted);
      socket.off("dm:blocked",            onBlocked);
      socket.off("dm:unblocked",          onUnblocked);
    };
  }, [socketRef, partnerId, myId, myRole]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !socketRef.current) return;
    setNotice("");
    socketRef.current.emit("dm:send", { recipientId: partnerId, text: trimmed });
    setText("");
    inputRef.current?.focus();
  };

  const handleResubmit = async (e) => {
    e.preventDefault();
    if (!editingMsg) return;
    setResubmitting(true);
    try {
      const { data } = await aiAgentApi.resubmitMessage(editingMsg._id, {
        text:        editingMsg.text,
        messageType: "direct_message",
      });
      setNotice(data.message);
      setEditingMsg(null);
    } catch {
      // handled
    } finally {
      setResubmitting(false);
    }
  };

  const handleDeleteDM = async (messageId) => {
    if (!window.confirm("Delete this message?")) return;
    setDeleting(messageId);
    try {
      await dmApi.delete(messageId);
      setMessages((prev) =>
        prev.map((m) =>
          m._id === messageId ? { ...m, text: "", deletedAt: new Date().toISOString() } : m
        )
      );
    } catch (err) {
      console.error("Delete DM error:", err);
    } finally {
      setDeleting(null);
    }
  };

  const wrapStyle = floating
    ? {
        position: "fixed", bottom: "1.5rem", right: "1.5rem", zIndex: 9999,
        width: "360px", maxHeight: "520px",
        borderRadius: "1rem", overflow: "hidden",
        boxShadow: "0 8px 30px rgba(15,23,42,0.16)",
        display: "flex", flexDirection: "column", background: "#fff",
        border: "1px solid #E2E8F0",
      }
    : {
        display: "flex", flexDirection: "column", background: "#fff",
        borderRadius: "1rem", border: "1px solid #E2E8F0", overflow: "hidden",
        boxShadow: "0 1px 3px rgba(15,23,42,0.05)",
        height,
      };

  const partnerStyle = ROLE_STYLE[partnerRole] ?? ROLE_STYLE.client;
  const myStyle = ROLE_STYLE[myRole] ?? ROLE_STYLE.client;

  return (
    <div style={wrapStyle}>
      <div style={{ background: "#0F172A", padding: "0.875rem 1rem", display: "flex", alignItems: "center", gap: "0.75rem", flexShrink: 0 }}>
        <div style={{ height: "2.25rem", width: "2.25rem", borderRadius: "0.625rem", background: "#2563EB", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          {partnerRole === "admin"
            ? <Shield style={{ height: "1rem", width: "1rem", color: "#fff" }} />
            : <UsersIcon style={{ height: "1rem", width: "1rem", color: "#fff" }} />}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontWeight: 700, color: "#fff", fontSize: "0.875rem", margin: 0, lineHeight: 1.2 }}>{partnerName}</p>
          <div style={{ display: "flex", alignItems: "center", gap: "4px", marginTop: "2px" }}>
            <span style={{ height: "6px", width: "6px", borderRadius: "50%", background: "#10B981", display: "inline-block" }} />
            <span style={{ fontSize: "0.65rem", color: "rgba(255,255,255,0.7)", fontFamily: "monospace", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              {partnerStyle.label} · AI Protected
            </span>
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} style={{ background: "rgba(255,255,255,0.12)", border: "none", borderRadius: "0.5rem", height: "1.75rem", width: "1.75rem", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", flexShrink: 0 }}>
            <X style={{ height: "0.875rem", width: "0.875rem" }} />
          </button>
        )}
      </div>

      {notice && (
        <div style={{ background: "#FFFBEB", borderBottom: "1px solid #FDE68A", padding: "0.5rem 0.75rem", fontSize: "0.72rem", color: "#92400E", display: "flex", alignItems: "flex-start", gap: "6px" }}>
          <AlertTriangle style={{ height: "0.9rem", width: "0.9rem", flexShrink: 0, marginTop: "1px" }} />
          <span style={{ flex: 1 }}>{notice}</span>
          <button onClick={() => setNotice("")} style={{ border: "none", background: "none", cursor: "pointer", fontWeight: 700, color: "#92400E" }}>×</button>
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto", padding: "1rem", display: "flex", flexDirection: "column", gap: "0.625rem" }}>
        {loading ? (
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", flex: 1 }}>
            <Spinner size="md" />
          </div>
        ) : messages.length === 0 ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1, gap: "0.5rem", textAlign: "center" }}>
            <div style={{ height: "3rem", width: "3rem", borderRadius: "0.875rem", background: "#EFF6FF", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <MessageSquare style={{ height: "1.25rem", width: "1.25rem", color: "#2563EB" }} />
            </div>
            <p style={{ fontWeight: 700, color: "#0F172A", fontSize: "0.875rem", margin: 0 }}>Start the conversation</p>
            <p style={{ fontSize: "0.75rem", color: "#64748B", margin: 0 }}>Messages are screened for privacy before delivery</p>
          </div>
        ) : (
          messages.map((m) => {
            const isMe = String(m.sender?._id || m.sender) === String(myId);
            const sStyle = isMe ? myStyle : partnerStyle;
            const isDeleted = !!m.deletedAt;
            const isHeld = m.isBlocked && HELD_STATUSES.has(m.aiStatus);
            const canDelete = !isDeleted && (isMe || myRole === "admin");
            return (
              <div key={m._id} style={{ display: "flex", justifyContent: isMe ? "flex-end" : "flex-start" }}>
                <div style={{ maxWidth: "78%", display: "flex", flexDirection: "column", alignItems: isMe ? "flex-end" : "flex-start" }}>
                  {!isMe && (
                    <div style={{ display: "flex", alignItems: "center", gap: "4px", marginBottom: "3px" }}>
                      <span style={{ height: "6px", width: "6px", borderRadius: "50%", background: sStyle.dot, display: "inline-block" }} />
                      <span style={{ fontSize: "0.65rem", fontWeight: 700, color: "#64748B", fontFamily: "monospace", textTransform: "uppercase" }}>
                        {m.sender?.name} · {sStyle.label}
                      </span>
                    </div>
                  )}

                  <div style={{ display: "flex", alignItems: "flex-end", gap: "6px" }}>
                    {canDelete && isMe && (
                      <button
                        onClick={() => handleDeleteDM(m._id)}
                        disabled={deleting === m._id}
                        title="Delete message"
                        style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", borderRadius: "6px", color: "#94A3B8", display: "flex", alignItems: "center" }}
                      >
                        <Trash2 style={{ height: "0.8rem", width: "0.8rem" }} />
                      </button>
                    )}

                    {isDeleted ? (
                      <div style={{ background: "#F8FAFC", color: "#94A3B8", borderRadius: isMe ? "1rem 1rem 0.25rem 1rem" : "1rem 1rem 1rem 0.25rem", padding: "0.625rem 0.875rem", fontSize: "0.8rem", fontStyle: "italic", border: "1px dashed #E2E8F0" }}>
                        🗑 This message was deleted
                      </div>
                    ) : (
                      <div style={{
                        background: isHeld ? "#FFFBEB" : (isMe ? "#2563EB" : "#F1F5F9"),
                        color: isHeld ? "#78350F" : (isMe ? "#fff" : "#0F172A"),
                        border: isHeld ? "1px solid #FCD34D" : "none",
                        borderRadius: isMe ? "1rem 1rem 0.25rem 1rem" : "1rem 1rem 1rem 0.25rem",
                        padding: "0.625rem 0.875rem", fontSize: "0.875rem",
                        lineHeight: 1.5, wordBreak: "break-word",
                      }}>
                        <div>{m.text}</div>
                        {isHeld && (
                          <div style={{ marginTop: "6px", paddingTop: "6px", borderTop: "1px solid #FDE68A", fontSize: "0.7rem", fontFamily: "monospace" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "4px", fontWeight: 700 }}>
                              <Lock style={{ height: "0.7rem", width: "0.7rem" }} />
                              {m.aiStatus === "PROCESSING" ? "Scanning…" : `${m.aiStatus?.replace(/_/g, " ")} (Held)`}
                            </div>
                            {isMe && m.aiStatus !== "PROCESSING" && (
                              <button
                                type="button"
                                onClick={() => setEditingMsg({ _id: m._id, text: m.redactedSuggestion || m.text })}
                                style={{ marginTop: "4px", background: "none", border: "none", padding: 0, color: "#1D4ED8", cursor: "pointer", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "4px" }}
                              >
                                <Edit3 style={{ height: "0.7rem", width: "0.7rem" }} /> Redact & Resubmit
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {canDelete && !isMe && (
                      <button
                        onClick={() => handleDeleteDM(m._id)}
                        disabled={deleting === m._id}
                        title="Delete message"
                        style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", borderRadius: "6px", color: "#94A3B8", display: "flex", alignItems: "center" }}
                      >
                        <Trash2 style={{ height: "0.8rem", width: "0.8rem" }} />
                      </button>
                    )}
                  </div>

                  <span style={{ fontSize: "0.65rem", color: "#94A3B8", marginTop: "2px", fontFamily: "monospace" }}>
                    {timeStr(m.createdAt)}
                  </span>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {editingMsg && (
        <form onSubmit={handleResubmit} style={{ borderTop: "1px solid #FDE68A", padding: "0.6rem 0.75rem", background: "#FFFBEB", display: "flex", gap: "0.4rem" }}>
          <input
            value={editingMsg.text}
            onChange={(e) => setEditingMsg({ ...editingMsg, text: e.target.value })}
            style={{ flex: 1, borderRadius: "0.5rem", border: "1px solid #FCD34D", padding: "0.4rem 0.6rem", fontSize: "0.8rem" }}
          />
          <button type="submit" disabled={resubmitting} style={{ borderRadius: "0.5rem", border: "none", background: "#2563EB", color: "#fff", padding: "0 0.75rem", fontSize: "0.75rem", fontWeight: 700, cursor: "pointer" }}>
            {resubmitting ? "…" : "Resubmit"}
          </button>
          <button type="button" onClick={() => setEditingMsg(null)} style={{ borderRadius: "0.5rem", border: "none", background: "#E2E8F0", padding: "0 0.5rem", fontSize: "0.75rem", cursor: "pointer" }}>
            ×
          </button>
        </form>
      )}

      <form onSubmit={send} style={{ borderTop: "1px solid #E2E8F0", padding: "0.75rem", display: "flex", gap: "0.5rem", background: "#F8FAFC", flexShrink: 0 }}>
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type a message…"
          style={{
            flex: 1, borderRadius: "0.75rem", border: "1px solid #E2E8F0", background: "#fff",
            padding: "0.6rem 0.875rem", fontSize: "0.875rem", color: "#0F172A",
            outline: "none", fontFamily: "inherit",
          }}
        />
        <button
          type="submit"
          disabled={!text.trim()}
          style={{
            height: "2.375rem", width: "2.375rem", borderRadius: "0.75rem", border: "none",
            background: "#2563EB", color: "#fff",
            cursor: text.trim() ? "pointer" : "not-allowed", opacity: text.trim() ? 1 : 0.5,
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
          }}
        >
          <Send style={{ height: "0.9rem", width: "0.9rem" }} />
        </button>
      </form>
    </div>
  );
}
