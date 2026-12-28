import ProtectedRoute from "../ProtectedRoute";
import AppShell from "../AppShell";

export default function Shell({ roles, children }) {
  return (
    <ProtectedRoute roles={roles}>
      <AppShell>{children}</AppShell>
    </ProtectedRoute>
  );
}
