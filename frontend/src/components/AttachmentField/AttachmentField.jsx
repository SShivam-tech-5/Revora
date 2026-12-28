import { useRef, useState } from "react";
import { Paperclip, X, FileText, Loader2, Volume2 } from "lucide-react";
import { uploadApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/client";

const ACCEPT =
  "image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf,audio/mpeg,audio/mp3,audio/wav,audio/webm,audio/ogg,audio/mp4";
const MAX_SIZE = 50 * 1024 * 1024;

function isImage(att) {
  return att?.mimeType?.startsWith("image/") || att?.resourceType === "image" || /\.(jpe?g|png|webp|gif)$/i.test(att?.url || "");
}

function isAudio(att) {
  return att?.mimeType?.startsWith("audio/") || /\.(mp3|wav|ogg|m4a)$/i.test(att?.url || att?.originalName || "");
}

function isVideo(att) {
  if (isAudio(att)) return false;
  return att?.mimeType?.startsWith("video/") || att?.resourceType === "video" || /\.(mp4|webm)$/i.test(att?.url || "");
}

export function AttachmentField({ value, onChange, disabled }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const pick = () => inputRef.current?.click();

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > MAX_SIZE) {
      setError("File is too large (max 50MB)");
      return;
    }

    setError("");
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await uploadApi.upload(formData);
      onChange(data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <input ref={inputRef} type="file" accept={ACCEPT} className="hidden" onChange={handleFile} />
      {!value && (
        <button
          type="button"
          onClick={pick}
          disabled={disabled || uploading}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-blue-600 transition-colors disabled:opacity-50"
        >
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" /> : <Paperclip className="h-3.5 w-3.5" />}
          {uploading ? "Uploading…" : "Attach file"}
        </button>
      )}
      {value && <AttachmentChip attachment={value} onRemove={() => onChange(null)} />}
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}

export function AttachmentChip({ attachment, onRemove }) {
  if (!attachment) return null;
  return (
    <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white pl-2 pr-1 py-1 mt-1 shadow-sm">
      {isImage(attachment) ? (
        <img src={attachment.url} alt={attachment.originalName} className="h-8 w-8 rounded object-cover" />
      ) : isAudio(attachment) ? (
        <Volume2 className="h-4 w-4 text-blue-600 shrink-0" />
      ) : (
        <FileText className="h-4 w-4 text-slate-500 shrink-0" />
      )}
      <span className="text-xs text-slate-900 max-w-[140px] truncate">{attachment.originalName}</span>
      {onRemove && (
        <button type="button" onClick={onRemove} className="text-slate-400 hover:text-red-500 p-0.5">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function AttachmentPreview({ attachment, className = "" }) {
  if (!attachment?.url) return null;

  if (isImage(attachment)) {
    return (
      <a href={attachment.url} target="_blank" rel="noreferrer" className={`block ${className}`}>
        <img src={attachment.url} alt={attachment.originalName} className="max-h-56 rounded-lg border border-slate-200 object-cover" />
      </a>
    );
  }

  if (isAudio(attachment)) {
    return (
      <audio src={attachment.url} controls className={`max-w-full ${className}`} />
    );
  }

  if (isVideo(attachment)) {
    return (
      <video src={attachment.url} controls className={`max-h-56 rounded-lg border border-slate-200 ${className}`} />
    );
  }

  return (
    <a
      href={attachment.url}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 hover:bg-slate-50 transition-colors ${className}`}
    >
      <FileText className="h-4 w-4 text-slate-500 shrink-0" />
      <span className="truncate max-w-[180px]">{attachment.originalName || "Attachment"}</span>
    </a>
  );
}
