import { cn } from "@/lib/utils";
import { daysUntilDeadline, formatDeadlineDate } from "@shared/deadlineUtils";
import { Calendar, AlertTriangle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

interface DeadlineChipProps {
  resolvedDate: string | null;
  anchorName?: string;
  offsetDays?: number;
  className?: string;
}

export function DeadlineChip({ resolvedDate, anchorName, offsetDays, className }: DeadlineChipProps) {
  if (!resolvedDate) {
    return (
      <span className={cn("text-xs text-muted-foreground", className)}>No deadline</span>
    );
  }

  const days = daysUntilDeadline(resolvedDate);
  const isOverdue = days < 0;
  const isUrgent = days >= 0 && days <= 7;
  const formatted = formatDeadlineDate(resolvedDate);

  const label = isOverdue
    ? `${Math.abs(days)}d overdue`
    : days === 0
    ? "Due today"
    : `${days}d left`;

  const chip = (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full font-medium",
        isOverdue && "bg-red-500/15 text-red-400",
        isUrgent && !isOverdue && "bg-amber-500/15 text-amber-400",
        !isOverdue && !isUrgent && "bg-muted/50 text-muted-foreground",
        className
      )}
    >
      {isOverdue || isUrgent ? <AlertTriangle className="h-3 w-3" /> : <Calendar className="h-3 w-3" />}
      {formatted}
      <span className="opacity-70">({label})</span>
    </span>
  );

  if (anchorName && offsetDays !== undefined) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{chip}</TooltipTrigger>
        <TooltipContent>
          <p className="text-xs">
            {Math.abs(offsetDays)} days {offsetDays < 0 ? "before" : "after"} {anchorName}
          </p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return chip;
}
