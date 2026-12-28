import { createContext, useContext, useState, useCallback, useRef } from "react";
import { CheckCircle2, XCircle, AlertTriangle, Info, X } from "lucide-react";

const ToastContext = createContext(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}

let _id = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef({});

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current[id]);
    setToasts((prev) => prev.map((t) => t.id === id ? { ...t, leaving: true } : t));
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 350);
  }, []);

  const toast = useCallback((message, { variant = "success", duration = 3500 } = {}) => {
    const id = ++_id;
    setToasts((prev) => [...prev, { id, message, variant, leaving: false }]);
    timers.current[id] = setTimeout(() => dismiss(id), duration);
    return id;
  }, [dismiss]);

  const success = useCallback((msg, opts) => toast(msg, { variant: "success", ...opts }), [toast]);
  const error   = useCallback((msg, opts) => toast(msg, { variant: "error",   ...opts }), [toast]);
  const warn    = useCallback((msg, opts) => toast(msg, { variant: "warn",    ...opts }), [toast]);
  const info    = useCallback((msg, opts) => toast(msg, { variant: "info",    ...opts }), [toast]);

  return (
    <ToastContext.Provider value={{ toast, success, error, warn, info }}>
      {children}
      <ToastList toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

const ICONS = {
  success: CheckCircle2,
  error:   XCircle,
  warn:    AlertTriangle,
  info:    Info,
};

const STYLES = {
  success: {
    bar: "bg-gradient-to-r from-emerald-500 to-green-400",
    icon: "text-emerald-500 bg-emerald-50",
    border: "border-emerald-100",
  },
  error: {
    bar: "bg-gradient-to-r from-red-500 to-pink-500",
    icon: "text-red-500 bg-red-50",
    border: "border-red-100",
  },
  warn: {
    bar: "bg-gradient-to-r from-amber-400 to-orange-400",
    icon: "text-amber-500 bg-amber-50",
    border: "border-amber-100",
  },
  info: {
    bar: "bg-gradient-to-r from-violet-500 to-indigo-500",
    icon: "text-violet-500 bg-violet-50",
    border: "border-violet-100",
  },
};

function ToastList({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-5 right-5 z-[9999] flex flex-col gap-2.5 w-[360px] max-w-[calc(100vw-2rem)]">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastItem({ toast: t, onDismiss }) {
  const s = STYLES[t.variant] ?? STYLES.info;
  const Icon = ICONS[t.variant] ?? Info;

  return (
    <div
      className={[
        "relative overflow-hidden bg-white rounded-2xl border shadow-elevated-lg",
        "flex items-start gap-3 p-4",
        "transition-all duration-350",
        s.border,
        t.leaving
          ? "opacity-0 translate-x-4 scale-95"
          : "opacity-100 translate-x-0 scale-100 animate-scale-in",
      ].join(" ")}
    >
      {/* Colored top bar */}
      <div className={`absolute top-0 left-0 right-0 h-0.5 ${s.bar}`} />

      {/* Icon */}
      <div className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${s.icon}`}>
        <Icon className="h-4 w-4" />
      </div>

      {/* Message */}
      <p className="flex-1 text-sm font-medium text-gray-800 pt-0.5 leading-snug">{t.message}</p>

      {/* Close */}
      <button
        onClick={() => onDismiss(t.id)}
        className="h-6 w-6 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all shrink-0"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
