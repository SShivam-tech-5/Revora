export default function Divider({ label, className = "" }) {
  if (!label) return <hr className={`border-slate-200 ${className}`} />;
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="flex-1 border-t border-slate-200" />
      <span className="text-xs font-medium text-muted">{label}</span>
      <div className="flex-1 border-t border-slate-200" />
    </div>
  );
}
