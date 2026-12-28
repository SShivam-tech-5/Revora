import { forwardRef } from "react";

const Textarea = forwardRef(function Textarea(
  { label, error, className = "", rows = 4, ...props },
  ref
) {
  return (
    <div className="w-full">
      {label && <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>}
      <textarea
        ref={ref}
        rows={rows}
        className={`w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400
          focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500
          resize-none transition-all
          ${error ? "border-danger" : "border-slate-200"} ${className}`}
        {...props}
      />
      {error && <p className="mt-1.5 text-xs text-danger font-medium">{error}</p>}
    </div>
  );
});

export default Textarea;
