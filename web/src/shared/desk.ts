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

interface Mine {
  readonly draft: string;
  readonly sent: readonly { readonly text: string; readonly at: Time; readonly waits: boolean }[];
  readonly answer?: { readonly text: string; readonly at: Time };
  /** The user stopped the step to have a waiting message read. */
  readonly stopped?: Time;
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

/** The task as it is `t` seconds after the page opened, with what the user did on it. */
function at(task: Task, t: number, base: Time, mine: Mine, still: boolean): Task {
  const script = task.script;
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
  if (mine.answer !== undefined && task.making === undefined && result.request !== undefined) {
    const { request, ...rest } = result;
    const since = mine.answer.at;
    result = {
      ...rest,
      state: "working",
      doing: request.kind === "code-review" ? "You are reviewing the changes in Eyeball" : "Continuing with your answer",
      steps: request.kind === "code-review" ? result.steps : withLast(result.steps, (last) => [last, { start: since, actions: [] }]),
      items: [...result.items, { kind: "you", at: since, since: request.since, text: mine.answer.text, delivered: request.then }],
      turnSince: since,
    };
  }
  if (mine.stopped !== undefined) {
    const when = mine.stopped;
    result = {
      ...result,
      doing: "The build agent is reading your message",
      steps: withLast(result.steps, (last) => [{ ...last, end: when, ended: "You stopped the attempt", actions: last.actions.map((a) => (a.running === true ? { ...a, running: false, seconds: when - a.at, result: "stopped by you" } : a)) }]),
      items: result.items.map((i) => (i.kind === "you" && i.delivered === "waiting" ? { ...i, delivered: `Delivered at ${clock(when)}, after you stopped the step.` } : i)),
    };
  }
  const waitsNow = result.making !== undefined || result.hold !== undefined || (mine.stopped === undefined && running(result));
  return {
    ...result,
    items: [
      ...result.items,
      ...mine.sent.map((m): Item => ({ kind: "you", at: m.at, text: m.text, delivered: m.waits && waitsNow ? "waiting" : `Delivered at ${clock(mine.stopped ?? m.at)}` })),
    ],
  };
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
        change({ draft: "", sent: [...own.sent, { text: own.draft.trim(), at: now, waits: running(current) || current.making !== undefined || current.hold !== undefined }] });
      }
    },
    answer: (text) => {
      change({ answer: { text, at: now } });
    },
    stop: () => {
      change({ stopped: now });
    },
  };
}

/** What waits for the user, the longest wait first. */
export function waitingForYou(tasks: readonly Task[]): readonly Task[] {
  return tasks.filter((task) => task.request !== undefined).sort((a, b) => (a.request?.since ?? 0) - (b.request?.since ?? 0));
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
