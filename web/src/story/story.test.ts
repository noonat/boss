import { describe, expect, it } from "vitest";

import { waitingForYou } from "../shared/desk.js";
import { cases, cost, crewAt, currentStep, endedTask, historyOf, limitTask, mainNow, pausedTask, shares, stepActions, stretches, totals, waited, worked, runnerModels, effortsOf, setupLine, at } from "./index.js";
import { continued, halted, running } from "../shared/desk.js";
import type { Item, Task } from "./index.js";

const stages = ["working", "question", "next", "review"] as const;

const main = (stage: (typeof stages)[number]): Task => {
  const task = crewAt(stage).find((t) => t.id === "main");
  if (task === undefined) {
    throw new Error("no main task");
  }
  return task;
};

const time = (item: Item) => item.at;

// A number that is on two screens is written once, or it is checked here.
describe.each(stages)("the story at %s", (stage) => {
  const now = mainNow[stage];

  it("has nothing later than now, and its messages in order", () => {
    for (const task of crewAt(stage)) {
      // A message that had to wait keeps the time it was written, and its place is where it was delivered.
      const times = task.items.filter((i) => !(i.kind === "you" && i.delivered !== undefined)).map(time);
      expect(times, task.id).toEqual([...times].sort((a, b) => a - b));
      expect(Math.max(0, ...times), task.id).toBeLessThanOrEqual(now);
      expect(Math.max(0, ...task.steps.flatMap(stepActions).map((a) => a.at)), task.id).toBeLessThanOrEqual(now);
    }
  });

  it("stays under each task's cost limit", () => {
    for (const task of crewAt(stage)) {
      expect(cost(task), task.id).toBeLessThan(task.limit);
    }
  });

  it("draws every call inside a turn, and nothing that overlaps by accident", () => {
    for (const task of crewAt(stage)) {
      const { actions, turns } = historyOf(task, now);
      for (const a of actions) {
        const end = a.running === true ? now : a.at + (a.seconds ?? 1);
        expect(turns.some((t) => a.at >= t.from - 1 && end <= t.to + 1), `${task.id}: ${a.kind} at ${a.at}, ${a.target}`).toBe(true);
      }
      for (const [i, a] of actions.entries()) {
        const next = actions[i + 1];
        if (next !== undefined && a.kind !== "subagent") {
          expect(a.at + (a.seconds ?? 1), `${task.id}: ${a.target}`).toBeLessThanOrEqual(next.at);
        }
      }
    }
  });

  it("fills every second of the graph once", () => {
    for (const task of crewAt(stage)) {
      const from = Math.max(now - 3600, task.started);
      const list = stretches(historyOf(task, now), from, now);
      const sum = totals(list);
      expect(sum.acting + sum.thinking + sum.idle + sum.waiting, task.id).toBeCloseTo(now - from);
      for (const [i, s] of list.entries()) {
        expect(s.from, task.id).toBe(list[i - 1]?.to ?? from);
      }
    }
  });

  it("has only one open step in each task", () => {
    for (const task of crewAt(stage)) {
      expect(task.steps.filter((s) => s.closed === undefined && s.attempts.length > 0).length, task.id).toBeLessThanOrEqual(1);
    }
  });
});

it("gives the same attempts and times in the plan as in the conversation", () => {
  const step = currentStep(main("working"));
  expect(step?.attempts.length).toBe(2);
  expect(step === undefined ? 0 : worked(step, mainNow.working)).toBe(23 * 60);
  const closed = main("next").steps[3];
  expect(closed === undefined ? 0 : worked(closed, mainNow.next)).toBe(55 * 60);
});

it("costs what the notes and the screens say", () => {
  expect(stages.map((stage) => cost(main(stage)).toFixed(2))).toEqual(["6.38", "8.29", "9.50", "17.06"]);
});

it("counts the tasks that need the user", () => {
  expect(waitingForYou(crewAt("working")).length).toBe(3);
  expect(waitingForYou(crewAt("review")).length).toBe(1);
});

it("has waited for the user for as long as nobody answered", () => {
  expect(stages.map((stage) => Math.round(waited(main(stage), mainNow[stage]) / 60))).toEqual([16, 28, 30, 50]);
  const draft = crewAt("working").find((t) => t.id === "draft");
  expect(draft === undefined ? 0 : Math.floor(waited(draft, mainNow.working) / 60)).toBe(40);
});

it("says totals that add up to the time of the step", () => {
  const minutes = (words: string) => Number(/(\d+)\smin/.exec(words)?.[1] ?? 0) * 60 + Number(/(\d+)\ss/.exec(words)?.[1] ?? 0);
  for (const stage of ["working", "question", "next"] as const) {
    const now = mainNow[stage];
    const task = main(stage);
    const step = currentStep(task);
    const said = shares(totals(stretches({ ...historyOf(task, now), started: step?.attempts[0]?.start ?? 0 }, step?.attempts[0]?.start ?? 0, task.request?.since ?? now)));
    expect(minutes(said.acting) + minutes(said.thinking) + minutes(said.idle), stage).toBe(step === undefined ? 0 : worked(step, now));
  }
});

it("shows each state in the history that is named after it", () => {
  const most = (title: string) => {
    const c = cases.find((one) => one.title === title);
    return c === undefined ? undefined : totals(stretches(c.history, c.from, c.now));
  };
  expect(most("One long command")?.acting).toBeGreaterThan(600);
  expect(most("Long thinking")?.thinking).toBeGreaterThan(700);
  expect(most("Idle")?.idle).toBeGreaterThanOrEqual(370);
  expect(most("Waiting for you")?.waiting).toBe(12 * 60);
});

it("reviews the files that the steps changed", () => {
  const { request, steps } = main("review");
  const files = steps.flatMap((s) => s.files ?? []);
  const web = files.filter((f) => f.path.startsWith("src/"));
  const api = files.filter((f) => !f.path.startsWith("src/"));
  const paths = (list: typeof files) => new Set(list.map((f) => f.path)).size;
  expect(request?.reviews?.map((r) => r.files)).toEqual([paths(api), paths(web)]);
});

describe("the parts that were added later", () => {
  it("has a task at its limit, which has cost more than the limit", () => {
    const task = limitTask();
    expect(cost(task)).toBeGreaterThanOrEqual(task.limit);
    expect(Number(task.request?.amount?.start)).toBeGreaterThan(cost(task));
  });

  it("runs nothing in a task that was stopped or has ended", () => {
    for (const task of [pausedTask(), endedTask()]) {
      const actions = [...task.steps.flatMap(stepActions), ...task.items.flatMap((i) => (i.kind === "activity" ? i.actions : []))];
      expect(actions.filter((a) => a.running === true)).toEqual([]);
      expect(task.steps.flatMap((s) => s.attempts).filter((a) => a.end === undefined)).toEqual([]);
      expect(task.request).toBeUndefined();
    }
  });

  it("closes every step of the ended task", () => {
    expect(endedTask().steps.filter((s) => s.closed === undefined)).toEqual([]);
  });
});

describe("a model that only the steps can use", () => {
  it("is not offered to the runner's agents, and has no effort level", () => {
    expect(runnerModels).not.toContain("haiku-4-5");
    expect(effortsOf("haiku-4-5")).toEqual([]);
    expect(setupLine({ model: "haiku-4-5", effort: "medium" })).toBe("haiku-4-5");
  });
});

describe("a task that was stopped and continued", () => {
  const before = crewAt("working")[0];
  if (before === undefined) {
    throw new Error("the story has no task");
  }
  const stopped = halted(before, at("14:10"));
  const again = continued(before, stopped, at("14:12"));

  it("keeps the closed attempt and starts the step again", () => {
    expect(running(stopped)).toBe(false);
    expect(running(again)).toBe(true);
    expect(again.steps[3]?.attempts).toHaveLength((before.steps[3]?.attempts.length ?? 0) + 1);
    expect(again.items.slice(-2).map((i) => (i.kind === "session" ? i.title : i.kind))).toEqual(["You stopped the task", "You continued the task"]);
  });

  it("can be stopped again", () => {
    expect(running(halted(again, at("14:13")))).toBe(false);
  });

  it("waits again when it had not started", () => {
    const held = { ...before, state: "queued" as const, hold: "Waiting for a slot.", steps: [] };
    const back = continued(held, halted(held, at("14:10")), at("14:12"));
    expect([back.state, back.hold]).toEqual(["queued", "Waiting for a slot."]);
  });
});
