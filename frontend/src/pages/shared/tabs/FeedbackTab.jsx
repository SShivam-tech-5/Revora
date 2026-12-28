import { useEffect, useState } from "react";
import { MessageCircle, Send } from "lucide-react";
import { feedbackApi } from "../../../api/endpoints";
import { getErrorMessage } from "../../../api/client";
import { Card, Button, Textarea, EmptyState, Spinner, Banner } from "../../../components/ui";
import { AttachmentField, AttachmentPreview } from "../../../components/AttachmentField";

const DECISION_COLORS = {
  pending: "bg-slate-100 text-slate-600",
  approved: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  rejected: "bg-red-50 text-red-600 border border-red-200",
};

export default function FeedbackTab({ project, user }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [attachment, setAttachment] = useState(null);
  const [posting, setPosting] = useState(false);

  const load = () => {
    setLoading(true);
    feedbackApi
      .listForProject(project._id)
      .then(({ data }) => setItems(data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(load, [project._id]);

  const submit = async (e) => {
    e.preventDefault();
    if (!message.trim() && !attachment) return;
    setPosting(true);
    try {
      await feedbackApi.create({
        project: project._id,
        message,
        attachments: attachment ? [attachment] : [],
      });
      setMessage("");
      setAttachment(null);
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPosting(false);
    }
  };

  const resolve = async (id) => {
    try {
      await feedbackApi.resolve(id);
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const decide = async (id, decision) => {
    try {
      await feedbackApi.decide(id, decision);
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div>
      {error && <Banner variant="error" className="mb-5">{error}</Banner>}

      <Card className="p-4 mb-6">
        <form onSubmit={submit} className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <Textarea
              rows={2}
              placeholder="Leave feedback on this project…"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="flex-1"
            />
            <Button type="submit" variant="primary" disabled={posting} className="sm:self-end">
              <Send className="h-3.5 w-3.5" /> Post
            </Button>
          </div>
          <AttachmentField value={attachment} onChange={setAttachment} />
        </form>
      </Card>

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : items.length === 0 ? (
        <Card><EmptyState icon={MessageCircle} title="No feedback yet" description="Feedback left here can be approved or rejected by the client." /></Card>
      ) : (
        <div className="space-y-3">
          {items.map((f) => (
            <Card key={f._id} className="p-4">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{f.author?.name}</p>
                  <p className="text-[11px] text-slate-500">{new Date(f.createdAt).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-[11px] font-mono px-2 py-0.5 rounded-full ${f.status === "resolved" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-blue-50 text-blue-700 border border-blue-200"}`}>
                    {f.status}
                  </span>
                  <span className={`text-[11px] font-mono px-2 py-0.5 rounded-full ${DECISION_COLORS[f.decision]}`}>
                    {f.decision}
                  </span>
                </div>
              </div>
              {f.message && <p className="text-sm text-slate-800 mb-3">{f.message}</p>}
              {f.attachments?.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {f.attachments.map((a, i) => <AttachmentPreview key={a.publicId || i} attachment={a} />)}
                </div>
              )}
              <div className="flex gap-2">
                {(user.role === "admin" || user.role === "developer") && f.status === "open" && (
                  <Button size="sm" variant="outline" onClick={() => resolve(f._id)}>Mark resolved</Button>
                )}
                {user.role === "client" && f.decision === "pending" && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => decide(f._id, "rejected")}>Reject</Button>
                    <Button size="sm" variant="primary" onClick={() => decide(f._id, "approved")}>Approve</Button>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
