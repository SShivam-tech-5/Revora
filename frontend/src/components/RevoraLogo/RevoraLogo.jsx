/**
 * RevoraLogo Component
 * Official brand mark & typography for Revora.
 * 
 * Features an aerodynamic geometric 'R' monogram with forward-momentum
 * delivery arrow, matching the strict Dark Slate (#0F172A) and Primary Blue (#2563EB) palette.
 */
export function RevoraIcon({ size = 36, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
    >
      {/* Primary Blue Squircle Container */}
      <rect width="36" height="36" rx="10" fill="#2563EB" />
      
      {/* Precision R Monogram in Crisp White */}
      <path
        d="M10 8.5C10 7.94772 10.4477 7.5 11 7.5H19.5C23.0899 7.5 26 10.4101 26 14C26 16.7329 24.3114 19.0723 21.9138 20.0192L27.4206 28.2794C27.818 28.8755 27.3912 29.6875 26.6766 29.6875H23.1802C22.7356 29.6875 22.3226 29.4335 22.12 29.0357L17.7778 20.5H13.75V28.6875C13.75 29.2398 13.3023 29.6875 12.75 29.6875H11C10.4477 29.6875 10 29.2398 10 28.6875V8.5Z"
        fill="#FFFFFF"
      />
      
      {/* Inner Bowl Negative Space */}
      <path
        d="M13.75 11.25H19C20.5188 11.25 21.75 12.4812 21.75 14C21.75 15.5188 20.5188 16.75 19 16.75H13.75V11.25Z"
        fill="#2563EB"
      />
      
      {/* Kinetic Delivery Vector Arrow */}
      <path
        d="M7 15.5H28M28 15.5L22.5 10.5M28 15.5L22.5 20.5"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function RevoraLogo({
  variant = "full",
  size = "md",
  dark = false,
  badge = "PRO",
  className = "",
  showBadge = true,
}) {
  const iconSizes = {
    sm: 28,
    md: 34,
    lg: 40,
    xl: 48,
  };

  const textSizes = {
    sm: "text-lg",
    md: "text-xl",
    lg: "text-2xl",
    xl: "text-3xl",
  };

  const currentIconSize = typeof size === "number" ? size : (iconSizes[size] || iconSizes.md);
  const currentTextSize = typeof size === "string" ? (textSizes[size] || textSizes.md) : "text-xl";

  if (variant === "icon") {
    return <RevoraIcon size={currentIconSize} className={className} />;
  }

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div className="hover:scale-105 transition-transform duration-200">
        <RevoraIcon size={currentIconSize} />
      </div>

      <div className="flex items-center gap-1.5">
        <span
          className={`font-extrabold tracking-tight leading-none ${currentTextSize} ${
            dark ? "text-white" : "text-slate-900"
          }`}
        >
          Revora
        </span>

        {showBadge && badge && (
          <span
            className={`text-[10px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border leading-none ${
              dark
                ? "bg-slate-800 text-blue-400 border-slate-700"
                : "bg-slate-100 text-slate-600 border-slate-200"
            }`}
          >
            {badge}
          </span>
        )}
      </div>
    </div>
  );
}
