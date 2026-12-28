import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // While the app is verifying the stored token on first load — show a spinner
  // This prevents a flash-redirect to /login before the token check completes
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="font-mono text-xs text-slate-400 animate-pulse">Loading workspace…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    // Save the attempted path so after login we return here
    sessionStorage.setItem("revora_redirect_after_login", location.pathname + location.search);
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={`/${user.role}`} replace />;
  }

  return children;
}
