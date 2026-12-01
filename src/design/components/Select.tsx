import { cx } from "@/core/utils/cx";
import { Check, ChevronDown } from "lucide-react";
import {
  Children,
  type KeyboardEvent,
  type ReactNode,
  isValidElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

/**
 * A dropdown drawn inside the app.
 *
 * Why not a native <select>: WebKitGTK opens its list as a separate GTK popup
 * window. That takes focus from Burrow's window, and in launcher mode losing
 * focus hides the app, so every dropdown closed the app the moment it opened.
 *
 * Same API as <select>: pass <option> children, `value`, and `onChange` reading
 * `e.target.value`, so call sites don't change.
 */
export interface SelectProps {
  value?: string | number;
  onChange?: (event: { target: { value: string } }) => void;
  children?: ReactNode;
  className?: string;
  disabled?: boolean;
  title?: string;
  "aria-label"?: string;
}

interface Choice {
  value: string;
  label: string;
  disabled: boolean;
}

/** Plain text of option content, e.g. `{id}{" — summary"}`. */
function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

/** Read <option> children (fragments and arrays included) into a flat list. */
export function readChoices(children: ReactNode): Choice[] {
  const out: Choice[] = [];
  Children.forEach(children, (child) => {
    if (
      !isValidElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>(child)
    ) {
      return;
    }
    if (child.type !== "option") {
      out.push(...readChoices(child.props.children));
      return;
    }
    const label = textOf(child.props.children);
    out.push({
      value: child.props.value !== undefined ? String(child.props.value) : label,
      label,
      disabled: Boolean(child.props.disabled),
    });
  });
  return out;
}

/** Next enabled index from `from` in direction `step`, or `from` if none. */
function move(choices: Choice[], from: number, step: 1 | -1): number {
  for (let i = from + step; i >= 0 && i < choices.length; i += step) {
    if (!choices[i]?.disabled) return i;
  }
  return from;
}

const GAP = 4;
const MAX_HEIGHT = 280;

interface Placement {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

function place(trigger: HTMLElement): Placement {
  const r = trigger.getBoundingClientRect();
  const below = window.innerHeight - r.bottom - GAP * 2;
  const above = r.top - GAP * 2;
  const base = { left: r.left, width: r.width };
  // Open downward unless there's clearly more room above.
  if (below >= Math.min(MAX_HEIGHT, 160) || below >= above) {
    return { ...base, top: r.bottom + GAP, maxHeight: Math.min(MAX_HEIGHT, below) };
  }
  return {
    ...base,
    bottom: window.innerHeight - r.top + GAP,
    maxHeight: Math.min(MAX_HEIGHT, above),
  };
}

export function Select({
  value,
  onChange,
  children,
  className,
  disabled,
  title,
  "aria-label": ariaLabel,
}: SelectProps) {
  const choices = readChoices(children);
  const current = value !== undefined ? String(value) : choices[0]?.value;
  const selectedIndex = Math.max(
    0,
    choices.findIndex((c) => c.value === current),
  );
  const selected = choices[selectedIndex];

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selectedIndex);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const listId = useId();

  const openList = () => {
    if (disabled || choices.length === 0) return;
    setActive(selectedIndex);
    setOpen(true);
  };

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  };

  const choose = (index: number) => {
    const choice = choices[index];
    if (!choice || choice.disabled) return;
    if (choice.value !== current) onChange?.({ target: { value: choice.value } });
    close();
  };

  // Position the list next to the trigger, and keep it there.
  useLayoutEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    if (!trigger) return;
    const update = () => setPlacement(place(trigger));
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [open]);

  // Close on a click outside, or when anything but the list scrolls.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `close` only touches state and a ref
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || listRef.current?.contains(target)) return;
      close(false);
    };
    const onScroll = (e: Event) => {
      if (listRef.current?.contains(e.target as Node)) return;
      close(false);
    };
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  // Keep the active option in view.
  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  /** Jump to the next option starting with what was typed (like a native select). */
  const typeahead = (key: string) => {
    const now = Date.now();
    const t = typed.current;
    t.text = now - t.at < 700 ? t.text + key.toLowerCase() : key.toLowerCase();
    t.at = now;
    const from = open ? active : selectedIndex;
    const order = [...choices.keys()].map((i) => (from + 1 + i) % choices.length);
    const hit = order.find(
      (i) => !choices[i]?.disabled && choices[i]?.label.toLowerCase().startsWith(t.text),
    );
    if (hit === undefined) return;
    if (open) setActive(hit);
    else choose(hit);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const handled = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        handled();
        openList();
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        handled();
        typeahead(e.key);
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        handled();
        setActive((i) => move(choices, i, 1));
        break;
      case "ArrowUp":
        handled();
        setActive((i) => move(choices, i, -1));
        break;
      case "Home":
        handled();
        setActive(move(choices, -1, 1));
        break;
      case "End":
        handled();
        setActive(move(choices, choices.length, -1));
        break;
      case "Enter":
      case " ":
        handled();
        choose(active);
        break;
      case "Escape":
        // Close the list only; don't let ToolHost treat it as "back".
        handled();
        close();
        break;
      case "Tab":
        close(false);
        break;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          handled();
          typeahead(e.key);
        }
    }
  };

  return (
    <span className={cx("b-select-wrap", className)}>
      <button
        ref={triggerRef}
        type="button"
        className="b-select"
        // biome-ignore lint/a11y/useSemanticElements: native <select> opens a GTK popup that hides the app
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        title={title}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
      >
        <span className="b-select__value">{selected?.label ?? ""}</span>
      </button>
      <ChevronDown aria-hidden className="b-select-wrap__icon" />
      {open &&
        placement &&
        createPortal(
          <div
            ref={listRef}
            tabIndex={-1}
            id={listId}
            // biome-ignore lint/a11y/useSemanticElements: native <select> opens a GTK popup that hides the app
            role="listbox"
            aria-label={ariaLabel}
            className="b-select-list"
            style={{
              left: placement.left,
              minWidth: placement.width,
              top: placement.top,
              bottom: placement.bottom,
              maxHeight: placement.maxHeight,
            }}
          >
            {choices.map((c, i) => (
              <div
                key={`${c.value}-${i}`}
                id={`${listId}-${i}`}
                data-index={i}
                // biome-ignore lint/a11y/useSemanticElements: native <select> opens a GTK popup that hides the app
                role="option"
                tabIndex={-1}
                aria-selected={i === selectedIndex}
                aria-disabled={c.disabled || undefined}
                className={cx(
                  "b-select-list__option",
                  i === active && "is-active",
                  i === selectedIndex && "is-selected",
                )}
                // Keep focus on the trigger so keyboard handling stays in one place.
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => !c.disabled && setActive(i)}
                onClick={() => choose(i)}
                onKeyDown={onKeyDown}
              >
                <span>{c.label}</span>
                {i === selectedIndex && <Check aria-hidden className="b-select-list__check" />}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </span>
  );
}
