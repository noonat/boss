import { at } from "./format.js";
import type { Item, Request, Task, Time } from "./types.js";

/** The session of a project's assistant. */
const session = { model: "sonnet-5-6", effort: "medium", context: { used: 44, of: 200, fresh: 160 } } as const;

const harbor: readonly Item[] = [
  { kind: "you", at: at("13:46"), text: "what should i start after card payments" },
  {
    kind: "agent",
    at: at("13:46:20"),
    who: "Assistant",
    turn: { model: "sonnet-5-6", effort: "medium", seconds: 21, cost: 0.06, actions: 9 },
    blocks: [
      "I would start with the berth list. The plan is approved and has 3 steps. It doesn't touch anything that card payments changes, so you can start it now without waiting.",
      "The meter readings plan has to wait for card payments, because both plans change how an invoice is closed. The plan already lists card payments under `depends_on`.",
    ],
  },
  { kind: "you", at: at("13:58"), text: "new idea: the harbor master should be able to close a berth for repairs" },
  {
    kind: "agent",
    at: at("13:58:15"),
    who: "Assistant",
    turn: { model: "sonnet-5-6", effort: "medium", seconds: 12, cost: 0.03, actions: 3 },
    blocks: ["I added the idea to the end of `TODO.md`.", "One problem will come up when you draft it: a berth currently has an owner or no owner, and there is no way to mark it as closed. The berth list plan leaves out closed berths, so that plan has the same problem."],
  },
];

const asked: readonly Item[] = [
  { kind: "you", at: at("14:30:40"), text: "does the tide plan still make sense without the paid service" },
  {
    kind: "activity",
    at: at("14:30:44"),
    seconds: 31,
    actions: [
      { at: at("14:30:44"), kind: "read", target: "harbor-ledger/tide-table.md", seconds: 1 },
      { at: at("14:30:47"), kind: "search", target: "tide", result: "2 matches", seconds: 1 },
      { at: at("14:30:52"), kind: "read", target: "src/berths/plan.tsx", seconds: 1 },
    ],
  },
];

const words = `Yes, but the plan can be smaller. It currently asks for the water level at each hour, which is only available from the paid service.

The office only needs to know which boats can't leave now. The times of high and low water are enough for that, and the hydrographic office publishes them for a year ahead as a free file.

The plan would then no longer need the step that fetches the tide table once a day. If you agree, I can start a draft that changes the plan. The plan stays parked until you approve the new version.`;

/** The assistant of a project, in the form of a task, so that it can be written to like one. */
export function assistantOf(project: string, now: Time, answering = false): Task {
  const items = project === "harbor-ledger" ? harbor.filter((i) => i.at < now) : [];
  return {
    id: `assistant ${project}`,
    project,
    title: project,
    name: project,
    kind: "draft",
    state: answering ? "working" : "done",
    started: now,
    steps: [],
    stages: [],
    items: answering ? [...items, ...asked] : items,
    ...session,
    talkCost: items.length === 0 ? 0 : 0.09,
    limit: 0,
    ...(answering ? { turnSince: at("14:30:40"), script: { actions: [], say: { after: 1, who: "Assistant", text: words } } } : {}),
    ...(items.length === 0 ? { context: { used: 0, of: 200, fresh: 160 } } : {}),
  };
}

/** The request of a task whose workspace could not be created. */
export function notMade(repo: string, git: string, since: Time): Request {
  return {
    id: "not-made",
    kind: "failure",
    from: "Boss",
    since,
    ask: "Boss could not create the workspace",
    short: "Boss could not create the workspace",
    why: [`Git could not fetch the repository ${repo}:`, { code: git, wraps: true }, "The machine could not connect to GitHub. This is a network problem and not a problem with your access, because the same address worked an hour ago. Boss has already deleted the unfinished workspace, so you can try again."],
    action: "Try again",
    other: "Remove the task",
    then: "No agent has started, so the task hasn't cost anything.",
  };
}
