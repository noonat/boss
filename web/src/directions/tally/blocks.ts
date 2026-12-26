import { stretches } from "../../story/index.js";
import type { Action, ActivityState, Attempt, Stretch, Time } from "../../story/index.js";

/** A block is this wide at least, and has a gap of one pixel after it. */
export const cell = 3;

/** What a block is colored for while its graph is pointed at. */
export type Tone = "read" | "search" | "edit" | "run" | "failed";

/**
 * The one action that stands for a block: one that failed, or else the longest.
 * The color and the words of a block both use it, so they cannot disagree.
 */
export function chief(actions: readonly Action[]): Action | undefined {
  const long = (a: Action) => a.seconds ?? (a.running === true ? Infinity : 1);
  return actions.find((a) => a.failed === true) ?? actions.reduce<Action | undefined>((a, b) => (a === undefined || long(b) > long(a) ? b : a), undefined);
}

/** A subagent only reads. */
export function toneOf(action: Action): Tone {
  return action.failed === true ? "failed" : action.kind === "subagent" ? "read" : action.kind;
}

export const tones = ["read", "search", "edit", "run", "failed"] as const satisfies readonly Tone[];

/** Something that can be pointed at: cells `a` to `b` of a graph. */
export interface Unit {
  readonly a: number;
  readonly b: number;
  readonly state: ActivityState;
  /** What is drawn there. More than one when short calls share a cell. */
  readonly parts: readonly Stretch[];
}

/**
 * Puts stretches of time on a row of cells.
 *
 * A call shorter than a cell gets one whole cell, so that it can be seen. Calls
 * that start in the same cell share it. A longer call is one solid block. The
 * gap after each block keeps forty calls of a second from looking like one call
 * of a minute.
 */
export function blocks(list: readonly Stretch[], from: Time, seconds: number, cells: number): readonly Unit[] {
  const at = (t: Time) => Math.min(cells - 1, Math.max(0, Math.floor((t - from) / seconds)));
  const acts: { a: number; b: number; state: ActivityState; parts: Stretch[] }[] = [];
  for (const s of list) {
    if (s.state !== "acting") {
      continue;
    }
    const first = at(s.from);
    const end = s.to - s.from < seconds ? first : Math.max(first, at(s.to - 0.001));
    const before = acts.at(-1);
    if (before !== undefined && first <= before.b) {
      if (end > before.b) {
        acts.push({ a: before.b + 1, b: end, state: "acting", parts: [s] });
      } else {
        before.parts.push(s);
      }
    } else {
      acts.push({ a: first, b: end, state: "acting", parts: [s] });
    }
  }
  const out: { a: number; b: number; state: ActivityState; parts: Stretch[] }[] = [];
  const wait = list.find((s) => s.state === "waiting");
  const stop = wait === undefined ? at((list.at(-1)?.to ?? from) - 0.001) : Math.max(at(wait.from) - 1, acts.at(-1)?.b ?? -1);
  let next = 0;
  let i = 0;
  for (let c = at(list[0]?.from ?? from); c <= stop; c++) {
    const act = acts[next];
    if (act?.a === c) {
      out.push(act);
      c = act.b;
      next++;
      continue;
    }
    const middle = from + (c + 0.5) * seconds;
    while (i < list.length - 1 && (list[i]?.to ?? 0) <= middle) {
      i++;
    }
    // A cell whose middle is in a short call that was drawn in another cell takes the state around it.
    const quiet = [list[i], list[i - 1], list[i + 1]].find((s) => s !== undefined && s.state !== "acting" && s.state !== "waiting");
    if (quiet === undefined) {
      continue;
    }
    const before = out.at(-1);
    if (before !== undefined && before.b === c - 1 && before.parts[0] === quiet) {
      before.b = c;
    } else {
      out.push({ a: c, b: c, state: quiet.state, parts: [quiet] });
    }
  }
  if (wait !== undefined) {
    // An empty cell keeps it apart from a call that ended at the same moment.
    const a = Math.min(cells - 3, stop + 2);
    out.push({ a, b: a + 2, state: "waiting", parts: [wait] });
  }
  return out;
}

/**
 * The attempts of a finished step, one after the other without the time between
 * them, so that their cells add up to the time that was worked. An empty cell
 * marks where one attempt ended.
 */
export function joined(attempts: readonly Attempt[], seconds: number): readonly Unit[] {
  let before = 0;
  return attempts.flatMap((a, i) => {
    const end = a.end ?? a.start;
    const from = Math.round(before / seconds);
    before += end - a.start;
    const cells = Math.max(1, Math.round(before / seconds) - from - (i === attempts.length - 1 ? 0 : 1));
    const history = { actions: a.actions, turns: [{ from: a.start, to: end }], pauses: [], waits: [] };
    return blocks(stretches(history, a.start, end), a.start, (end - a.start) / cells, cells).map((u) => ({ ...u, a: u.a + from, b: u.b + from }));
  });
}

/** The block that a pointer at cell `x` means: one within `reach` cells, or else what is under it. */
export function near(units: readonly Unit[], x: number, reach: number): Unit | undefined {
  const block = units
    .filter((u) => u.state === "acting" || u.state === "waiting")
    .reduce<{ u?: Unit; d: number }>((best, u) => {
      const d = x < u.a ? u.a - x : x > u.b ? x - u.b : 0;
      return d < best.d ? { u, d } : best;
    }, { d: reach + 1 });
  return block.u ?? units.find((u) => u.a <= x && u.b >= x);
}

const minutes = [2, 5, 10, 15, 20, 30, 45, 60] as const;

/**
 * The stretch of time that a graph covers. It grows in steps and not with every
 * second, so a block stays where it was drawn. After an hour the graph has the
 * last hour only.
 */
export function windowOf(start: Time, now: Time): { readonly from: Time; readonly to: Time } {
  const long = minutes.find((m) => now - start <= m * 60);
  if (long !== undefined) {
    return { from: start, to: start + long * 60 };
  }
  return lastHour(now);
}

/** The last hour, which moves on by half a minute at a time. */
export function lastHour(now: Time): { readonly from: Time; readonly to: Time } {
  const to = Math.ceil(now / 30) * 30;
  return { from: to - 3600, to };
}
