import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { SourceCardFrame, SourceStatusBadge, sourceBadgeTone, type SourceCardTone } from "./SourceCardFrame";

interface ExistingSourceCardProps {
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  tone: SourceCardTone;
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
  tone,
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
            tone={tone}
            onClick={() => onTabChange("sources-existing")}
            badges={
              <>
                <SourceStatusBadge tone={sourceBadgeTone.active}>Active</SourceStatusBadge>
                <SourceStatusBadge tone={typeBadgeClass}>{typeBadge}</SourceStatusBadge>
                <SourceStatusBadge tone={sourceBadgeTone.active}>Scan ready</SourceStatusBadge>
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
