import { forwardRef } from "react";

const Button = forwardRef(function Button(
  { children, variant = "primary", size = "md", className = "", disabled, type = "button", onClick },
  ref
) {
  const base = "inline-flex items-center justify-center gap-2 font-semibold rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed select-none";
  
  const sizes = {
    xs:  "text-xs px-2.5 py-1.5 rounded-md",
    sm:  "text-sm px-3.5 py-2",
    md:  "text-sm px-4 py-2.5",
    lg:  "text-base px-6 py-3",
    xl:  "text-base px-8 py-4",
  };

  const variants = {
    primary:  "bg-primary-600 text-white hover:bg-primary-700 active:bg-primary-800 shadow-sm hover:shadow-blue",
    secondary:"bg-slate-100 text-slate-700 hover:bg-slate-200 active:bg-slate-300",
    outline:  "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 shadow-sm",
    ghost:    "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
    danger:   "bg-danger text-white hover:bg-danger-dark active:bg-red-700 shadow-sm",
    success:  "bg-success text-white hover:opacity-90 shadow-sm",
    accent:   "bg-primary-600 text-white hover:bg-primary-700 shadow-sm hover:shadow-blue",
  };

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`${base} ${sizes[size] || sizes.md} ${variants[variant] || variants.primary} ${className}`}
    >
      {children}
    </button>
  );
});

export default Button;
