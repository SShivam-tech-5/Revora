import { useEffect, useState, useRef } from "react";
import { MessageSquare, Inbox, Plus, X, Search, Users } from "lucide-react";
import { dmApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import { PageHeader, Spinner, Banner, Modal, Input } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import DirectChat from "../../components/DirectChat";
import { useSocket } from "../../hooks/useSocket";

function timeAgo(d) {
  const diff = Date.now() - new Date(d).getTime();
  const m = Math.floor(diff / 60000);
  const h = Math.floor(diff / 3600000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (h < 24) return `${h}h ago`;
  return new Date(d).toLocaleDateString();
}

const ROLE_COLORS = {
  client:    { bg: "#EFF6FF", text: "#1D4ED8", label: "Client" },
  developer: { bg: "#F0FDF4", text: "#15803D", label: "Developer" },
  admin:     { bg: "#FFF7ED", text: "#C2410C", label: "Admin" },
};

export default function AdminDMInbox() {
  const { user }    = useAuth();
  const [threads,   setThreads]   = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState("");
  const [active,    setActive]    = useState(null); // { _id, name, role }
  const [newMsgOpen, setNewMsgOpen] = useState(false);
  const socketRef   = useSocket();

  const load = () => {
    setLoading(true);
    dmApi.listThreads()
      .then(({ data }) => setThreads(data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  /* Listen for new DMs — refresh thread list */
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;
    const onDM = () => load();
    socket.on("dm:new", onDM);
    return () => socket.off("dm:new", onDM);
  }, [socketRef]);

  const openThread = (partner) => {
    setActive(partner);
    setNewMsgOpen(false);
    setThreads((ts) => ts.map((t) => t.partner._id === partner._id ? { ...t, unread: 0 } : t));
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Admin"
        title="Messages"
        description="Send direct messages to any client or developer on the platform."
        actions={
          <button
            onClick={() => setNewMsgOpen(true)}
            style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "linear-gradient(135deg,#7C3AED,#2563EB)", color: "#fff", border: "none", borderRadius: "0.75rem", padding: "0.55rem 1.1rem", fontWeight: 700, fontSize: "0.85rem", cursor: "pointer", boxShadow: "0 2px 8px rgba(124,58,237,0.25)" }}
          >
            <Plus style={{ height: "1rem", width: "1rem" }} /> New message
          </button>
        }
      />

      {error && <Banner variant="error" className="mb-5">{error}</Banner>}

      <div className="flex flex-col md:flex-row gap-5" style={{ height: "calc(100vh - 220px)", minHeight: "480px" }}>

        {/* ── Thread list (left panel) */}
        <div style={{ width: "100%", maxWidth: "300px", flexShrink: 0, background: "#fff", borderRadius: "1rem", border: "1px solid #E2E8F0", boxShadow: "0 1px 3px rgba(15,23,42,0.05)", overflow: "hidden", display: "flex", flexDirection: "column" }}>
          <div style={{ padding: "1rem", borderBottom: "1px solid #E2E8F0", background: "#F8FAFC", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <p style={{ fontWeight: 700, fontSize: "0.85rem", color: "#0F172A", margin: 0 }}>Conversations</p>
              <p style={{ fontSize: "0.7rem", color: "#64748B", fontFamily: "monospace", margin: "2px 0 0" }}>
                {threads.length} thread{threads.length !== 1 ? "s" : ""}
              </p>
            </div>
            <button
              onClick={() => setNewMsgOpen(true)}
              title="Start new conversation"
              style={{ height: "2rem", width: "2rem", borderRadius: "0.5rem", background: "#EFF6FF", border: "1px solid #BFDBFE", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
            >
              <Plus style={{ height: "0.875rem", width: "0.875rem", color: "#2563EB" }} />
            </button>
          </div>

          <div style={{ flex: 1, overflowY: "auto" }}>
            {loading ? (
              <div style={{ display: "flex", justifyContent: "center", padding: "2rem" }}>
                <Spinner size="md" />
              </div>
            ) : threads.length === 0 ? (
              <div style={{ padding: "2rem 1rem", textAlign: "center" }}>
                <Inbox style={{ height: "2rem", width: "2rem", color: "#94A3B8", margin: "0 auto 0.5rem" }} />
                <p style={{ fontSize: "0.75rem", color: "#64748B", fontWeight: 600 }}>No messages yet</p>
                <p style={{ fontSize: "0.7rem", color: "#94A3B8" }}>Click "+ New message" to start a conversation</p>
              </div>
            ) : (
              threads.map(({ partner, lastMessage, unread }) => {
                const isActive = active?._id === partner._id;
                const roleStyle = ROLE_COLORS[partner.role] || ROLE_COLORS.client;
                return (
                  <button
                    key={partner._id}
                    onClick={() => openThread(partner)}
                    style={{
                      width: "100%", textAlign: "left", padding: "0.875rem 1rem",
                      borderBottom: "1px solid #F1F5F9",
                      background: isActive ? "#EFF6FF" : "transparent",
                      borderLeft: isActive ? "3px solid #2563EB" : "3px solid transparent",
                      cursor: "pointer", display: "flex", alignItems: "flex-start", gap: "0.75rem",
                      transition: "background 0.15s",
                    }}
                  >
                    {/* Avatar */}
                    <div style={{ height: "2.25rem", width: "2.25rem", borderRadius: "0.625rem", background: partner.role === "developer" ? "#15803D" : "#0F172A", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: "#fff", fontWeight: 800, fontSize: "0.875rem" }}>
                      {partner.name?.[0]?.toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "4px" }}>
                        <p style={{ fontWeight: 700, fontSize: "0.825rem", color: "#0F172A", margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {partner.name}
                        </p>
                        {unread > 0 && (
                          <span style={{ background: "#2563EB", color: "#fff", fontSize: "0.65rem", fontWeight: 800, borderRadius: "999px", padding: "1px 6px", flexShrink: 0 }}>
                            {unread}
                          </span>
                        )}
                      </div>
                      {/* Role badge */}
                      <span style={{ display: "inline-block", fontSize: "0.6rem", fontWeight: 700, background: roleStyle.bg, color: roleStyle.text, borderRadius: "999px", padding: "1px 6px", marginTop: "2px" }}>
                        {roleStyle.label}
                      </span>
                      {lastMessage && (
                        <p style={{ fontSize: "0.75rem", color: "#64748B", margin: "2px 0 0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {lastMessage.deletedAt ? "🗑 Message deleted" : lastMessage.text?.slice(0, 38)}{lastMessage.text?.length > 38 && !lastMessage.deletedAt ? "…" : ""}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* ── Chat panel (right) */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {active ? (
            <DirectChat
              partnerId={active._id}
              partnerName={active.name}
              partnerRole={active.role}
              myId={user._id}
              myRole={user.role}
            />
          ) : (
            <div style={{ height: "100%", background: "#fff", borderRadius: "1rem", border: "1px solid #E5E1FF", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "0.75rem", textAlign: "center", padding: "2rem" }}>
              <div style={{ height: "4rem", width: "4rem", borderRadius: "1.25rem", background: "linear-gradient(135deg,#7C3AED,#2563EB)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 20px rgba(124,58,237,0.3)" }}>
                <MessageSquare style={{ height: "1.75rem", width: "1.75rem", color: "#fff" }} />
              </div>
              <p style={{ fontFamily: "'Space Grotesk',sans-serif", fontWeight: 800, color: "#0F0A2E", fontSize: "1.1rem", margin: 0 }}>
                Select a conversation
              </p>
              <p style={{ fontSize: "0.8rem", color: "#9B96BB", maxWidth: "260px", margin: 0, lineHeight: 1.5 }}>
                Pick a conversation from the left, or click <strong>+ New message</strong> to start a fresh chat with any client or developer.
              </p>
              <button
                onClick={() => setNewMsgOpen(true)}
                style={{ marginTop: "0.5rem", display: "flex", alignItems: "center", gap: "0.5rem", background: "linear-gradient(135deg,#7C3AED,#2563EB)", color: "#fff", border: "none", borderRadius: "0.75rem", padding: "0.6rem 1.25rem", fontWeight: 700, fontSize: "0.85rem", cursor: "pointer" }}
              >
                <Plus style={{ height: "1rem", width: "1rem" }} /> New message
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── New Message Modal */}
      {newMsgOpen && (
        <NewMessageModal
          onClose={() => setNewMsgOpen(false)}
          onSelect={openThread}
        />
      )}
    </div>
  );
}

/* ── New Message — user picker modal ─────────────────────── */
function NewMessageModal({ onClose, onSelect }) {
  const [users,   setUsers]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [search,  setSearch]  = useState("");
  const [error,   setError]   = useState("");
  const [filter,  setFilter]  = useState("all"); // all | client | developer

  useEffect(() => {
    dmApi.listUsers()
      .then(({ data }) => setUsers(data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const filtered = users.filter((u) => {
    const matchRole   = filter === "all" || u.role === filter;
    const matchSearch = !search.trim() ||
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.publicUserId.toLowerCase().includes(search.toLowerCase());
    return matchRole && matchSearch;
  });

  return (
    <Modal open onClose={onClose} title="New message">
      {error && <Banner variant="error" className="mb-3">{error}</Banner>}

      {/* Role filter tabs */}
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.875rem" }}>
        {[["all", "All"], ["client", "Clients"], ["developer", "Developers"]].map(([v, l]) => (
          <button
            key={v}
            onClick={() => setFilter(v)}
            style={{
              flex: 1, padding: "0.35rem 0", fontSize: "0.78rem", fontWeight: 700, borderRadius: "0.5rem", border: "1px solid",
              borderColor: filter === v ? "#2563EB" : "#E2E8F0",
              background:  filter === v ? "#EFF6FF" : "#F8FAFC",
              color:       filter === v ? "#1D4ED8" : "#64748B",
              cursor: "pointer",
            }}
          >{l}</button>
        ))}
      </div>

      {/* Search */}
      <div style={{ position: "relative", marginBottom: "0.75rem" }}>
        <Search style={{ position: "absolute", left: "0.875rem", top: "50%", transform: "translateY(-50%)", height: "0.875rem", width: "0.875rem", color: "#94A3B8", pointerEvents: "none" }} />
        <input
          autoFocus
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or ID…"
          style={{ width: "100%", padding: "0.55rem 0.875rem 0.55rem 2.25rem", borderRadius: "0.625rem", border: "1px solid #E2E8F0", fontSize: "0.85rem", outline: "none", boxSizing: "border-box" }}
        />
      </div>

      {/* User list */}
      <div style={{ maxHeight: "320px", overflowY: "auto", border: "1px solid #E2E8F0", borderRadius: "0.75rem", background: "#FAFAFA" }}>
        {loading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: "2rem" }}><Spinner size="md" /></div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: "2rem", textAlign: "center" }}>
            <Users style={{ height: "1.5rem", width: "1.5rem", color: "#94A3B8", margin: "0 auto 0.5rem" }} />
            <p style={{ fontSize: "0.8rem", color: "#64748B" }}>No users found</p>
          </div>
        ) : (
          filtered.map((u) => {
            const roleStyle = ROLE_COLORS[u.role] || ROLE_COLORS.client;
            return (
              <button
                key={u._id}
                onClick={() => onSelect(u)}
                style={{
                  width: "100%", textAlign: "left", padding: "0.75rem 1rem",
                  borderBottom: "1px solid #F1F5F9", background: "transparent",
                  cursor: "pointer", display: "flex", alignItems: "center", gap: "0.75rem",
                  transition: "background 0.12s",
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = "#F0F9FF"}
                onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
              >
                {/* Avatar */}
                <div style={{ height: "2.25rem", width: "2.25rem", borderRadius: "0.625rem", background: u.role === "developer" ? "#15803D" : "#0F172A", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: "#fff", fontWeight: 800, fontSize: "0.875rem" }}>
                  {u.name?.[0]?.toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontWeight: 700, fontSize: "0.85rem", color: "#0F172A", margin: 0 }}>{u.name}</p>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "2px" }}>
                    <span style={{ fontSize: "0.65rem", fontWeight: 700, background: roleStyle.bg, color: roleStyle.text, borderRadius: "999px", padding: "1px 6px" }}>
                      {roleStyle.label}
                    </span>
                    <span style={{ fontSize: "0.7rem", color: "#94A3B8", fontFamily: "monospace" }}>{u.publicUserId}</span>
                  </div>
                </div>
                <MessageSquare style={{ height: "1rem", width: "1rem", color: "#94A3B8", flexShrink: 0 }} />
              </button>
            );
          })
        )}
      </div>
    </Modal>
  );
}
