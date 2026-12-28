import { Check } from "lucide-react";

export const STAGES = ["planning", "design", "development", "testing", "staging", "live", "completed"];

export const LABELS = {
  planning: "Planning",
  design: "Design",
  development: "Development",
  testing: "Testing",
  staging: "Staging",
  live: "Live",
  completed: "Completed",
};

export function StatusBadge({ status }) {
  const styles = {
    planning:    "bg-slate-100 text-slate-700 border-slate-200",
    design:      "bg-blue-50 text-blue-700 border-blue-200",
    development: "bg-blue-50 text-blue-700 border-blue-200",
    testing:     "bg-blue-50 text-blue-700 border-blue-200",
    staging:     "bg-blue-50 text-blue-700 border-blue-200",
    live:        "bg-emerald-50 text-emerald-700 border-emerald-200",
    completed:   "bg-emerald-50 text-emerald-700 border-emerald-200",
  };

  const dots = {
    planning:    "bg-slate-400",
    design:      "bg-blue-600",
    development: "bg-blue-600",
    testing:     "bg-blue-600",
    staging:     "bg-blue-600",
    live:        "bg-emerald-600",
    completed:   "bg-emerald-600",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium font-mono capitalize transition-colors ${
        styles[status] || styles.planning
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dots[status] || dots.planning}`} />
      {LABELS[status] || status}
    </span>
  );
}

export default function PipelineRail({ activeStage, size = "md", animated = false }) {
  const activeIndex = STAGES.indexOf(activeStage);

  return (
    <div className="w-full overflow-x-auto pb-2 pt-1">
      <div className="flex items-center min-w-[540px]">
        {STAGES.map((stage, i) => {
          const isDone = activeIndex >= 0 && i < activeIndex;
          const isActive = i === activeIndex;
          const isLast = i === STAGES.length - 1;

          return (
            <div key={stage} className="flex items-center flex-1 last:flex-none">
              {/* Step indicator */}
              <div className="flex flex-col items-center">
                <div
                  className={`h-6 w-6 rounded-full flex items-center justify-center transition-all ${
                    isDone
                      ? "bg-blue-600 text-white shadow-sm"
                      : isActive
                      ? "bg-white border-2 border-blue-600 text-blue-600 ring-4 ring-blue-50"
                      : "bg-slate-100 border border-slate-200 text-slate-400"
                  }`}
                >
                  {isDone ? (
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                  ) : (
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isActive ? "bg-blue-600" : "bg-transparent"
                      }`}
                    />
                  )}
                </div>

                <span
                  className={`mt-2 text-[10px] font-mono uppercase tracking-wider font-semibold whitespace-nowrap transition-colors ${
                    isActive
                      ? "text-blue-600"
                      : isDone
                      ? "text-slate-700"
                      : "text-slate-400"
                  }`}
                >
                  {LABELS[stage]}
                </span>
              </div>

              {/* Connecting line */}
              {!isLast && (
                <div className="flex-1 h-[2px] mx-2 mb-6 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full bg-blue-600 transition-all duration-500 ${
                      i < activeIndex ? "w-full" : "w-0"
                    }`}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
