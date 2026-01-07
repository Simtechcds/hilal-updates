import { cn, capitalize } from "@/lib/utils";
import { STATUS_STYLES } from "@/lib/constants";
import type { StatusType } from "@/types/dashboard";

interface StatusBadgeProps {
  status: StatusType;
  className?: string;
  size?: "sm" | "md";
}

export const StatusBadge = ({ status, className, size = "md" }: StatusBadgeProps) => {
  const styles = STATUS_STYLES[status];
  
  return (
    <span
      className={cn(
        "font-medium rounded-full border",
        size === "sm" ? "text-[10px] px-2 py-0.5" : "text-xs px-2.5 py-1",
        styles.badge,
        className
      )}
    >
      {capitalize(status)}
    </span>
  );
};
