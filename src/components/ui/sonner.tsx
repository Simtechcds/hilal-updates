import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const baseToastClass =
  "group toast relative flex items-start gap-3 group-[.toaster]:rounded-2xl group-[.toaster]:border group-[.toaster]:px-4 group-[.toaster]:py-3.5 group-[.toaster]:pr-11 group-[.toaster]:text-white group-[.toaster]:shadow-[0_12px_40px_-8px_rgba(0,0,0,0.5)] group-[.toaster]:backdrop-blur-2xl group-[.toaster]:ring-1 group-[.toaster]:ring-inset group-[.toaster]:ring-white/5";
const toastToneClasses = {
  default: "group-[.toaster]:border-white/10 group-[.toaster]:bg-[hsl(150_15%_10%/0.92)]",
  success: "group-[.toaster]:border-emerald-400/25 group-[.toaster]:bg-[hsl(150_18%_10%/0.92)]",
  error: "group-[.toaster]:border-red-400/25 group-[.toaster]:bg-[hsl(0_30%_11%/0.92)]",
  info: "group-[.toaster]:border-sky-400/25 group-[.toaster]:bg-[hsl(150_15%_10%/0.92)]",
  warning: "group-[.toaster]:border-amber-400/25 group-[.toaster]:bg-[hsl(38_30%_11%/0.92)]",
} as const;

const Toaster = ({ ...props }: ToasterProps) => (
  <Sonner
    theme="dark"
    className="toaster group"
    closeButton
    gap={15}
    visibleToasts={4}
    expand={true}
    position="top-right"
    offset={16}
    toastOptions={{
      classNames: {
        toast: `${baseToastClass} ${toastToneClasses.default}`,
        success: `${baseToastClass} ${toastToneClasses.success}`,
        error: `${baseToastClass} ${toastToneClasses.error}`,
        info: `${baseToastClass} ${toastToneClasses.info}`,
        warning: `${baseToastClass} ${toastToneClasses.warning}`,
        title: "group-[.toast]:text-sm group-[.toast]:font-semibold group-[.toast]:leading-snug group-[.toast]:tracking-tight group-[.toast]:text-white",
        description: "group-[.toast]:mt-0.5 group-[.toast]:text-[13px] group-[.toast]:leading-snug group-[.toast]:text-white/65",
        icon: "group-[.toast]:mt-0.5 group-[.toast]:shrink-0 group-[.toast]:text-emerald-400",
        actionButton:
          "group-[.toast]:rounded-xl group-[.toast]:bg-white group-[.toast]:px-3 group-[.toast]:text-slate-900 group-[.toast]:shadow-sm",
        cancelButton:
          "group-[.toast]:rounded-xl group-[.toast]:border group-[.toast]:border-white/20 group-[.toast]:bg-white/10 group-[.toast]:text-white/80",
        closeButton:
          "!left-auto !right-2 !top-2 !translate-x-0 !translate-y-0 !flex !h-6 !w-6 !items-center !justify-center !rounded-full !border-0 !bg-white/10 !p-0 !text-white/60 !opacity-100 !shadow-none !transition-all hover:!bg-white/20 hover:!text-white [&>svg]:!h-[14px] [&>svg]:!w-[14px] [&>svg]:!stroke-2",
      },
    }}
    {...props}
  />
);

export { Toaster, toast };
