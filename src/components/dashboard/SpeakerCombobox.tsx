import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  filterSpeakerSuggestions,
  resolveCanonicalSpeaker,
  type SpeakerRegistryEntry,
} from "@/lib/speaker-xtract";

type SpeakerComboboxProps = {
  value: string;
  registry: SpeakerRegistryEntry[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
};

export const SpeakerCombobox = ({
  value,
  registry,
  onChange,
  placeholder = "Speaker name",
  className,
}: SpeakerComboboxProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const suggestions = useMemo(
    () => filterSpeakerSuggestions(registry, value),
    [registry, value],
  );

  useEffect(() => {
    setActiveIndex(-1);
  }, [value, suggestions.length]);

  const selectSuggestion = (display: string) => {
    onChange(display);
    setOpen(false);
    setActiveIndex(-1);
  };

  const commitCanonicalValue = () => {
    const canonical = resolveCanonicalSpeaker(value, registry);
    if (canonical && canonical !== value) {
      onChange(canonical);
    }
  };

  const handleBlur = () => {
    window.setTimeout(() => {
      if (!containerRef.current?.contains(document.activeElement)) {
        setOpen(false);
        commitCanonicalValue();
      }
    }, 120);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      setOpen(true);
      return;
    }

    if (!open || suggestions.length === 0) {
      if (event.key === "Enter") {
        event.preventDefault();
        commitCanonicalValue();
        setOpen(false);
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % suggestions.length);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => (current <= 0 ? suggestions.length - 1 : current - 1));
      return;
    }

    if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      selectSuggestion(suggestions[activeIndex].display);
      return;
    }

    if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <Input
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={open && suggestions.length > 0}
        aria-autocomplete="list"
        className={cn("h-8 rounded-lg border-border/50 bg-background text-xs", className)}
      />

      {open && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-50 mt-1 max-h-48 w-full overflow-auto rounded-lg border border-border/60 bg-background p-1 shadow-md"
        >
          {suggestions.map((entry, index) => (
            <li
              key={entry.normalizedKey}
              role="option"
              aria-selected={index === activeIndex}
              className={cn(
                "cursor-pointer rounded-md px-2 py-1.5 text-xs text-foreground",
                index === activeIndex ? "bg-accent" : "hover:bg-accent/70",
              )}
              onMouseDown={(event) => {
                event.preventDefault();
                selectSuggestion(entry.display);
              }}
            >
              <span className="font-medium">{entry.display}</span>
              {entry.count > 1 && (
                <span className="ml-2 text-[10px] text-muted-foreground">×{entry.count}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
