export default function SkeletonLine({ className = "" }) {
  return <div className={`h-4 bg-slate-100 rounded-md animate-pulse ${className}`} />;
}
