import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import { LOOKBACK_OPTIONS } from "./constants";

type LookbackControlProps = {
  value: string;
  onValueChange: (value: string) => void;
  options?: readonly string[];
  formatOption?: (value: string) => string;
  selectClassName?: string;
};

export const LookbackControl = ({
  value,
  onValueChange,
  options = LOOKBACK_OPTIONS,
  formatOption = (optionValue) => `Last ${optionValue}`,
  selectClassName,
}: LookbackControlProps) => (
  <div className="flex flex-wrap items-center gap-2">
    <span className="rounded-full border border-blue-700/25 bg-blue-700/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-blue-800">
      Lookback
    </span>
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        className={cn(
          "h-9 w-[132px] rounded-xl border-slate-400/50 bg-slate-200/80 text-sm font-semibold text-slate-700 shadow-sm",
          selectClassName,
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent className={cn("bg-background", GLASS_BORDER)}>
        {options.map((optionValue) => (
          <SelectItem key={optionValue} value={optionValue}>
            {formatOption(optionValue)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  </div>
);
