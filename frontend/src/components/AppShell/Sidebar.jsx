import { NavLink } from "react-router-dom";
import { LogOut, ChevronRight } from "lucide-react";
import RevoraLogo from "../RevoraLogo";

export default function Sidebar({ items, user, dmUnread = 0, aiAlerts = 0, onLogout, onNavigate }) {
  const initial = user?.name?.[0]?.toUpperCase() || "R";

  return (
    <div className="flex flex-col h-full bg-slate-900 border-r border-slate-800 text-slate-300 select-none">
      {/* Brand Header */}
      <div className="h-16 flex items-center px-5 border-b border-slate-800">
        <RevoraLogo size="sm" dark={true} />
      </div>

      {/* Role Pill */}
      <div className="px-4 pt-4 pb-2">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-800">
          <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-300">
            {user?.role || "user"}
          </span>
        </div>
      </div>

      {/* Navigation Section */}
      <div className="px-5 pt-3 pb-1">
        <p className="text-[10px] font-mono font-semibold uppercase tracking-widest text-slate-500">
          Menu
        </p>
      </div>

      {/* Nav Items */}
      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {items.map(({ to, label, icon: Icon, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? "bg-blue-600 text-white font-semibold shadow-sm"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`h-4 w-4 shrink-0 transition-transform ${
                    isActive ? "text-white" : "text-slate-400 group-hover:text-slate-200"
                  }`}
                />
                <span className="flex-1">{label}</span>
                {badge === "dm" && dmUnread > 0 && (
                  <span className="h-5 min-w-[20px] px-1.5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {dmUnread > 99 ? "99+" : dmUnread}
                  </span>
                )}
                {badge === "ai" && aiAlerts > 0 && (
                  <span className="h-5 min-w-[20px] px-1.5 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center animate-pulse">
                    {aiAlerts > 99 ? "99+" : aiAlerts}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User Footer Card */}
      <div className="p-3 border-t border-slate-800 mt-auto bg-slate-900/60">
        <NavLink
          to="/profile"
          onClick={onNavigate}
          className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-800 transition-colors group"
        >
          <div className="h-8 w-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-white font-bold text-xs shrink-0 group-hover:border-blue-500 transition-colors">
            {initial}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
            <p className="text-[10px] font-mono text-slate-400 truncate">{user?.publicUserId}</p>
          </div>
          <ChevronRight className="h-3.5 w-3.5 text-slate-500 group-hover:text-slate-300 transition-colors shrink-0" />
        </NavLink>
        <button
          onClick={onLogout}
          className="w-full mt-1.5 flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );
}
