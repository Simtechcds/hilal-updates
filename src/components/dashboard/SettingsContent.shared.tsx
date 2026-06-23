import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { AlertCircle, CheckCircle, Eye, EyeOff, Save, TestTube2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import { CAPTIVATE_PROGRAMME_FEEDS } from "@/lib/captivate-feeds";

export type TestState = {
  status: "idle" | "success" | "error";
  message: string;
};

export type SummaryItem = {
  label: string;
  value: string;
};

export type PodcastRuntimeState = {
  credentialsConfigured: boolean;
  livePublishReady: boolean;
  credentialEnvKeys: {
    userIdEnv: string;
    apiKeyEnv: string;
  };
  credentialsValidated?: boolean;
  showCount?: number;
  validationMessage?: string;
};

export type DropboxRuntimeState = {
  configured: boolean;
  valid: boolean;
  usesRefreshToken?: boolean;
  uploadFolder?: string;
  shareUrl?: string;
  message: string;
};

type ConfigurationBlockProps = {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  statusLabel: string;
  enabled: boolean;
  enabledLabel: string;
  onEnabledChange: (enabled: boolean) => void;
  summary: SummaryItem[];
  testState: TestState;
  children: React.ReactNode;
  afterSummary?: React.ReactNode;
  onSave: () => void;
  onTest: () => void;
};

const testStateStyles: Record<TestState["status"], string> = {
  idle: "border-orange-600/30 bg-orange-600/10 text-orange-700",
  success: "border-success/30 bg-success/10 text-success",
  error: "border-destructive/30 bg-destructive/10 text-destructive",
};

export const getPodcastRuntimeBadge = (runtime: PodcastRuntimeState) => {
  if (runtime.credentialsValidated) {
    return {
      label: "Live Ready",
      className: "border-green-700/30 bg-green-700/10 text-green-800",
    };
  }

  return {
    label: "Dry Run",
    className: "border-blue-700/30 bg-blue-700/10 text-blue-800",
  };
};

export const createIdleTestState = (message: string): TestState => ({
  status: "idle",
  message,
});

export const CaptivateProgrammeList = () => (
  <div className="mt-3 border-t border-border/20 pt-3">
    <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
      Configured programmes (read-only)
    </p>
    <ul className="max-h-48 space-y-1 overflow-y-auto text-xs">
      {CAPTIVATE_PROGRAMME_FEEDS.map((feed) => (
        <li
          key={feed.url}
          className="flex flex-col gap-0.5 rounded-lg border border-slate-300/50 bg-slate-200/40 px-3 py-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2"
        >
          <span className="font-semibold text-slate-700 shrink-0">{feed.label}</span>
          <span className="truncate text-slate-500 font-medium">{feed.url.replace("https://", "")}</span>
        </li>
      ))}
    </ul>
  </div>
);

export const ConfigField = ({
  label,
  value,
  placeholder,
  onChange,
  type = "text",
  fullWidth = false,
  showPasswordToggle = false,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  type?: string;
  fullWidth?: boolean;
  showPasswordToggle?: boolean;
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const inputType = showPasswordToggle ? (showPassword ? "text" : "password") : type;
  const fieldId = `config-field-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}`;

  return (
    <div className={cn("space-y-1", fullWidth && "sm:col-span-2")}>
      <label htmlFor={fieldId} className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</label>
      <div className="relative">
        <Input
          id={fieldId}
          type={inputType}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="h-10 rounded-full border border-slate-300/60 bg-slate-200/50 text-sm text-slate-700 font-medium shadow-sm px-4 focus:bg-white focus:border-slate-400"
        />
        {showPasswordToggle && (
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 transition-colors"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );
};

export const ConfigurationBlock = ({
  title,
  subtitle,
  icon: Icon,
  statusLabel,
  enabled,
  enabledLabel,
  onEnabledChange,
  summary,
  testState,
  children,
  afterSummary,
  onSave,
  onTest,
}: ConfigurationBlockProps) => (
  <div className={cn("rounded-2xl bg-background/92 p-4 sm:p-5 shadow-md backdrop-blur-xl", GLASS_BORDER)}>
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="rounded-xl bg-primary/10 p-2 text-primary">
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <p className="text-xs text-muted-foreground hidden sm:block">{subtitle}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className={cn("text-xs font-medium", enabled ? "text-green-700" : "text-slate-500")}>
          {enabled ? enabledLabel : "Off"}
        </span>
        <Switch checked={enabled} onCheckedChange={onEnabledChange} />
      </div>
    </div>

    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 mb-4">{children}</div>

    <div className="rounded-xl bg-slate-50/60 border border-border/20 p-3 mb-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        {summary.map((item) => (
          <div key={item.label} className="flex items-center justify-between gap-2 rounded-full border border-slate-300/60 bg-slate-200/50 px-4 py-2">
            <span className="text-slate-500 font-medium">{item.label}</span>
            <span className="font-bold text-slate-700 truncate">{item.value}</span>
          </div>
        ))}
      </div>
      {afterSummary}
    </div>

    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium", testStateStyles[testState.status])}>
        {testState.status === "success" ? (
          <CheckCircle className="h-3.5 w-3.5" />
        ) : testState.status === "error" ? (
          <AlertCircle className="h-3.5 w-3.5" />
        ) : (
          <TestTube2 className="h-3.5 w-3.5" />
        )}
        <span className="line-clamp-1">{testState.message}</span>
      </div>

      <div className="flex gap-2 shrink-0">
        <Button variant="outline" size="sm" className="rounded-full border-blue-600/30 bg-blue-600/10 text-blue-700 hover:bg-blue-600/20 px-5" onClick={onTest}>
          <TestTube2 className="mr-1.5 h-3.5 w-3.5" />
          Test
        </Button>
        <Button size="sm" className="rounded-full px-5" onClick={onSave}>
          <Save className="mr-1.5 h-3.5 w-3.5" />
          Save
        </Button>
      </div>
    </div>
  </div>
);
