import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

/** The app's one loading indicator: used between pages and while a report period reloads. */
export function PageLoader({ label, className }: { label: string; className?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("flex min-h-48 items-center justify-center gap-3 p-6", className)}
    >
      <Loader2 aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none" />
      <span>{label}</span>
    </div>
  );
}
