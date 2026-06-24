import { useEffect } from "react";

export type ReviewCardShortcutActions = {
  approve: () => void;
  reject: () => void;
  isBlocked: () => boolean;
};

type UseReviewKeyboardShortcutsOptions = {
  enabled: boolean;
  itemCount: number;
  focusedIndex: number;
  onFocusIndexChange: (index: number) => void;
  getActions: () => ReviewCardShortcutActions | undefined;
};

const isTypingTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
};

export const useReviewKeyboardShortcuts = ({
  enabled,
  itemCount,
  focusedIndex,
  onFocusIndexChange,
  getActions,
}: UseReviewKeyboardShortcutsOptions) => {
  useEffect(() => {
    if (!enabled || itemCount === 0) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (isTypingTarget(event.target)) {
        return;
      }

      const actions = getActions();
      if (actions?.isBlocked()) {
        return;
      }

      const key = event.key.toLowerCase();

      if (key === "j" || key === "arrowdown") {
        event.preventDefault();
        onFocusIndexChange(Math.min(focusedIndex + 1, itemCount - 1));
        return;
      }

      if (key === "k" || key === "arrowup") {
        event.preventDefault();
        onFocusIndexChange(Math.max(focusedIndex - 1, 0));
        return;
      }

      if (key === "a") {
        if (!actions) {
          return;
        }

        event.preventDefault();
        actions.approve();
        return;
      }

      if (key === "r") {
        if (!actions) {
          return;
        }

        event.preventDefault();
        actions.reject();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enabled, focusedIndex, getActions, itemCount, onFocusIndexChange]);
};
