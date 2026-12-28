import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { adminApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";
import { PageHeader, Card, Button, EmptyState, Spinner, Banner } from "../../components/ui";

export default function AdminReactivations() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = () => {
    setLoading(true);
    adminApi
      .listReactivationRequests()
      .then(({ data }) => setRequests(data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const act = async (id, action) => {
    setBusyId(id);
    try {
      if (action === "approve") await adminApi.approveReactivation(id);
      else await adminApi.rejectReactivation(id);
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Reactivation requests"
        description="Clients who went inactive can ask to be reactivated. Review each request below."
      />

      {error && <Banner variant="error" className="mb-5">{error}</Banner>}

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : requests.length === 0 ? (
        <Card>
          <EmptyState icon={RotateCcw} title="No pending requests" description="You're all caught up — no clients are waiting on a decision." />
        </Card>
      ) : (
        <div className="space-y-4">
          {requests.map((r) => (
            <Card key={r._id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-slate-900">{r.user?.name || "Unknown user"}</p>
                <p className="text-xs text-slate-500">{r.user?.email}</p>
                <p className="text-xs font-mono text-slate-500 mt-1">{r.publicUserId}</p>
                {r.reason && <p className="text-sm text-slate-800 mt-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">"{r.reason}"</p>}
                <p className="text-[11px] text-slate-400 mt-2">Requested {new Date(r.createdAt).toLocaleDateString()}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button size="sm" variant="outline" disabled={busyId === r._id} onClick={() => act(r._id, "reject")}>
                  Reject
                </Button>
                <Button size="sm" variant="primary" disabled={busyId === r._id} onClick={() => act(r._id, "approve")}>
                  Approve
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
