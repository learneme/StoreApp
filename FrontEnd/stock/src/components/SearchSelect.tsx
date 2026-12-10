import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface SearchOption {
  value: string;
  label: string;
  hint?: string;
}

interface SearchSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SearchOption[];
  label: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  onCreate?: (name: string) => Promise<string | null | void> | string | null | void;
  createLabel?: string;
}

/**
 * A dropdown with a search field, used anywhere a list can grow long
 * (product categories, blocks, subblocks...). It falls back to a plain
 * trigger button and renders the option panel in a portal so it is not
 * clipped by tables or modals with overflow.
 */
export default function SearchSelect({
  value,
  onChange,
  options,
  label,
  placeholder = "Select an option",
  disabled = false,
  className = "",
  onCreate,
  createLabel = "Add",
}: SearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [box, setBox] = useState<{ top: number; left: number; width: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const current = options.find((option) => option.value === value);
  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return options;
    return options.filter((option) =>
      `${option.label} ${option.hint ?? ""}`.toLowerCase().includes(term)
    );
  }, [options, query]);

  const canCreate = Boolean(
    onCreate &&
      query.trim() &&
      !options.some((option) => option.label.trim().toLowerCase() === query.trim().toLowerCase())
  );

  const place = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.max(rect.width, 240);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow < 280 && rect.top > 280
      ? Math.max(8, rect.top - 300)
      : rect.bottom + 6;
    setBox({ top, left, width });
  };

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  return (
    <div className={`search-select ${className}`.trim()}>
      <button
        ref={triggerRef}
        type="button"
        className="search-select-trigger"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          if (open) {
            setOpen(false);
          } else {
            setQuery("");
            place();
            setOpen(true);
          }
        }}
      >
        <span className={current ? "" : "search-select-placeholder"}>
          {current?.label || placeholder}
        </span>
        <span className="search-select-chevron" aria-hidden="true">⌄</span>
      </button>
      {open && box && createPortal(
        <div
          ref={panelRef}
          className="search-select-panel"
          role="listbox"
          aria-label={label}
          style={{ top: box.top, left: box.left, width: box.width }}
        >
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search this list..."
            aria-label={`Search ${label}`}
          />
          <div className="search-select-options">
            {visible.map((option) => (
              <button
                type="button"
                key={`${option.value}-${option.label}`}
                role="option"
                aria-selected={option.value === value}
                className={option.value === value ? "selected" : ""}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
              >
                <span>{option.label}</span>
                {option.hint && <small>{option.hint}</small>}
              </button>
            ))}
            {!visible.length && !canCreate && <p>No matches in this list.</p>}
            {canCreate && (
              <button
                type="button"
                className="search-select-create"
                disabled={creating}
                onClick={async () => {
                  if (!onCreate) return;
                  setCreating(true);
                  try {
                    const created = await onCreate(query.trim());
                    if (typeof created === "string" && created) onChange(created);
                    setOpen(false);
                    setQuery("");
                  } finally {
                    setCreating(false);
                  }
                }}
              >
                <span>{creating ? "Adding..." : `${createLabel} “${query.trim()}”`}</span>
              </button>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
