import { useRef, useState } from "react";
import type { ReactNode } from "react";

import type { Column, Columns } from "./columns.js";
import { limits } from "./columns.js";
import styles from "./Edge.module.css";

interface EdgeProps {
  readonly column: Column;
  readonly columns: Columns;
  /** What the column holds, for a screen reader. */
  readonly label: string;
  /** Where the column begins. */
  readonly from: number;
}

const step = 16;
const leap = 64;

/**
 * The edge between two columns. All of it can be dragged, and it looks like the
 * line that is there anyway until the mouse is on it or it has the focus. It
 * lies over the columns, so it gives a turn of the wheel to the one that is
 * under the mouse.
 */
export function Edge({ column, columns, label, from }: EdgeProps): ReactNode {
  const [held, setHeld] = useState(false);
  // Where on the edge it was taken, so that it does not jump under the mouse.
  const grip = useRef(0);
  const width = columns.width[column];
  const { min } = limits[column];
  const max = columns.max[column];
  const to = (next: number) => {
    columns.set(column, Math.max(min, Math.min(max, next)));
  };
  return (
    <div
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemax={max}
      aria-valuemin={min}
      aria-valuenow={width}
      aria-valuetext={`${width} pixels`}
      className={`${styles.edge} ${held ? styles.held : ""}`}
      data-edge={column}
      onDoubleClick={() => {
        columns.set(column, undefined);
      }}
      onKeyDown={(e) => {
        const by = e.shiftKey ? leap : step;
        const next = { ArrowLeft: width - by, ArrowRight: width + by, Home: min, End: max }[e.key];
        if (next !== undefined) {
          e.preventDefault();
          to(next);
        }
      }}
      onLostPointerCapture={() => {
        setHeld(false);
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) {
          return;
        }
        // The browser would start to select text. It would also not set the focus then, so this does.
        e.preventDefault();
        e.currentTarget.focus({ preventScroll: true });
        e.currentTarget.setPointerCapture(e.pointerId);
        grip.current = e.clientX - (from + width);
        setHeld(true);
      }}
      onPointerMove={(e) => {
        if (held && e.clientX - grip.current - from !== width) {
          to(e.clientX - grip.current - from);
        }
      }}
      onWheel={(e) => {
        const all = [...(e.currentTarget.parentElement?.querySelectorAll<HTMLElement>("[data-column]") ?? [])];
        const under = all.find((c) => {
          const box = c.getBoundingClientRect();
          return e.clientX >= box.left && e.clientX < box.right;
        });
        under?.scrollBy({ top: e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY, behavior: "instant" });
      }}
      role="separator"
      style={{ insetInlineStart: `${from + width}px` }}
      tabIndex={0}
    />
  );
}
