import { NavLink, useNavigate } from "react-router-dom";
import { useEffect, useState, useRef } from "react";
import { Bell, Menu, Search } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { notificationApi, dmApi, aiAgentApi } from "../../api/endpoints";
import { useSocket } from "../../hooks/useSocket";
import RevoraLogo from "../RevoraLogo";
import { NAV } from "./navConfig";
import SearchOverlay from "./SearchOverlay";
import NotifPopover from "./NotifPopover";
import Sidebar from "./Sidebar";

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  const { warn } = useToast();
  const navigate = useNavigate();
  const socketRef = useSocket();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [dmUnread, setDmUnread] = useState(0);
  const [aiAlerts, setAiAlerts] = useState(0);
  const notifRef = useRef(null);

  /* Cmd+K shortcut */
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  /* Outside click listener for notification popover */
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /* Poll notifications */
  useEffect(() => {
    let live = true;
    const poll = async () => {
      try {
        const { data } = await notificationApi.list();
        if (live) setNotifications(data.data || []);
      } catch {}
    };
    poll();
    const id = setInterval(poll, 30000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, []);

  /* Poll DM unread (admin & developer) */
  useEffect(() => {
    if (user?.role !== "admin" && user?.role !== "developer") return;
    let live = true;
    const poll = async () => {
      try {
        const { data } = await dmApi.listThreads();
        if (live) {
          const total = (data.data || []).reduce((acc, t) => acc + (t.unread || 0), 0);
          setDmUnread(total);
        }
      } catch {}
    };
    poll();
    const id = setInterval(poll, 20000);
    const onRead = () => poll();
    window.addEventListener("revora:dm-read", onRead);
    const socket = socketRef?.current;
    if (socket) socket.on("dm:new", onRead);
    return () => {
      live = false;
      clearInterval(id);
      window.removeEventListener("revora:dm-read", onRead);
      if (socket) socket.off("dm:new", onRead);
    };
  }, [user?.role, socketRef]);

  /* Poll pending AI alerts badge (admin only) */
  useEffect(() => {
    if (user?.role !== "admin") return;
    let live = true;
    const poll = async () => {
      try {
        const { data } = await aiAgentApi.dashboard();
        if (live) setAiAlerts(data.data?.stats?.pendingAlerts || 0);
      } catch {}
    };
    poll();
    const id = setInterval(poll, 30000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [user?.role]);

  /* Real-time persistent notification delivery via Socket.io (all users) */
  useEffect(() => {
    const socket = socketRef?.current;
    if (!socket) return;

    const handleNewNotification = (notif) => {
      if (!notif?._id) return;
      setNotifications((prev) => {
        if (prev.some((n) => n._id === notif._id)) return prev;
        return [notif, ...prev];
      });
      if (notif.type === "MESSAGE_REJECTED") {
        warn(`🚫 ${notif.title || "Message Rejected by Revora Security"}${notif.reason ? ` — ${notif.reason}` : ""}`, {
          duration: 10000
        });
      }
    };

    socket.on("notification:new", handleNewNotification);
    return () => socket.off("notification:new", handleNewNotification);
  }, [socketRef, warn]);

  /* Real-time AI alert toast & badge sync via Socket.io (admin only) */
  useEffect(() => {
    if (user?.role !== "admin") return;
    const socket = socketRef?.current;
    if (!socket) return;

    const handleAiAlert = (payload) => {
      const { riskLevel, severity, alert: alertData } = payload;
      setAiAlerts(prev => prev + 1);
      const lvl = riskLevel || severity?.toUpperCase() || "HIGH";
      const emoji = lvl === "CRITICAL" ? "🚨" : lvl === "HIGH" ? "🔴" : "🟡";
      warn(`${emoji} ${alertData?.alertTitle || "New AI security alert detected"}`, {
        duration: 8000
      });
    };

    const handleOverdue = (payload) => {
      warn(`⏰ OVERDUE 24h security review (${payload?.riskLevel || "ALERT"}) — remains blocked`, {
        duration: 9000
      });
    };

    const handleReviewed = () => {
      setAiAlerts(prev => Math.max(0, prev - 1));
    };

    socket.on("ai:alert", handleAiAlert);
    socket.on("ai:alert_overdue", handleOverdue);
    socket.on("ai:alert_reviewed", handleReviewed);
    return () => {
      socket.off("ai:alert", handleAiAlert);
      socket.off("ai:alert_overdue", handleOverdue);
      socket.off("ai:alert_reviewed", handleReviewed);
    };
  }, [user?.role, socketRef, warn]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const items = NAV[user?.role] || [];

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const markOne = async (id) => {
    try {
      await notificationApi.markRead(id);
      setNotifications((p) => p.map((n) => (n._id === id ? { ...n, read: true } : n)));
    } catch {}
  };

  const markAll = async () => {
    try {
      await notificationApi.markAllRead();
      setNotifications((p) => p.map((n) => ({ ...n, read: true })));
    } catch {}
  };

  const sidebarProps = {
    items,
    user,
    dmUnread,
    aiAlerts,
    onLogout: handleLogout,
  };

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans text-slate-800">
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-60 flex-col fixed inset-y-0 left-0 z-30">
        <Sidebar {...sidebarProps} />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-slate-900/60 backdrop-blur-sm animate-fade-in"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="absolute inset-y-0 left-0 w-64 animate-slide-in-left shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Sidebar {...sidebarProps} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 md:ml-60 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Mobile Menu & Brand */}
          <div className="flex items-center gap-3 md:hidden">
            <button
              onClick={() => setMobileOpen(true)}
              className="h-9 w-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Toggle menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <RevoraLogo size="sm" showBadge={false} />
          </div>

          {/* Desktop Search Bar */}
          <button
            onClick={() => setSearchOpen(true)}
            className="hidden md:flex items-center gap-2.5 px-3.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/80 hover:bg-slate-100/80 hover:border-slate-300 text-slate-400 hover:text-slate-600 transition-all text-sm w-72"
          >
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="flex-1 text-left">Search workspace…</span>
            <kbd className="text-[10px] font-mono bg-white border border-slate-200 rounded px-1.5 py-0.5 text-slate-500">
              ⌘K
            </kbd>
          </button>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2.5">
            {/* Mobile Search Button */}
            <button
              onClick={() => setSearchOpen(true)}
              className="md:hidden h-9 w-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Search"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Notification Bell */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="relative h-9 w-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-blue-600 ring-2 ring-white" />
                )}
              </button>
              {notifOpen && (
                <NotifPopover
                  notifications={notifications}
                  onMarkAll={markAll}
                  onMarkOne={markOne}
                  onClose={() => setNotifOpen(false)}
                />
              )}
            </div>

            {/* Profile Avatar */}
            <NavLink
              to="/profile"
              className="h-9 w-9 rounded-lg bg-blue-600 text-white font-semibold text-xs flex items-center justify-center hover:bg-blue-700 transition-colors shadow-sm"
              title="My Profile"
            >
              {user?.name?.[0]?.toUpperCase() || "R"}
            </NavLink>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  );
}
