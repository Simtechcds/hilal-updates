import { useTheme } from "next-themes";
import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const baseToastClass =
  "group toast relative group-[.toaster]:rounded-2xl group-[.toaster]:border group-[.toaster]:px-4 group-[.toaster]:py-4 group-[.toaster]:pr-12 group-[.toaster]:text-white group-[.toaster]:shadow-2xl group-[.toaster]:backdrop-blur-md";
const toastToneClasses = {
  default: "group-[.toaster]:border-slate-200/80 group-[.toaster]:bg-slate-900/85",
  success: "group-[.toaster]:border-green-200/80 group-[.toaster]:bg-green-950/85",
  error: "group-[.toaster]:border-red-200/80 group-[.toaster]:bg-red-950/85",
  info: "group-[.toaster]:border-sky-200/80 group-[.toaster]:bg-slate-900/85",
  warning: "group-[.toaster]:border-amber-200/80 group-[.toaster]:bg-amber-900/90",
} as const;

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      closeButton
      gap={8}
      visibleToasts={5}
      expand={true}
      toastOptions={{
        classNames: {
          toast: `${baseToastClass} ${toastToneClasses.default}`,
          success: `${baseToastClass} ${toastToneClasses.success}`,
          error: `${baseToastClass} ${toastToneClasses.error}`,
          info: `${baseToastClass} ${toastToneClasses.info}`,
          warning: `${baseToastClass} ${toastToneClasses.warning}`,
          title: "group-[.toast]:text-base group-[.toast]:font-semibold group-[.toast]:text-white",
          description: "group-[.toast]:text-sm group-[.toast]:text-white/80",
          actionButton:
            "group-[.toast]:rounded-xl group-[.toast]:bg-white/95 group-[.toast]:text-slate-900 group-[.toast]:shadow-sm",
          cancelButton:
            "group-[.toast]:rounded-xl group-[.toast]:border group-[.toast]:border-white/20 group-[.toast]:bg-white/10 group-[.toast]:text-white/80",
          closeButton:
            "absolute left-auto right-3 top-3 z-10 h-7 w-7 rounded-full border border-white/10 bg-black/70 p-0 text-white/90 shadow-md hover:bg-black/85 hover:text-white",
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
