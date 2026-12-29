import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from "lucide-react";

export default function Banner({ children, variant = "info", onClose, className = "" }) {
  const variants = {
    info:    { cls: "bg-info-light text-info-dark border-info/30",    Icon: Info },
    success: { cls: "bg-success-light text-success-dark border-success/30", Icon: CheckCircle2 },
    warning: { cls: "bg-warning-light text-warning-dark border-warning/30", Icon: AlertTriangle },
    error:   { cls: "bg-danger-light text-danger-dark border-danger/30",   Icon: AlertCircle },
  };
  const { cls, Icon } = variants[variant] || variants.info;
  return (
    <div className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm font-medium ${cls} ${className}`}>
      <Icon className="h-4 w-4 mt-0.5 shrink-0" />
      <span className="flex-1 min-w-0">{children}</span>
      {onClose && <button onClick={onClose} className="opacity-60 hover:opacity-100 ml-2"><X className="h-4 w-4" /></button>}
    </div>
  );
}
