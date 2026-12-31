import {
  LayoutDashboard, FolderKanban, Users, UserPlus, RotateCcw,
  MessageSquare, ShieldAlert,
} from "lucide-react";

export const NAV = {
  admin: [
    { to: "/admin",               label: "Overview",         icon: LayoutDashboard, end: true },
    { to: "/admin/projects",      label: "Projects",         icon: FolderKanban },
    { to: "/admin/users",         label: "Users",            icon: Users },
    { to: "/admin/invite",        label: "Invite developer", icon: UserPlus },
    { to: "/admin/reactivations", label: "Reactivations",    icon: RotateCcw },
    { to: "/admin/messages",      label: "Client Messages",  icon: MessageSquare, badge: "dm" },
    { to: "/admin/ai-monitor",    label: "AI Monitor",       icon: ShieldAlert,   badge: "ai" },
  ],
  developer: [
    { to: "/developer",          label: "Overview",    icon: LayoutDashboard, end: true },
    { to: "/developer/projects", label: "My projects", icon: FolderKanban },
    { to: "/developer/messages", label: "Messages",    icon: MessageSquare, badge: "dm" },
  ],
  client: [
    { to: "/client",          label: "Overview",    icon: LayoutDashboard, end: true },
    { to: "/client/projects", label: "My projects", icon: FolderKanban },
  ],
};
