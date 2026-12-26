import { draft } from "./draft.js";
import { at } from "./format.js";
import { mainNow, mainTask } from "./main.js";
import type { MainStage } from "./main.js";
import { labels, prices, scans, search, stops } from "./others.js";
import { trace } from "./trace.js";
import type { Item, Step, Task, Time } from "./types.js";

const ended = (item: Item): Item => (item.kind === "activity" ? { ...item, actions: item.actions.map((a) => (a.running === true ? { ...a, running: false, seconds: a.seconds ?? 20 } : a)) } : item);

/** The same task later, still in the step that is open now. */
function on(task: Task, now: Time, from: Time): Task {
  const { script: _script, request: _request, ...rest } = task;
  const n = Math.round((now - from) / 45);
  const files = task.steps.flatMap((s) => (s.files ?? []).map((f) => f.path));
  const more = trace(from, now, n, n + task.id.length, files.length > 0 ? files : ["docs/plan.md"]);
  // The task went on because the user answered. The answer that the agent recommends stands for it.
  const answer: readonly Item[] =
    task.request === undefined
      ? []
      : [{ kind: "you", at: from, since: task.request.since, text: task.request.choices?.find((c) => c.recommended === true)?.label ?? task.request.action, delivered: task.request.then }];
  const open = task.steps.some((s) => s.closed === undefined && s.attempts.length > 0);
  return {
    ...rest,
    state: "working",
    steps: task.steps.map((s) => {
      const last = s.attempts.at(-1);
      if (s.closed !== undefined || last === undefined) {
        return s;
      }
      return last.end === undefined
        ? { ...s, attempts: [...s.attempts.slice(0, -1), { ...last, actions: [...last.actions, ...more] }] }
        : { ...s, attempts: [...s.attempts, { start: from, actions: more }] };
    }),
    // What ran when the mockup of 14:06 opened has ended since.
    items: open ? [...task.items, ...answer] : [...task.items.map(ended), ...answer, { kind: "activity", at: from, actions: more, seconds: now - from }],
  };
}

/** The same task later, with the open step closed and the next one started. */
function past(task: Task, closed: Time, now: Time): Task {
  const at = task.steps.findIndex((s) => s.closed === undefined);
  const steps = task.steps.map((s, i): Step => {
    if (i === at) {
      const last = s.attempts.at(-1);
      return { ...s, todos: s.todos.map((t) => ({ ...t, state: "done" })), attempts: last === undefined ? [] : [...s.attempts.slice(0, -1), { ...last, end: last.end ?? closed, cost: last.cost ?? 0.8 }], closed };
    }
    return i === at + 1 ? { ...s, attempts: [{ start: closed, actions: [] }] } : s;
  });
  return on({ ...task, steps, turnSince: closed }, now, closed + 40);
}

/** Every task at one of the four times of the main build. */
export function crewAt(stage: MainStage): readonly Task[] {
  const now = mainNow[stage];
  const main = mainTask(stage);
  switch (stage) {
    case "working":
      return [main, stops, scans, prices, labels, draft, search];
    case "question":
      return [main, stops, scans, prices, on(labels, now, at("14:09")), on(draft, now, at("14:22")), on(search, now, at("14:07"))];
    case "next":
      return [main, on(stops, now, at("14:36")), scans, prices, past(labels, at("14:41"), now), on(draft, now, at("14:47"))];
    case "review":
      return [main, past(stops, at("16:09"), now), past(labels, at("16:18"), now)];
  }
}
