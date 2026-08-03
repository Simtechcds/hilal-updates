import { useEffect, useRef } from "react";

/** Re-triggers a short enter animation on the content shell when the sidebar page changes. */
export function usePageEnterAnimation(activeKey: string, options?: { skipInitial?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const skipInitialRef = useRef(Boolean(options?.skipInitial));

  useEffect(() => {
    if (skipInitialRef.current) {
      skipInitialRef.current = false;
      return;
    }

    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    el.classList.remove("page-transition-enter");
    // Force reflow so the animation can restart without remounting keep-alive panels.
    void el.offsetWidth;
    el.classList.add("page-transition-enter");
  }, [activeKey]);

  return ref;
}
