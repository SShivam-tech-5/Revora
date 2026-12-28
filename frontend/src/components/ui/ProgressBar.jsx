export default function ProgressBar({ value = 0, size = "md", color = "blue", showLabel = false, className = "" }) {
  const pct = Math.min(100, Math.max(0, value));
  const heights = { xs: "4px", sm: "6px", md: "8px", lg: "12px" };
  const fillColors = {
    blue:    "linear-gradient(90deg, #3B82F6, #2563EB)",
    green:   "linear-gradient(90deg, #34D399, #059669)",
    amber:   "linear-gradient(90deg, #FCD34D, #D97706)",
    red:     "linear-gradient(90deg, #F87171, #DC2626)",
    violet:  "linear-gradient(90deg, #3B82F6, #2563EB)",
  };
  const h = heights[size] || heights.md;
  return (
    <div className={className}>
      {showLabel && (
        <div className="flex justify-between items-center mb-1.5">
          <span className="text-xs font-mono text-muted">Progress</span>
          <span className="text-xs font-bold text-slate-700">{pct}%</span>
        </div>
      )}
      <div style={{ height: h, borderRadius: "999px", background: "#E2E8F0", overflow: "hidden" }}>
        <div style={{
          height: "100%",
          width: `${pct}%`,
          minWidth: pct > 0 ? h : "0",
          borderRadius: "999px",
          background: fillColors[color] || fillColors.blue,
          transition: "width 1s cubic-bezier(0.25,0.46,0.45,0.94)",
        }} />
      </div>
    </div>
  );
}
