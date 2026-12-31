import { useCallback, useEffect, useMemo, useState } from "react";
import { Inbox, MessageSquare, Search, Shield } from "lucide-react";
import { dmApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import { Banner, PageHeader, Spinner } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../hooks/useSocket";
import DirectChat from "../../components/DirectChat";

function timeAgo(d) {
  if (!d) return "";
  const diff = Date.now() - new Date(d).getTime();
  const m = Math.floor(diff / 60000);
  const h = Math.floor(diff / 3600000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (h < 24) return `${h}h ago`;
  return new Date(d).toLocaleDateString();
}

export default function DeveloperMessages() {
  const { user } = useAuth();
  const myId = user?._id || user?.id;
  const socketRef = useSocket();

  const [admins, setAdmins] = useState([]);
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeId, setActiveId] = useState(null);
  const [search, setSearch] = useState("");

  const loadInbox = useCallback(async ({ showLoader = false } = {}) => {
    if (showLoader) setLoading(true);
    try {
      const [adminsRes, threadsRes] = await Promise.all([
        dmApi.listAdmins(),
        dmApi.listThreads(),
      ]);
      const adminList = adminsRes.data?.data || [];
      const threadList = threadsRes.data?.data || [];
      setAdmins(adminList);
      setThreads(threadList);
      setError("");

      setActiveId((prev) => {
        if (prev) return prev;
        if (threadList[0]?.partner?._id) return threadList[0].partner._id;
        return adminList[0]?._id || null;
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInbox({ showLoader: true });
  }, [loadInbox]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;

    const refresh = () => loadInbox();
    socket.on("dm:new", refresh);
    socket.on("dm:deleted", refresh);
    socket.on("dm:unblocked", refresh);
    return () => {
      socket.off("dm:new", refresh);
      socket.off("dm:deleted", refresh);
      socket.off("dm:unblocked", refresh);
    };
  }, [socketRef, loadInbox]);

  const contacts = useMemo(() => {
    const threadMap = new Map();
    for (const t of threads) {
      if (t.partner?._id) threadMap.set(String(t.partner._id), t);
    }

    const merged = new Map();
    for (const t of threads) {
      if (!t.partner?._id) continue;
      merged.set(String(t.partner._id), {
        partner: t.partner,
        lastMessage: t.lastMessage || null,
        unread: t.unread || 0,
      });
    }
    for (const a of admins) {
      const key = String(a._id);
      if (!merged.has(key)) {
        merged.set(key, { partner: a, lastMessage: null, unread: 0 });
      }
    }

    const query = search.trim().toLowerCase();
    return [...merged.values()]
      .filter(({ partner }) => {
        if (!query) return true;
        return (
          partner.name?.toLowerCase().includes(query) ||
          partner.publicUserId?.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        const aTime = a.lastMessage?.createdAt ? new Date(a.lastMessage.createdAt).getTime() : 0;
        const bTime = b.lastMessage?.createdAt ? new Date(b.lastMessage.createdAt).getTime() : 0;
        if (bTime !== aTime) return bTime - aTime;
        return (a.partner.name || "").localeCompare(b.partner.name || "");
      });
  }, [admins, threads, search]);

  const activePartner = useMemo(
    () => contacts.find((c) => String(c.partner._id) === String(activeId))?.partner
      || admins.find((a) => String(a._id) === String(activeId))
      || threads.find((t) => String(t.partner?._id) === String(activeId))?.partner
      || null,
    [contacts, admins, threads, activeId]
  );

  const totalUnread = threads.reduce((sum, t) => sum + (t.unread || 0), 0);

  const openThread = (partner) => {
    setActiveId(partner._id);
    setThreads((prev) =>
      prev.map((t) =>
        String(t.partner?._id) === String(partner._id) ? { ...t, unread: 0 } : t
      )
    );
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Developer"
        title="Admin Messages"
        description="Read direct messages from administrators and reply in real time."
        actions={
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-mono font-semibold">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            {totalUnread > 0 ? `${totalUnread} unread` : "AI-protected channel"}
          </div>
        }
      />

      {error && <Banner variant="error" className="mb-5">{error}</Banner>}

      <div
        className="flex flex-col md:flex-row gap-5"
        style={{ height: "calc(100vh - 230px)", minHeight: "480px" }}
      >
        {/* Left panel: Admins / Conversations */}
        <div className="w-full md:w-80 shrink-0 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col max-h-72 md:max-h-none">
          <div className="p-4 border-b border-slate-100 bg-slate-50 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-slate-900">Administrators</p>
                <p className="text-[11px] font-mono text-slate-500">
                  {contacts.length} contact{contacts.length !== 1 ? "s" : ""}
                </p>
              </div>
              {totalUnread > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[11px] font-bold">
                  {totalUnread} new
                </span>
              )}
            </div>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search admin or ID…"
                className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="flex justify-center py-10">
                <Spinner size="md" />
              </div>
            ) : contacts.length === 0 ? (
              <div className="p-6 text-center">
                <Inbox className="h-7 w-7 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-600">No administrators available</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Messages from admins will appear here automatically.
                </p>
              </div>
            ) : (
              contacts.map(({ partner, lastMessage, unread }) => {
                const isActive = String(activeId) === String(partner._id);
                const preview = lastMessage
                  ? lastMessage.deletedAt
                    ? "Message deleted"
                    : lastMessage.text
                      ? `${lastMessage.text.slice(0, 40)}${lastMessage.text.length > 40 ? "…" : ""}`
                      : "Attachment"
                  : "No messages yet — say hello";

                return (
                  <button
                    key={partner._id}
                    type="button"
                    onClick={() => openThread(partner)}
                    className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition-colors border-l-[3px] ${
                      isActive
                        ? "bg-blue-50/80 border-l-blue-600"
                        : "bg-white hover:bg-slate-50 border-l-transparent"
                    }`}
                  >
                    <div className="h-9 w-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 font-bold text-xs">
                      {partner.name?.[0]?.toUpperCase() || <Shield className="h-4 w-4" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900 truncate">{partner.name}</p>
                        {lastMessage?.createdAt && (
                          <span className="text-[10px] font-mono text-slate-400 shrink-0">
                            {timeAgo(lastMessage.createdAt)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-orange-50 text-orange-700">
                          <Shield className="h-2.5 w-2.5" />
                          Admin
                        </span>
                        {partner.publicUserId && (
                          <span className="text-[10px] font-mono text-slate-400 truncate">
                            {partner.publicUserId}
                          </span>
                        )}
                        {unread > 0 && !isActive && (
                          <span className="ml-auto bg-blue-600 text-white text-[10px] font-bold rounded-full px-1.5 py-0.5 leading-none shrink-0">
                            {unread}
                          </span>
                        )}
                      </div>
                      <p className={`text-[11px] mt-1 truncate ${unread > 0 && !isActive ? "text-slate-900 font-semibold" : "text-slate-500"}`}>
                        {preview}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right panel: Live DirectChat */}
        <div className="flex-1 min-w-0 min-h-[360px]">
          {activePartner && myId ? (
            <DirectChat
              partnerId={activePartner._id}
              partnerName={activePartner.name}
              partnerRole="admin"
              myId={myId}
              myRole={user.role}
              height="100%"
            />
          ) : (
            <div className="h-full bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center justify-center text-center p-8">
              <div className="h-14 w-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 mb-3">
                <MessageSquare className="h-6 w-6" />
              </div>
              <p className="text-sm font-bold text-slate-900">Select an administrator</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs leading-relaxed">
                Pick an admin from the left panel to view messages sent to you and reply directly.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
