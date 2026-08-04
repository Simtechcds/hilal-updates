import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Keyboard, Sparkles } from "lucide-react";

interface ShortcutGroup {
  category: string;
  items: { key: string; label: string }[];
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    category: "Process Queue Navigation",
    items: [
      { key: "J", label: "Focus next audio card" },
      { key: "K", label: "Focus previous audio card" },
      { key: "A", label: "Approve / Publish focused card" },
      { key: "R", label: "Reject focused card" },
    ],
  },
  {
    category: "Global Shortcuts",
    items: [
      { key: "?", label: "Toggle keyboard shortcuts HUD" },
      { key: "Esc", label: "Close dialogs & clear selection" },
    ],
  },
];

export const KeyboardShortcutsDialog = () => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger when user is typing in input fields
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "?" || (e.shiftKey && e.key === "/")) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md rounded-2xl border-2 border-green-900/30 bg-background/95 backdrop-blur-2xl p-6 shadow-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2 text-primary mb-1">
            <Keyboard className="w-5 h-5" />
            <span className="text-xs font-bold uppercase tracking-wider">Shortcuts HUD</span>
          </div>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            Keyboard Shortcuts
            <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Speed up your audio pipeline workflow with these quick key commands.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 pt-2">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.category} className="space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80 border-b border-border/40 pb-1">
                {group.category}
              </h4>
              <div className="space-y-2">
                {group.items.map((item) => (
                  <div key={item.key} className="flex items-center justify-between text-xs">
                    <span className="text-foreground/90 font-medium">{item.label}</span>
                    <kbd className="inline-flex items-center justify-center rounded-lg border border-border/80 bg-muted/80 px-2.5 py-1 font-mono text-[11px] font-bold shadow-xs text-foreground">
                      {item.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 pt-3 border-t border-border/40 text-center">
          <p className="text-[11px] text-muted-foreground">
            Press <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[10px] font-mono font-bold">?</kbd> anywhere to toggle this menu.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};
