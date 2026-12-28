import { useEffect, useState } from "react";
import { UserPlus, Users as UsersIcon } from "lucide-react";
import { adminApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import { PageHeader, Card, Button, Select, EmptyState, Spinner, Banner, Modal, Input } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const load = () => {
    setLoading(true);
    const params = {};
    if (roleFilter) params.role = roleFilter;
    if (statusFilter) params.isActive = statusFilter;
    adminApi
      .listUsers(params)
      .then(({ data }) => setUsers(data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(load, [roleFilter, statusFilter]);

  const toggleStatus = async (u) => {
    try {
      await adminApi.setUserStatus(u._id, !u.isActive);
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Users"
        description="Everyone with access to Revora — clients, developers, and admins."
        actions={
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            <UserPlus className="h-4 w-4" /> New admin
          </Button>
        }
      />

      {error && <Banner variant="error" className="mb-5">{error}</Banner>}

      <div className="flex flex-wrap gap-3 mb-5">
        <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="w-auto">
          <option value="">All roles</option>
          <option value="admin">Admin</option>
          <option value="developer">Developer</option>
          <option value="client">Client</option>
        </Select>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto">
          <option value="">All statuses</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </Select>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : users.length === 0 ? (
          <EmptyState icon={UsersIcon} title="No users match those filters" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-mono uppercase tracking-wider text-slate-500 bg-slate-50">
                  <th className="px-5 py-3 font-semibold">Name</th>
                  <th className="px-5 py-3 font-semibold">ID</th>
                  <th className="px-5 py-3 font-semibold">Role</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-500">{u.publicUserId}</td>
                    <td className="px-5 py-3.5 capitalize text-slate-700 font-medium">{u.role}</td>
                    <td className="px-5 py-3.5">
                      <span className={`text-xs font-mono px-2.5 py-0.5 rounded-full font-medium ${u.isActive ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-600 border border-red-200"}`}>
                        {u.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        size="sm"
                        variant={u.isActive ? "outline" : "primary"}
                        disabled={u._id === me._id}
                        onClick={() => toggleStatus(u)}
                      >
                        {u.isActive ? "Deactivate" : "Activate"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <NewAdminModal open={modalOpen} onClose={() => setModalOpen(false)} onCreated={load} />
    </div>
  );
}

function NewAdminModal({ open, onClose, onCreated }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await adminApi.createAdmin(form);
      setForm({ name: "", email: "", password: "" });
      onCreated();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Create a new admin">
      {error && <Banner variant="error" className="mb-4">{error}</Banner>}
      <form onSubmit={submit} className="space-y-4">
        <Input label="Full name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Input label="Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input label="Password" type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <Button type="submit" variant="accent" className="w-full" disabled={loading}>
          {loading ? "Creating…" : "Create admin"}
        </Button>
      </form>
    </Modal>
  );
}
