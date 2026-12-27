// The invented data for the parts of the page that the first mockups left out.
// It goes on from the same Friday.

import { crewAt } from "./crew.js";
import { at, cost, money } from "./format.js";
import { mainNow, mainTask } from "./main.js";
import { defaults, worldAt } from "./places.js";
import type { Device, LocalSteps, PlanFile, Project, Repository, World } from "./places.js";
import { trace } from "./trace.js";
import type { Item, Step, Task, Time } from "./types.js";

const stepOf = (task: Task, n: number): Step => {
  const step = task.steps[n - 1];
  if (step === undefined) {
    throw new Error(`the story has no step ${n}`);
  }
  return step;
};

/** The work up to a time, with nothing left running. */
function until(items: readonly Item[], end: Time): readonly Item[] {
  return items.flatMap((i): readonly Item[] => {
    if (i.at >= end || (i.kind === "you" && i.delivered === "waiting")) {
      return [];
    }
    if (i.kind !== "activity") {
      return [i];
    }
    const actions = i.actions.filter((a) => a.at < end).map((a) => (a.running === true ? { ...a, running: false, seconds: end - a.at } : a));
    return [{ ...i, actions, seconds: Math.min(i.seconds, end - i.at) }];
  });
}

/** The card payments task, with the user's stop in the middle of step 4. */
export function pausedTask(): Task {
  const { script: _script, turnSince: _turn, ...task } = mainTask("working");
  const when = at("14:04");
  return {
    ...task,
    state: "paused",
    stopped: when,
    doing: "You stopped it at 14:04",
    steps: task.steps.map((s) =>
      s.n !== 4
        ? s
        : { ...s, attempts: s.attempts.map((a) => (a.end !== undefined ? a : { ...a, end: when, ended: "You stopped the task", actions: a.actions.filter((x) => x.at < when).map((x) => (x.running === true ? { ...x, running: false, seconds: when - x.at, result: "stopped by you" } : x)) })) },
    ),
    items: [...until(task.items, when), { kind: "session", at: when, title: "You stopped the task", why: "Nothing runs until you continue it." }],
  };
}

export const endedNow = at("17:45");

/** The card payments task after it has landed and its last step has closed. */
export function endedTask(): Task {
  const { request: _request, live: _live, ...task } = mainTask("review");
  const landed = at("17:20");
  const closed = at("17:31");
  return {
    ...task,
    state: "done",
    ended: { at: closed, words: "Ended" },
    steps: task.steps.map((s) =>
      s.n !== 7
        ? s
        : {
            ...s,
            closed,
            todos: s.todos.map((t) => ({ ...t, state: "done" })),
            attempts: [{ start: at("17:21"), end: at("17:28"), ended: "The gate passed", cost: 0.38, actions: trace(at("17:21"), at("17:28"), 12, 5, ["cmd/payouts/main.go"]) }],
            summary: "The matching ran over October and November, and both totals agree with the bank's statements.",
          },
    ),
    stages: task.stages.map((s) => ({ ...s, state: "done", detail: s.title === "Landing" ? "harbor-api was merged into main, and the pull request for harbor-web was merged" : s.title === "Your review in Eyeball" ? "You approved both reviews" : s.detail })),
    items: [
      ...task.items,
      { kind: "session", at: at("17:02"), title: "You approved both reviews", why: "Boss ran the gates again and started to land the changes." },
      { kind: "session", at: landed, title: "The work landed", why: "Boss merged harbor-api into main. You merged the pull request for harbor-web on GitHub." },
      { kind: "you", at: at("17:30"), since: at("17:28"), text: "Both totals agree with the paper statements in the office: yes", delivered: "You confirmed step 7." },
      { kind: "step", at: closed, n: 7, text: "closed", detail: "7 min, then 2 min waiting for you. The gate passed." },
      { kind: "session", at: closed, title: "The task ended", why: "Boss removed the workspace. The plan and the branch stay." },
    ],
  };
}

/** The card payments task at its cost limit, after the first attempt at step 4. */
export function limitTask(): Task {
  const { script: _script, turnSince: _turn, ...task } = mainTask("working");
  const when = at("13:57");
  const stopped: Task = {
    ...task,
    state: "needs-user",
    steps: task.steps.map((s) => (s.n !== 4 ? s : { ...s, attempts: s.attempts.slice(0, 1) })),
    items: until(task.items, when),
    live: { output: [] },
    context: { used: 96, of: 200, fresh: 160 },
  };
  const spent = cost(stopped);
  const limit = Math.floor(spent);
  return {
    ...stopped,
    limit,
    request: {
      id: "limit",
      kind: "limit",
      from: "Boss",
      since: when,
      ask: "Raise the cost limit to continue this task?",
      short: "The task reached its cost limit",
      facts: [
        { name: "Cost so far", value: money(spent) },
        { name: "Cost limit", value: money(limit) },
        { name: "Was going to start", value: `Attempt 2 of step 4, ${stepOf(stopped, 4).title}` },
      ],
      amount: { label: "New cost limit", start: (spent + Number(defaults.buildLimit)).toFixed(2), above: spent },
      action: "Raise the limit",
      other: "Stop the task",
      then: "The run continues with attempt 2 of step 4.",
    },
  };
}

export const changedNow = at("15:41");

/** Step 5 waits for an ack, and its gate has passed again since the card that the user answered. */
export function changedTask(): Task {
  const review = mainTask("review");
  const working = mainTask("working");
  const { live: _live, ...task } = review;
  const passed = at("15:36");
  const step5 = stepOf(review, 5);
  const { closed: _closed, ...open } = step5;
  return {
    ...task,
    state: "needs-user",
    steps: [...review.steps.slice(0, 4), open, stepOf(working, 6), stepOf(working, 7)],
    stages: working.stages,
    items: [
      ...review.items.filter((i) => i.at < at("15:25")),
      { kind: "you", at: at("15:27"), text: "does the unmatched tab fit on a phone?", delivered: "Delivered at 15:27" },
      {
        kind: "agent",
        at: passed,
        who: "Build agent",
        turn: { model: "opus-5-5", effort: "high", seconds: 510, cost: 0.62, actions: 11 },
        blocks: ["It didn't. The amount column was wider than the screen. I changed [[src/payments/UnmatchedTab.tsx]] so that the columns stack on a phone, committed the change, and ran the gates of step 5 again. Both passed."],
      },
    ],
    talkCost: 1.86,
    context: { used: 71, of: 200, fresh: 160 },
    request: {
      id: "ack-unmatched",
      kind: "ack",
      from: "Step 5",
      since: passed,
      ask: "Does the Unmatched tab look like the mockup you approved?",
      short: "Step 5 waits for your confirmation",
      changed: "This card has changed since you answered, so Boss didn't use your answer. The gates of step 5 passed again after a new commit in harbor-web. Check the tab again before you confirm.",
      sends: "The build agent gets your answer, and step 5 stays open.",
      kept: "the columns are still tight. can the note go below the amount?",
      facts: [
        { name: "You confirm", value: "The Unmatched tab looks like the mockup you approved" },
        { name: "Gates passed", value: "15:36, after a new commit in harbor-web" },
      ],
      action: "Confirm",
      write: "Or say what is wrong",
      then: "Your confirmation closes step 5, and the run goes on.",
    },
  };
}

/** A world with one task in the place of the one with the same id. */
export function worldWith(task: Task, now: Time): World {
  const world = worldAt("working", now);
  return { ...world, tasks: world.tasks.map((t) => (t.id === task.id ? task : t)) };
}

export const crewWith = (task: Task): readonly Task[] => crewAt("working").map((t) => (t.id === task.id ? task : t));

/** A repository that holds its own plans. */
export const sensorsRepository: Repository = {
  name: "dock-sensors",
  remote: "https://github.com/saltmarsh-example/dock-sensors.git",
  about: "The firmware and the server for the sensors on the docks",
  holds: "both",
  folder: "specs",
  land: "pull_request",
  target: "",
  clone: { kind: "ready", branch: "main", fetched: "3 min ago", size: "12 MB" },
};

export const sensors: Project = { name: "dock-sensors", home: "dock-sensors", code: ["dock-sensors"], branch: "", ideas: ["Send a warning when a sensor's battery is low"] };

const plan = (p: Pick<PlanFile, "file" | "project" | "title" | "name" | "priority" | "repos" | "goal" | "steps">): PlanFile => ({ state: "approved", since: "You approved the plan on Monday", ...p });

export const sensorPlans: readonly PlanFile[] = [
  plan({
    file: "water-level.md",
    project: "dock-sensors",
    title: "Report the water level at each dock",
    name: "Water level",
    priority: "P1",
    repos: ["dock-sensors"],
    goal: ["The dock hands check the water level by eye. Each dock has a sensor whose readings nothing collects."],
    steps: [
      { title: "Read the sensor", todos: ["Read one value each minute", "Leave out values that the sensor marks as bad"], gate: "make test" },
      { title: "Send the readings to the server", todos: ["Keep the readings while the network is down"], gate: "make check" },
    ],
  }),
  plan({
    file: "pump-alarm.md",
    project: "dock-sensors",
    title: "Warn when a bilge pump runs for an hour",
    name: "Pump alarm",
    priority: "P2",
    repos: ["dock-sensors"],
    goal: ["A pump that runs for an hour is a sign of a leak."],
    steps: [{ title: "Watch the pump's power", todos: ["Warn once for each hour of running"], gate: "make check" }],
  }),
];

/** A project that was pushed from another machine, so this one does not know its code. */
export const boatYard: Project = { name: "boat-yard", home: "specs", code: [], branch: "", ideas: ["Print a tag for each cradle"] };

export const boatPlans: readonly PlanFile[] = [
  plan({
    file: "haul-out.md",
    project: "boat-yard",
    title: "Schedule the boats that come out of the water for winter",
    name: "Haul-out",
    priority: "P1",
    repos: ["harbor-web"],
    goal: ["The yard takes boats out of the water in October, and the owners call to ask for a day."],
    steps: [
      { title: "Show the free days", todos: ["Leave out days with a high wind forecast"], gate: "npm test" },
      { title: "Let the office book a day", todos: ["Refuse a day that is full"], gate: "make check" },
    ],
  }),
];

/** What the user asked of the assistant, and what Boss did with the files after the turn (ASST-3). */
export const assistantChanges: readonly Item[] = [
  { kind: "you", at: at("14:12"), text: "add an idea: email the berth list to the harbor master. make meter readings P1, and take the ack out of the berth list plan" },
  {
    kind: "agent",
    at: at("14:12:40"),
    who: "Assistant",
    turn: { model: "sonnet-5-6", effort: "medium", seconds: 38, cost: 0.08, actions: 6 },
    blocks: ["I added the idea, set meter readings to P1, and removed the confirmation from step 2 of the berth list plan."],
  },
  {
    kind: "changes",
    at: at("14:12:41"),
    title: "Boss saved 2 files",
    why: "The commit is “Update the queue of harbor-ledger”, and it is pushed to specs.",
    files: [
      { path: "harbor-ledger/TODO.md", words: "1 line added", diff: "@@ -4,0 +5 @@\n+- Email the berth list to the harbor master" },
      { path: "harbor-ledger/meter-readings.md", words: "The priority changed", diff: "@@ -3 +3 @@\n-priority: P2\n+priority: P1" },
    ],
  },
  {
    kind: "changes",
    at: at("14:12:42"),
    title: "Boss put back 1 file",
    why: "An assistant can change only the priority of a plan. This change needs a draft. The assistant is told with your next message.",
    restored: true,
    files: [{ path: "harbor-ledger/berth-list.md", words: "1 line removed, and put back", diff: "@@ -21,2 +21 @@\n gate: npm test -- berth-list\n-ack: The printed list can be read at arm's length" }],
  },
];

export const devices: readonly Device[] = [
  { name: "Safari on an iPhone", accepted: "Today at 13:42" },
  { name: "Chrome on a Linux computer", accepted: "Today at 12:05", error: "The push service answered with error 503 at 14:19. Boss tried 3 times and then stopped." },
  { name: "Firefox on a Windows laptop", accepted: "3 weeks ago", error: "The push service says that this device is gone, so Boss sends nothing more to it.", gone: true },
];

export const brokenSettings = {
  path: "~/.config/boss/settings.json",
  error: 'settings.json: unknown key "limits.agent". The key for the limit on agents is "limits.agents".',
} as const;

export const unreadable = [{ id: "berth-photos", error: "record.json: unexpected end of JSON input" }] as const;

export const localSteps: LocalSteps = { executor: "local", model: "local-coder-32b", host: "http://harbor-desk:8080" };

/** The time of the question about step 4, for the mockups of an answer that got lost. */
export const lostNow = mainNow.question;
