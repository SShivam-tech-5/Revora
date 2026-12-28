export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-center px-6">
      <div className="h-20 w-20 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center mb-6">
        <span className="font-mono font-bold text-3xl text-blue-600">404</span>
      </div>
      <h1 className="text-2xl font-bold text-slate-900 mb-2">Page not found</h1>
      <p className="text-slate-600 text-sm mb-7">This route doesn't exist in Revora.</p>
      <a
        href="/"
        className="inline-flex items-center gap-2 font-semibold text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-6 py-3 shadow-sm transition-all"
      >
        ← Return to home
      </a>
    </div>
  );
}
