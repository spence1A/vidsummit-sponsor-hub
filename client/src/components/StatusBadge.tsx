import { cn } from "@/lib/utils";
import { CheckCircle2, Clock, AlertCircle, XCircle, Lock } from "lucide-react";

type Status = "not_started" | "submitted" | "approved" | "needs_revision" | "locked";

const config: Record<Status, { label: string; icon: React.ComponentType<{ className?: string }>; className: string }> = {
  not_started: { label: "Not Started", icon: Clock, className: "bg-muted/50 text-muted-foreground" },
  submitted: { label: "Submitted", icon: Clock, className: "bg-amber-500/15 text-amber-400" },
  approved: { label: "Approved", icon: CheckCircle2, className: "bg-emerald-500/15 text-emerald-400" },
  needs_revision: { label: "Needs Revision", icon: AlertCircle, className: "bg-red-500/15 text-red-400" },
  locked: { label: "Locked", icon: Lock, className: "bg-muted/30 text-muted-foreground/60" },
};

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const c = config[status] ?? config.not_started;
  const Icon = c.icon;
  return (
    <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium", c.className, className)}>
      <Icon className="h-3 w-3" />
      {c.label}
    </span>
  );
}
