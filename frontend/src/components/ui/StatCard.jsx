export default function StatCard({ label, value, icon: Icon, trend, color = "blue", className = "" }) {
  const colors = {
    blue:    { bg: "#EFF6FF", icon: "#2563EB", value: "#1E40AF" },
    green:   { bg: "#D1FAE5", icon: "#059669", value: "#065F46" },
    amber:   { bg: "#FEF3C7", icon: "#D97706", value: "#92400E" },
    red:     { bg: "#FEE2E2", icon: "#DC2626", value: "#991B1B" },
    slate:   { bg: "#F1F5F9", icon: "#64748B", value: "#0F172A" },
    sky:     { bg: "#E0F2FE", icon: "#0EA5E9", value: "#0C4A6E" },
  };
  const c = colors[color] || colors.blue;
  return (
    <div className={`bg-white rounded-xl border border-slate-200 shadow-card p-5 ${className}`}>
      <div className="flex items-start justify-between mb-3">
        {Icon && (
          <div style={{ background: c.bg, borderRadius: "0.625rem", height: "2.5rem", width: "2.5rem", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon style={{ height: "1.1rem", width: "1.1rem", color: c.icon }} />
          </div>
        )}
        {trend !== undefined && (
          <span className={`text-xs font-semibold ${trend >= 0 ? "text-success" : "text-danger"}`}>
            {trend >= 0 ? "+" : ""}{trend}%
          </span>
        )}
      </div>
      <p style={{ fontSize: "1.75rem", fontWeight: 800, color: c.value, lineHeight: 1, marginBottom: "4px" }}>{value ?? 0}</p>
      <p className="text-xs font-medium text-muted">{label}</p>
    </div>
  );
}
