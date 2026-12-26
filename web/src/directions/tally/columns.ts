import { useCallback, useEffect, useState } from "react";

/**
 * The widths of the columns in CSS pixels. The conversation has no width of its
 * own: it takes what the others leave. Home has one column in the place of the
 * list and the plan, and it has a separate width, because its rows hold a name
 * and a graph beside each other and need more room than a plan.
 */
export type Column = "rail" | "plan" | "home";

export interface Limits {
  readonly min: number;
  readonly max: number;
}

/** Below the minimum, a task's name is cut in the list, and a graph has too few blocks to show its shape. */
export const limits: Readonly<Record<Column, Limits>> = {
  rail: { min: 192, max: 400 },
  plan: { min: 336, max: 720 },
  home: { min: 480, max: 960 },
};

/** The conversation keeps at least this width, which fits the longest row of controls below it. */
export const least = 448;

/** The widths at rest. A window under 80rem has narrower ones. */
export function usualWidths(window: number): Readonly<Record<Column, number>> {
  return window >= 1280 ? { rail: 264, plan: 464, home: 728 } : { rail: 208, plan: 344, home: 552 };
}

export type Widths = Partial<Readonly<Record<Column, number>>>;

const within = (width: number, min: number, max: number) => Math.round(Math.max(min, Math.min(max, width)));

export interface Fitted {
  readonly width: Readonly<Record<Column, number>>;
  /** The widest that each can be in this window, beside the others as they are now. */
  readonly max: Readonly<Record<Column, number>>;
}

/**
 * Fits the chosen widths into a window. When they need more than it has, the
 * plan gives way first, because the list is already close to its minimum.
 */
export function fit(chosen: Widths, window: number): Fitted {
  const usual = usualWidths(window);
  const room = window - least;
  const rail = within(chosen.rail ?? usual.rail, limits.rail.min, Math.min(limits.rail.max, room - limits.plan.min));
  const plan = within(chosen.plan ?? usual.plan, limits.plan.min, Math.min(limits.plan.max, room - rail));
  const home = within(chosen.home ?? usual.home, limits.home.min, Math.min(limits.home.max, room));
  return {
    width: { rail, plan, home },
    max: {
      rail: Math.max(rail, Math.min(limits.rail.max, room - plan)),
      plan: Math.max(plan, Math.min(limits.plan.max, room - rail)),
      home: Math.max(home, Math.min(limits.home.max, room)),
    },
  };
}

const key = "boss-columns";

/** Reads what was stored, and leaves out anything that is not a width. */
export function parse(stored: string | null): Widths {
  try {
    const all = JSON.parse(stored ?? "{}") as Readonly<Record<string, unknown>> | null;
    return Object.fromEntries((["rail", "plan", "home"] as const).flatMap((c) => (typeof all?.[c] === "number" && Number.isFinite(all[c]) ? [[c, all[c]]] : [])));
  } catch {
    return {};
  }
}

// Storage throws when the browser blocks it. The widths then last until the page is loaded again.
function read(): Widths {
  try {
    return parse(window.localStorage.getItem(key));
  } catch {
    return {};
  }
}

let last: Widths | undefined;

function write(widths: Widths): void {
  last = widths;
  try {
    window.localStorage.setItem(key, JSON.stringify(widths));
  } catch {
    // `last` has them for this page.
  }
}

export interface Columns extends Fitted {
  /** Sets the width that the user chose. Without a width, the column goes back to its usual one. */
  readonly set: (column: Column, width: number | undefined) => void;
}

/**
 * The columns of this window. Only a width that the user chose is stored, and it
 * is stored as it was chosen. A window that is too narrow for it shows less, and
 * the chosen width comes back when the window is wide again.
 */
export function useColumns(): Columns {
  const [chosen, setChosen] = useState<Widths>(() => (typeof window === "undefined" ? {} : (last ?? read())));
  const [wide, setWide] = useState(() => (typeof window === "undefined" ? 1440 : window.innerWidth));
  useEffect(() => {
    const resized = () => {
      setWide(window.innerWidth);
    };
    const other = (e: StorageEvent) => {
      if (e.key === key) {
        last = parse(e.newValue);
        setChosen(last);
      }
    };
    window.addEventListener("resize", resized);
    window.addEventListener("storage", other);
    return () => {
      window.removeEventListener("resize", resized);
      window.removeEventListener("storage", other);
    };
  }, []);
  const set = useCallback((column: Column, width: number | undefined) => {
    setChosen((before) => {
      const { [column]: _before, ...rest } = before;
      const next = width === undefined ? rest : { ...rest, [column]: Math.round(width) };
      write(next);
      return next;
    });
  }, []);
  return { ...fit(chosen, wide), set };
}
