import { span } from "./format.js";
import type { Action, Pause, Step, Task, Time } from "./types.js";

/**
 * What an agent does at a moment. Boss reads nothing from the agent's words for
 * this. For a conversation it starts Claude Code itself and reads its
 * `stream-json` output:
 *
 * - acting: from an `assistant` record with a `tool_use` block to the `user`
 *   record with the `tool_result` of the same ID.
 * - thinking: from the message that starts a turn to that turn's `result`
 *   record, without the time that is acting or a pause.
 * - idle: outside of a turn, and during a `system/api_retry` record's delay.
 * - waiting: a request to the user is open. Boss stores this itself.
 *
 * Assumption: these records carry no time that Boss can rely on, so Boss notes
 * when each one arrives. A reader that falls behind would draw blocks too late.
 *
 * Assumption: during a step, Ratchet's run owns that stream and not Boss.
 * Ratchet's log has a time for every tool call, result and gate, but it says
 * that the log's format is not a contract and that other programs read the run's
 * summary, which has no times. The graph of a step therefore needs an addition
 * to what Ratchet reports. A gate that Ratchet runs would count as acting.
 */
export type ActivityState = "acting" | "thinking" | "idle" | "waiting";

export interface Stretch {
  readonly from: Time;
  readonly to: Time;
  readonly state: ActivityState;
  /** The calls of a stretch of acting. More than one means that they overlapped. */
  readonly actions: readonly Action[];
  /** Why nothing ran, when that is known. */
  readonly why?: string;
}

interface Range {
  readonly from: Time;
  readonly to: Time;
}

/** Everything that the state of an agent at any time is worked out from. */
export interface History {
  /** When the task began. Before it there is nothing to draw, which is not the same as idle. */
  readonly started?: Time;
  readonly actions: readonly Action[];
  /** When a model had the turn. */
  readonly turns: readonly Range[];
  readonly pauses: readonly Pause[];
  /** Waits for the user that are over. */
  readonly waits: readonly Range[];
  /** When the open request was made. Nothing after it is drawn. */
  readonly waiting?: Time | undefined;
}

const stop = (a: Action, now: Time): Time => (a.running === true ? now : a.at + (a.seconds ?? 1));

function stepTurns(step: Step, now: Time): readonly Range[] {
  return step.attempts.map((a) => ({ from: a.start, to: a.end ?? now }));
}

/** Waits for the user that ended when the user wrote. */
function waitsOf(task: Task, turns: readonly Range[]): readonly Range[] {
  return task.items.flatMap((i) => {
    // A message that waited for the agent did not make the agent wait.
    if (i.kind !== "you" || (i.delivered?.startsWith("Delivered at") === true && i.since === undefined) || i.delivered === "waiting") {
      return [];
    }
    const before = Math.max(0, ...turns.map((t) => t.to).filter((t) => t <= i.at));
    const from = i.since ?? before;
    return from === 0 || turns.some((t) => t.from < i.at && t.to > i.at) ? [] : [{ from, to: i.at }];
  });
}

export function historyOf(task: Task, now: Time): History {
  const turns: Range[] = [
    ...task.steps.flatMap((s) => stepTurns(s, now)),
    ...task.items.flatMap((i) => (i.kind === "agent" && i.turn !== undefined ? [{ from: i.at - i.turn.seconds, to: i.at }] : [])),
    ...(task.request === undefined && task.turnSince !== undefined ? [{ from: task.turnSince, to: now }] : []),
  ];
  const seen = new Set<string>();
  const actions = [...task.steps.flatMap((s) => s.attempts.flatMap((a) => a.actions)), ...task.items.flatMap((i) => (i.kind === "activity" ? i.actions : []))]
    .filter((a) => {
      const key = `${a.at} ${a.kind} ${a.target}`;
      return seen.has(key) ? false : seen.add(key);
    })
    .sort((a, b) => a.at - b.at);
  return { started: task.started, actions, turns, pauses: task.pauses ?? [], waits: waitsOf(task, turns), waiting: task.request?.since };
}

/** How long a task has waited for the user, with the open request. */
export function waited(task: Task, now: Time): number {
  const { waits, waiting } = historyOf(task, now);
  const all = [...waits, ...(waiting === undefined ? [] : [{ from: waiting, to: now }])].sort((a, b) => a.from - b.from);
  let total = 0;
  let end = 0;
  for (const w of all) {
    total += Math.max(0, w.to - Math.max(end, w.from));
    end = Math.max(end, w.to);
  }
  return total;
}

/**
 * The state at every moment from `from` to `to`, without gaps. Calls that
 * overlap are one stretch, because the agent is acting for as long as any of
 * them runs. Calls that follow each other stay separate.
 */
export function stretches(h: History, from: Time, to: Time): readonly Stretch[] {
  const last = Math.min(to, h.waiting ?? to);
  const first = Math.max(from, h.started ?? from);
  const groups: { from: Time; to: Time; actions: Action[] }[] = [];
  for (const a of h.actions) {
    const end = Math.min(last, stop(a, to));
    if (end <= from || a.at >= last) {
      continue;
    }
    const group = groups.at(-1);
    if (group !== undefined && a.at < group.to) {
      group.actions.push(a);
      group.to = Math.max(group.to, end);
    } else {
      groups.push({ from: Math.max(from, a.at), to: end, actions: [a] });
    }
  }
  const out: Stretch[] = [];
  const quiet = (start: Time, end: Time) => {
    const inside = (t: Time) => t > start && t < end;
    const edges = [...h.turns, ...h.pauses, ...h.waits].flatMap((r) => [r.from, r.to]).filter(inside);
    const cuts = [...new Set([start, ...edges, end])].sort((a, b) => a - b);
    for (const [i, a] of cuts.slice(0, -1).entries()) {
      const b = cuts[i + 1] ?? end;
      const middle = (a + b) / 2;
      const holds = (r: Range) => r.from <= middle && r.to > middle;
      const pause = h.pauses.find(holds);
      const thinking = pause === undefined && h.turns.some(holds);
      const why = thinking ? undefined : (pause?.why ?? (h.waits.some(holds) ? "Waited for you" : undefined));
      const before = out.at(-1);
      const state = thinking ? "thinking" : "idle";
      if (before !== undefined && before.to === a && before.state === state && before.why === why) {
        out[out.length - 1] = { ...before, to: b };
      } else {
        out.push({ from: a, to: b, state, actions: [], ...(why === undefined ? {} : { why }) });
      }
    }
  };
  let t = first;
  for (const g of groups) {
    if (g.from > t) {
      quiet(t, g.from);
    }
    out.push({ ...g, state: "acting" });
    t = Math.max(t, g.to);
  }
  if (last > t) {
    quiet(t, last);
  }
  if (h.waiting !== undefined && h.waiting < to) {
    out.push({ from: Math.max(from, h.waiting), to, state: "waiting", actions: [] });
  }
  return out;
}

/** How long each state lasted, in seconds. */
export function totals(list: readonly Stretch[]): Readonly<Record<ActivityState, number>> {
  const sum = { acting: 0, thinking: 0, idle: 0, waiting: 0 };
  for (const s of list) {
    sum[s.state] += s.to - s.from;
  }
  return sum;
}

/**
 * The totals in words that add up to the time beside them. Cutting each one to
 * whole minutes would lose up to two of them, so the minutes that are left go to
 * the states that were cut the most. A short stretch has its seconds as well.
 */
export function shares(sum: Readonly<Record<ActivityState, number>>): Readonly<Record<ActivityState, string>> {
  const states = ["acting", "thinking", "idle", "waiting"] as const;
  const whole = { acting: Math.round(sum.acting), thinking: Math.round(sum.thinking), idle: Math.round(sum.idle), waiting: Math.round(sum.waiting) };
  const total = states.reduce((t, s) => t + whole[s], 0);
  const out = { acting: "0 s", thinking: "0 s", idle: "0 s", waiting: "0 s" };
  if (total < 300) {
    for (const s of states) {
      const rest = whole[s] % 60;
      out[s] = whole[s] < 60 ? span(whole[s]) : `${span(whole[s])}${rest === 0 ? "" : `\u00a0${span(rest)}`}`;
    }
    return out;
  }
  const long = states.filter((s) => whole[s] >= 60);
  for (const s of states) {
    out[s] = span(whole[s]);
  }
  let left = Math.floor(long.reduce((t, s) => t + whole[s], 0) / 60) - long.reduce((t, s) => t + Math.floor(whole[s] / 60), 0);
  for (const s of [...long].sort((a, b) => (whole[b] % 60) - (whole[a] % 60))) {
    if (left > 0) {
      out[s] = span((Math.floor(whole[s] / 60) + 1) * 60);
      left -= 1;
    }
  }
  return out;
}
