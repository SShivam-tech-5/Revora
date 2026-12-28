export default function Badge({ children, variant = "default", size = "md", dot, className = "" }) {
  const variants = {
    default: "bg-slate-100 text-slate-600",
    primary: "bg-primary-100 text-primary-700",
    blue:    "bg-blue-100 text-blue-700",
    success: "bg-success-light text-success-dark",
    warning: "bg-warning-light text-warning-dark",
    danger:  "bg-danger-light text-danger-dark",
    info:    "bg-info-light text-info-dark",
    slate:   "bg-slate-100 text-slate-600",
    // keep old aliases
    violet:  "bg-primary-100 text-primary-700",
    amber:   "bg-warning-light text-warning-dark",
    green:   "bg-success-light text-success-dark",
    red:     "bg-danger-light text-danger-dark",
  };
  const sizes = { sm: "text-xs px-2 py-0.5", md: "text-xs px-2.5 py-1", lg: "text-sm px-3 py-1.5" };

  return (
    <span className={`inline-flex items-center gap-1.5 font-medium rounded-full ${variants[variant] || variants.default} ${sizes[size] || sizes.md} ${className}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  );
}
