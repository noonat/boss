import { useEffect, useMemo, useState } from "react";

import { clock, historyOf } from "../story/index.js";
import type { Action, Attempt, Item, Making, Step, Task, Time } from "../story/index.js";

/** Seconds since the mockup was opened. */
function useSeconds(): number {
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => {
      setT((n) => n + 1);
    }, 1000);
    return () => {
      window.clearInterval(id);
    };
  }, []);
  return t;
}

/** The device asks for less motion. Text then appears whole, and not word by word. */
export function useStill(): boolean {
  const [still, setStill] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => {
      setStill(query.matches);
    };
    read();
    query.addEventListener("change", read);
    return () => {
      query.removeEventListener("change", read);
    };
  }, []);
  return still;
}

/** Turns true when the fonts are in. Text wraps differently before that, so a scroll position has to be set again. */
export function useFontsReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    void document.fonts.ready.then(() => {
      if (live) {
        setReady(true);
      }
    });
    return () => {
      live = false;
    };
  }, []);
  return ready;
}

interface Halt {
  readonly at: Time;
  readonly continued?: Time;
}

interface Mine {
  readonly draft: string;
  readonly sent: readonly { readonly text: string; readonly at: Time; readonly waits: boolean }[];
  readonly answer?: { readonly text: string; readonly at: Time };
  /** The user stopped the step to have a waiting message read. */
  readonly stopped?: Time;
  /** The waiting message that is being changed. The agent does not get it (CONV-1). */
  readonly held?: string | undefined;
  /** Waiting messages that were changed, and those that were removed. */
  readonly rewritten?: Readonly<Record<string, string>>;
  readonly removed?: readonly string[];
  /** Each time that the user stopped the task here, and when it was continued after that. */
  readonly halts?: readonly Halt[];
  /** The user continued a task that was paused when the page opened. */
  readonly resumed?: Time | undefined;
}

const nothing: Mine = { draft: "", sent: [] };

const wordsPerSecond = 7;

function said(text: string, seconds: number, still: boolean): string {
  if (still) {
    return text;
  }
  const words = text.split(/(?<=\s)/);
  return words.slice(0, Math.max(1, Math.floor(seconds * wordsPerSecond))).join("");
}

function withLast(steps: readonly Step[], change: (last: Attempt) => readonly Attempt[]): readonly Step[] {
  return steps.map((step) => {
    const last = step.attempts.at(-1);
    return step.closed !== undefined || last === undefined ? step : { ...step, attempts: [...step.attempts.slice(0, -1), ...change(last)] };
  });
}

/** Whether a run is working a step, which takes no messages until it stops. */
export function running(task: Task): boolean {
  return task.state === "working" && task.steps.some((s) => s.closed === undefined && s.attempts.length > 0 && s.attempts.at(-1)?.end === undefined);
}

/** How long all of a workspace takes: a fetch for each repository, and then the setup commands. */
export function wholeOf(making: Making): number {
  return making.repos.reduce((sum, r) => sum + r.fetch + (r.setup?.seconds ?? 0), 0);
}

/** How long the draft agent of the mockup reads before it names a task, in seconds. */
const namingTakes = 14;

/** A task whose workspace is being created. The agent starts when it is complete. */
function creating(task: Task, making: Making, t: number, base: Time, mine: Mine): Task {
  const { making: _making, request: _request, doing: _doing, ...rest } = task;
  const { failed, began, ...parts } = making;
  if (failed !== undefined && mine.answer === undefined) {
    return task;
  }
  const again: readonly Item[] = failed === undefined || mine.answer === undefined ? [] : [{ kind: "you", at: mine.answer.at, text: mine.answer.text }];
  const start = mine.answer?.at ?? base;
  const gone = failed !== undefined ? base + t - start : making.from + (began === undefined ? t : (Date.now() - began) / 1000);
  const whole = wholeOf(making);
  if (gone < whole) {
    return { ...rest, state: "working", started: base + t - gone, doing: "Creating the workspace", making: { ...parts, from: gone }, items: [...task.items, ...again] };
  }
  const ready = base + t - (gone - whole);
  const { named } = task;
  const knows = named !== undefined && gone - whole > namingTakes;
  const repos = making.repos.map((r) => r.name);
  const listed = repos.length < 2 ? repos.join("") : `${repos.slice(0, -1).join(", ")}${repos.length > 2 ? "," : ""} and ${repos.at(-1) ?? ""}`;
  return {
    ...rest,
    ...(knows ? { ...named, provisional: false } : {}),
    state: "working",
    turnSince: ready,
    ...(task.kind === "draft" ? { doing: "Reading the code" } : {}),
    steps: task.steps.map((s, i) => (i === 0 ? { ...s, attempts: [{ start: ready, actions: [] }] } : s)),
    items: [...task.items, ...again, { kind: "session", at: ready, title: task.kind === "draft" ? "The draft agent started" : "The build agent started", why: `The workspace contains ${listed}.` }, ...(knows ? [{ kind: "session" as const, at: ready + namingTakes, title: `The draft agent named the task ${named.name}`, why: `The task had the provisional name “${task.name}” before. The workspace keeps the name ${task.id}.` }] : [])],
  };
}

/** The task after a stop (TASK-13). Nothing runs, and no card asks for anything. */
export function halted(task: Task, when: Time): Task {
  const { request: _request, turnSince: _turn, script: _script, hold: _hold, live: _live, ...rest } = task;
  return {
    ...rest,
    state: "paused",
    stopped: when,
    doing: `You stopped it at ${clock(when)}`,
    steps: withLast(task.steps, (last) => [last.end !== undefined ? last : { ...last, end: when, ended: "You stopped the task", actions: last.actions.map((a) => (a.running === true ? { ...a, running: false, seconds: when - a.at, result: "stopped by you" } : a)) }]),
    items: [...task.items.map((i): Item => (i.kind === "agent" ? { ...i, streaming: false } : i)), { kind: "session", at: when, title: "You stopped the task", why: "Nothing runs until you continue it." }],
  };
}

/**
 * The stopped task after it was continued. A task that waited to start waits
 * again, and a card that was open comes back, because its reason still holds.
 * A step that was running starts a new attempt.
 */
export function continued(before: Task, stopped: Task, when: Time): Task {
  const { stopped: _stopped, doing: _doing, ...rest } = stopped;
  const note = (why: string): readonly Item[] => [...stopped.items, { kind: "session", at: when, title: "You continued the task", why }];
  if (before.hold !== undefined) {
    return { ...rest, state: before.state, hold: before.hold, ...(before.doing === undefined ? {} : { doing: before.doing }), items: note("It waits to start again.") };
  }
  if (before.request !== undefined) {
    return { ...rest, state: before.state, request: before.request, ...(before.doing === undefined ? {} : { doing: before.doing }), items: note("The question is still open.") };
  }
  const again = before.steps.some((s) => s.closed === undefined && s.attempts.length > 0);
  return {
    ...rest,
    state: "working",
    doing: again ? "Starting again" : "Continuing",
    turnSince: when,
    steps: withLast(stopped.steps, (last) => [last, { start: when, actions: [] }]),
    items: note(again ? "The same step starts again, in a new session." : "The agent goes on, in a new session."),
  };
}

/** The task as it is `t` seconds after the page opened, with what the user did on it. */
function at(task: Task, t: number, base: Time, mine: Mine, still: boolean): Task {
  const script = task.script;
  // What the script would have done after a stop does not happen.
  const first = mine.halts?.[0];
  if (first !== undefined) {
    t = Math.min(t, first.at - base);
  }
  let result = task.making === undefined ? task : creating(task, task.making, t, base, mine);
  if (script !== undefined) {
    const arrived = script.actions.filter((a) => a.after <= t);
    const actions: Action[] = [];
    let endsFirst: (typeof arrived)[number]["ends"];
    let endsFirstAt = base;
    for (const [i, entry] of arrived.entries()) {
      if (entry.ends !== undefined) {
        const last = actions.at(-1);
        if (last === undefined) {
          endsFirst = entry.ends;
          endsFirstAt = base + entry.after;
        } else {
          actions[actions.length - 1] = { ...last, running: false, ...entry.ends, seconds: entry.after - (arrived[i - 1]?.after ?? 0) };
        }
      }
      actions.push({ at: base + entry.after, seconds: 1, ...entry.action });
    }
    const arrival = script.arrives !== undefined && script.arrives.after <= t ? script.arrives : undefined;
    const steps = withLast(task.steps, (last) => {
      const before = last.actions.map((a, i) => (i === last.actions.length - 1 && endsFirst !== undefined && a.running === true ? { ...a, running: false, ...endsFirst, seconds: endsFirstAt - a.at } : a));
      return [{ ...last, actions: [...before, ...actions], ...(arrival === undefined ? {} : { end: base + arrival.after, ended: "The agent asked you a question" }) }];
    });
    const say = script.say;
    const spoken: Item[] = [];
    if (say !== undefined && t >= say.after) {
      const text = said(say.text, t - say.after, still);
      spoken.push({ kind: "agent", at: base + say.after, who: say.who, blocks: text.split("\n\n"), streaming: text.length < say.text.length });
    }
    if (actions.length > 0) {
      spoken.push({ kind: "activity", at: base, actions, seconds: t - (arrived[0]?.after ?? 0) + 1 });
    }
    const lines = (script.output ?? []).filter((o) => o.after <= t);
    const waits = task.items.filter((i) => i.kind === "you" && i.delivered === "waiting");
    result = {
      ...task,
      steps,
      items: [...task.items.filter((i) => !waits.includes(i)), ...spoken, ...waits],
      ...(task.live === undefined ? {} : { live: { ...task.live, output: [...task.live.output, ...lines.map((o) => o.line)], ...(lines.length === 0 ? {} : { lastLine: base + (lines.at(-1)?.after ?? 0) }) } }),
      ...(arrival === undefined ? {} : { state: "needs-user" as const, request: { ...arrival.request, since: base + arrival.after } }),
    };
  }
  if (mine.answer !== undefined && task.making === undefined && result.request?.amount !== undefined) {
    const { amount } = result.request;
    const limit = Number(/\$([0-9.]+)/.exec(mine.answer.text)?.[1] ?? amount.start);
    result = { ...result, limit };
  }
  if (mine.answer !== undefined && task.making === undefined && result.request !== undefined) {
    const { request, ...rest } = result;
    const since = mine.answer.at;
    result = {
      ...rest,
      state: "working",
      doing: request.kind === "code-review" ? "You are reviewing the changes in Eyeball" : "Continuing with your answer",
      steps: request.kind === "code-review" ? result.steps : withLast(result.steps, (last) => [last, { start: since, actions: [] }]),
      items: [...result.items, { kind: "you", at: since, since: request.since, text: mine.answer.text, delivered: mine.answer.text === request.action ? request.then : (request.sends ?? request.then) }],
      turnSince: since,
    };
  }
  if (mine.resumed !== undefined && result.state === "paused") {
    const when = mine.resumed;
    const { stopped: _stopped, ...rest } = result;
    result = {
      ...rest,
      state: "working",
      doing: "Starting again",
      turnSince: when,
      steps: withLast(result.steps, (last) => [last, { start: when, actions: [] }]),
      items: [...result.items, { kind: "session", at: when, title: "You continued the task", why: "The same step starts again, in a new session." }],
    };
  }
  // A step can be stopped before the task was, or after it was continued, and each is applied in its turn.
  const halt = (due: (h: Halt) => boolean) => {
    for (const h of (mine.halts ?? []).filter(due)) {
      const stoppedTask = halted(result, h.at);
      result = h.continued === undefined ? stoppedTask : continued(result, stoppedTask, h.continued);
    }
  };
  halt((h) => h.at < (mine.stopped ?? Infinity));
  if (mine.stopped !== undefined) {
    const when = mine.stopped;
    result = {
      ...result,
      doing: "The build agent is reading your message",
      steps: withLast(result.steps, (last) => [{ ...last, end: when, ended: "You stopped the attempt", actions: last.actions.map((a) => (a.running === true ? { ...a, running: false, seconds: when - a.at, result: "stopped by you" } : a)) }]),
      items: result.items.map((i) => (i.kind === "you" && i.delivered === "waiting" && `at-${i.at}` !== mine.held ? { ...i, delivered: `Delivered at ${clock(when)}, after you stopped the step.` } : i)),
    };
  }
  halt((h) => mine.stopped !== undefined && h.at >= mine.stopped);
  const waitsNow = result.state === "paused" || result.making !== undefined || result.hold !== undefined || result.request?.amount !== undefined || (mine.stopped === undefined && running(result));
  const items: readonly Item[] = [
    ...result.items.map((i): Item => (i.kind === "you" && i.delivered === "waiting" ? { ...i, id: `at-${i.at}` } : i)),
    ...mine.sent.map((m, n): Item => {
      const id = `sent-${n}`;
      return { kind: "you", id, at: m.at, text: m.text, delivered: m.waits && (waitsNow || mine.held === id) ? "waiting" : `Delivered at ${clock(mine.stopped ?? m.at)}` };
    }),
  ];
  return { ...result, items: edited(items, mine) };
}

/** The waiting messages as the user left them. */
function edited(items: readonly Item[], mine: Pick<Mine, "removed" | "rewritten">): readonly Item[] {
  return items.flatMap((i) => {
    if (i.kind !== "you" || i.id === undefined) {
      return [i];
    }
    if (mine.removed?.includes(i.id) === true) {
      return [];
    }
    const text = mine.rewritten?.[i.id];
    return [text === undefined ? i : { ...i, text }];
  });
}

export interface Desk {
  readonly now: Time;
  readonly tasks: readonly Task[];
  readonly selected: string;
  readonly current: Task;
  readonly select: (id: string) => void;
  readonly draft: string;
  readonly write: (text: string) => void;
  readonly send: () => void;
  readonly answer: (text: string) => void;
  readonly stop: () => void;
  /** The waiting message that is being changed. */
  readonly held: string | undefined;
  readonly hold: (id: string | undefined) => void;
  readonly rewrite: (id: string, text: string) => void;
  readonly remove: (id: string) => void;
  readonly pause: () => void;
  readonly resume: () => void;
}

/** Continues what the user stopped here, or else a task that was paused when the page opened. */
function carryOn(mine: Mine, now: Time): Partial<Mine> {
  const last = mine.halts?.at(-1);
  return last !== undefined && last.continued === undefined ? { halts: [...(mine.halts ?? []).slice(0, -1), { ...last, continued: now }] } : { resumed: now };
}

/** All tasks of one mockup, with a draft message and answers kept for each. */
export function useDesk(tasks: readonly Task[], base: Time, first: string, written = ""): Desk {
  const t = useSeconds();
  const still = useStill();
  const [selected, setSelected] = useState(first);
  const [mine, setMine] = useState<Readonly<Record<string, Mine>>>(() => (written === "" ? {} : { [first]: { ...nothing, draft: written } }));
  const now = base + t;
  const seen = useMemo(() => tasks.map((task) => at(task, t, base, mine[task.id] ?? nothing, still)), [tasks, t, base, mine, still]);
  const own = mine[selected] ?? nothing;
  const change = (next: Partial<Mine>) => {
    setMine((all) => ({ ...all, [selected]: { ...(all[selected] ?? nothing), ...next } }));
  };
  const current = seen.find((task) => task.id === selected) ?? seen[0];
  if (current === undefined) {
    throw new Error("a desk needs at least one task");
  }
  return {
    now,
    tasks: seen,
    selected,
    current,
    select: setSelected,
    draft: own.draft,
    write: (draft) => {
      change({ draft });
    },
    send: () => {
      if (own.draft.trim() !== "") {
        // A message of the user's continues a task that was stopped (TASK-13).
        change({ draft: "", sent: [...own.sent, { text: own.draft.trim(), at: now, waits: running(current) || current.making !== undefined || current.hold !== undefined || current.request?.amount !== undefined }], ...(current.state === "paused" ? carryOn(own, now) : {}) });
      }
    },
    answer: (text) => {
      change({ answer: { text, at: now } });
    },
    stop: () => {
      change({ stopped: now });
    },
    held: own.held,
    hold: (held) => {
      change({ held });
    },
    rewrite: (id, text) => {
      change({ held: undefined, rewritten: { ...own.rewritten, [id]: text } });
    },
    remove: (id) => {
      change({ held: undefined, removed: [...(own.removed ?? []), id] });
    },
    pause: () => {
      change({ halts: [...(own.halts ?? []), { at: now }] });
    },
    resume: () => {
      change(carryOn(own, now));
    },
  };
}

/** What waits for the user, the longest wait first. */
export function waitingForYou(tasks: readonly Task[]): readonly Task[] {
  return tasks.filter((task) => task.request !== undefined).sort((a, b) => (a.request?.since ?? 0) - (b.request?.since ?? 0));
}

/** What the user stopped. */
export function pausedNow(tasks: readonly Task[]): readonly Task[] {
  return tasks.filter((task) => task.state === "paused");
}

/** What was started and has to wait before an agent can work on it. */
export function heldBack(tasks: readonly Task[]): readonly Task[] {
  return tasks.filter((task) => task.hold !== undefined);
}

export function workingNow(tasks: readonly Task[]): readonly Task[] {
  return tasks.filter((task) => task.request === undefined && task.state === "working");
}

/** The time of the last thing that an agent did or said, or that its command printed. */
export function lastSeen(task: Task, now: Time): Time {
  const said = task.items.some((i) => i.kind === "agent" && i.streaming === true);
  return said ? now : historyOf(task, now).actions.reduce((latest, a) => Math.max(latest, a.at), Math.max(task.live?.lastLine ?? 0, task.turnSince ?? task.started));
}
