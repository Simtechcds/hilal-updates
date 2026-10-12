import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { SourceCardFrame, sourceStatusBadgeClass } from "./SourceCardFrame";

interface ExistingSourceCardProps {
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  label: string;
  subtitle: string;
  typeBadge: string;
  typeBadgeClass: string;
  newCount: number;
  existingCount: number;
  total: number;
  context: string;
  lastScanLabel?: string | null;
  onTabChange: (tab: string) => void;
}

export function ExistingSourceCard({
  icon,
  iconBg,
  iconColor,
  label,
  subtitle,
  typeBadge,
  typeBadgeClass,
  newCount,
  existingCount,
  total,
  context,
  lastScanLabel,
  onTabChange,
}: ExistingSourceCardProps) {
  const footer = [lastScanLabel, context].filter(Boolean).join(" · ");

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <SourceCardFrame
            icon={icon}
            iconBg={iconBg}
            iconColor={iconColor}
            label={label}
            subtitle={subtitle}
            total={total}
            newCount={newCount}
            existingCount={existingCount}
            footer={footer}
            onClick={() => onTabChange("sources-existing")}
            badges={
              <>
                <span className={cn(sourceStatusBadgeClass, "border-green-700/25 bg-green-700/10 text-green-800")}>
                  Active
                </span>
                <span className={cn(sourceStatusBadgeClass, typeBadgeClass)}>{typeBadge}</span>
                <span className={cn(sourceStatusBadgeClass, "border-green-700/25 bg-green-700/10 text-green-800")}>
                  Scan ready
                </span>
              </>
            }
          />
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs">
          Click to view {label} existing sources
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
