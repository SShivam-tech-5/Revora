export default function Tabs({ tabs, active, onChange }) {
  return (
    <div className="flex items-center gap-1 border-b border-slate-200">
      {tabs.map((t) => {
        const label = typeof t === "string" ? t : t.label;
        const isActive = active === label;
        return (
          <button
            key={label}
            onClick={() => onChange(label)}
            className={`px-4 py-2.5 text-sm font-medium transition-all border-b-2 -mb-px ${
              isActive
                ? "text-primary-600 border-primary-600"
                : "text-muted border-transparent hover:text-slate-700 hover:border-slate-300"
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
