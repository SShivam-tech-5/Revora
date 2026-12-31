import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import NotFound from "./components/NotFound";
import Shell from "./components/Shell";

import Landing from "./pages/landing";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import AcceptInvite from "./pages/auth/AcceptInvite";
import ResetPassword from "./pages/auth/ResetPassword";

import AdminOverview from "./pages/admin/AdminOverview";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminInvite from "./pages/admin/AdminInvite";
import AdminReactivations from "./pages/admin/AdminReactivations";
import AdminProjects from "./pages/admin/AdminProjects";
import AdminDMInbox from "./pages/admin/AdminDMInbox";
import AdminAIMonitor from "./pages/admin/AdminAIMonitor";

import DeveloperOverview from "./pages/developer/DeveloperOverview";
import DeveloperMessages from "./pages/developer/DeveloperMessages";
import ClientOverview from "./pages/client/ClientOverview";

import ProjectList from "./pages/shared/ProjectList";
import ProjectDetail from "./pages/shared/ProjectDetail";
import Notifications from "./pages/shared/Notifications";
import Profile from "./pages/shared/Profile";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/accept-invite" element={<AcceptInvite />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* Admin */}
            <Route path="/admin" element={<Shell roles={["admin"]}><AdminOverview /></Shell>} />
            <Route path="/admin/projects" element={<Shell roles={["admin"]}><AdminProjects /></Shell>} />
            <Route path="/admin/users" element={<Shell roles={["admin"]}><AdminUsers /></Shell>} />
            <Route path="/admin/invite" element={<Shell roles={["admin"]}><AdminInvite /></Shell>} />
            <Route path="/admin/reactivations" element={<Shell roles={["admin"]}><AdminReactivations /></Shell>} />
            <Route path="/admin/messages" element={<Shell roles={["admin"]}><AdminDMInbox /></Shell>} />
            <Route path="/admin/ai-monitor" element={<Shell roles={["admin"]}><AdminAIMonitor /></Shell>} />


            {/* Developer */}
            <Route path="/developer" element={<Shell roles={["developer"]}><DeveloperOverview /></Shell>} />
            <Route path="/developer/projects" element={<Shell roles={["developer"]}><ProjectList /></Shell>} />
            <Route path="/developer/messages" element={<Shell roles={["developer"]}><DeveloperMessages /></Shell>} />

            {/* Client */}
            <Route path="/client" element={<Shell roles={["client"]}><ClientOverview /></Shell>} />
            <Route path="/client/projects" element={<Shell roles={["client"]}><ProjectList /></Shell>} />

            {/* Shared */}
            <Route path="/projects/:id" element={<Shell roles={["admin","developer","client"]}><ProjectDetail /></Shell>} />
            <Route path="/notifications" element={<Shell roles={["admin","developer","client"]}><Notifications /></Shell>} />
            <Route path="/profile" element={<Shell roles={["admin","developer","client"]}><Profile /></Shell>} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
