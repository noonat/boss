import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";

import { covered, scrollerOf } from "../../shared/scroll.js";
import styles from "./Popover.module.css";

/** A mouse that only crosses a graph on its way down a list opens nothing. */
const rest = 100;

export type By = "mouse" | "touch" | "keys";

interface Pointed {
  /** The cell that is pointed at. */
  readonly at: number | undefined;
  readonly by: By;
  readonly point: (at: number, by: By) => void;
  readonly end: () => void;
}

/**
 * The place on a graph that a mouse, a finger or the keyboard points at. Escape
 * ends it, and it does not begin again until the mouse has left the graph.
 */
export function usePointed(): Pointed {
  const [to, setTo] = useState<{ readonly at: number; readonly by: By }>();
  const wait = useRef<{ timer: number; at: number }>(undefined);
  const refused = useRef(false);
  const open = to !== undefined;
  const stop = () => {
    window.clearTimeout(wait.current?.timer);
    wait.current = undefined;
  };
  useEffect(() => stop, []);
  useEffect(() => {
    if (!open) {
      return;
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        refused.current = true;
        setTo(undefined);
      }
    };
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);
  return {
    at: to?.at,
    by: to?.by ?? "mouse",
    point: (at, by) => {
      if (by !== "mouse") {
        stop();
        refused.current = false;
        setTo({ at, by });
      } else if (open) {
        setTo({ at, by });
      } else if (wait.current !== undefined) {
        wait.current.at = at;
      } else if (!refused.current) {
        const next = { at, timer: window.setTimeout(() => {
          wait.current = undefined;
          setTo({ at: next.at, by });
        }, rest) };
        wait.current = next;
      }
    },
    end: useCallback(() => {
      stop();
      refused.current = false;
      setTo(undefined);
    }, []),
  };
}

interface PopoverProps {
  /** It opens under this, with the same width. */
  readonly under: RefObject<HTMLElement | null>;
  readonly by: By;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/** How far it reaches past the graph on each side, so that its words begin where the graph does. */
const margin = 12;
const gap = 4;

/**
 * The detail of a graph. It is in the top layer, so no column cuts it off and it
 * adds no length to one. The mouse goes through it to the rows that it covers. A
 * tap does not, because it would open a row that cannot be seen. It closes the
 * detail.
 *
 * Without room below, a finger or the keyboard scrolls the column. A mouse must
 * not do that, because another row would then be under it. The detail is above
 * the whole row in that case.
 */
export function Popover({ under, by, onClose, children }: PopoverProps): ReactNode {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    const mark = under.current;
    if (el === null || mark === null) {
      return;
    }
    const root = mark.closest<HTMLElement>("[data-direction]") ?? document.body;
    const scroller = scrollerOf(mark);
    const bounds = () => {
      if (scroller !== document.scrollingElement) {
        return scroller.getBoundingClientRect();
      }
      const over = covered(root);
      return { top: over.top, bottom: window.innerHeight - over.bottom, left: 0, right: document.documentElement.clientWidth };
    };
    const place = () => {
      const { left, width, top, bottom } = mark.getBoundingClientRect();
      const edge = bounds();
      const from = Math.max(edge.left + 2, left - margin);
      el.style.width = `${Math.min(edge.right - 2, left + width + margin) - from}px`;
      el.style.left = `${from}px`;
      const below = bottom + gap;
      const row = mark.closest("[data-row]") ?? mark;
      const fits = below + el.offsetHeight <= edge.bottom;
      el.style.top = `${fits ? below : row.getBoundingClientRect().top - gap - el.offsetHeight}px`;
      el.style.visibility = bottom < edge.top || top > edge.bottom ? "hidden" : "";
      return below + el.offsetHeight - edge.bottom;
    };
    el.showPopover();
    const over = place();
    if (over > 0 && by !== "mouse") {
      scroller.scrollTop += over + gap;
      place();
    }
    window.addEventListener("scroll", place, { capture: true, passive: true });
    window.addEventListener("resize", place);
    // The graph gets another width when a column is made wider or narrower.
    const sized = new ResizeObserver(place);
    sized.observe(mark);
    return () => {
      sized.disconnect();
      window.removeEventListener("scroll", place, { capture: true });
      window.removeEventListener("resize", place);
    };
  }, [under, by]);
  return (
    <div aria-hidden="true" className={`${styles.popover} ${by === "touch" ? styles.solid : ""}`} data-detail onClick={onClose} popover="manual" ref={box}>
      {children}
    </div>
  );
}
