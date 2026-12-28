import { Loader2 } from "lucide-react";

export default function Spinner({ size = "sm" }) {
  const s = { xs: "h-3 w-3", sm: "h-5 w-5", md: "h-7 w-7", lg: "h-9 w-9", xl: "h-12 w-12" };
  return <Loader2 className={`${s[size] || s.sm} animate-spin text-primary-600`} />;
}
