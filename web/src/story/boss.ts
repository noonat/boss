import { at } from "./format.js";
import type { Item, Request } from "./types.js";

/** The session of Boss's assistant. */
export const bossSession = { model: "sonnet-5-6", effort: "low", context: { used: 31, of: 200, fresh: 160 } } as const;

/** What the turns of a conversation cost together. */
export function costOf(items: readonly Item[]): number {
  return items.reduce((total, i) => total + (i.kind === "agent" ? (i.turn?.cost ?? 0) : 0), 0);
}

/** The conversation with Boss's assistant. It answers only when it is written to. */
export const bossItems: readonly Item[] = [
  { kind: "you", at: at("14:02"), text: "whats going on" },
  {
    kind: "agent",
    at: at("14:02:20"),
    who: "Boss",
    turn: { model: "sonnet-5-6", effort: "low", seconds: 14, cost: 0.03, actions: 7 },
    blocks: [
      "Four agents are working, and three tasks are waiting for you.",
      {
        ordered: true,
        list: [
          "Supplier prices failed the same test three times. The agent believes that the test is wrong and explains why. I would look at this task first, because it is the only one that stopped on a failure.",
          "Next three stops needs to know what to do with a skipped stop. The agent offers three options.",
          "Scan checks has been waiting since 11:02. The task needs you to open and check 10 scans, which takes about ten minutes and is easier on a large screen.",
        ],
      },
      "Card payments is on its second attempt at step 4 and doesn't need anything from you.",
    ],
  },
  { kind: "you", at: at("14:04"), text: "whats left in the queue for nursery stock" },
  {
    kind: "agent",
    at: at("14:04:15"),
    who: "Boss",
    turn: { model: "sonnet-5-6", effort: "low", seconds: 9, cost: 0.02, actions: 2 },
    blocks: [
      "There is one approved plan that hasn't been started: Warn when seed stock runs low. The plan has 3 steps, and you approved it on Wednesday.",
      "`TODO.md` also has three ideas that don't have a plan yet:",
      { list: ["Frost warnings on the bed map", "Import photos from the phone", "Archive beds that were empty for two years"] },
    ],
  },
  { kind: "you", at: at("14:05"), text: "start the seed stock one, and get a plan going for the frost warnings" },
  {
    kind: "agent",
    at: at("14:05:20"),
    who: "Boss",
    turn: { model: "sonnet-5-6", effort: "low", seconds: 11, cost: 0.02, actions: 3 },
    blocks: [
      "Seed stock already has an approved plan, so I will start it as a build. Frost warnings is only an idea in `TODO.md`, so I will start it as a draft, and the draft agent will have questions for you after a few minutes.",
      "There are currently four agents working, which is the limit. Both tasks will start once a slot is available, after the map task in courier-routes.",
    ],
  },
];

/** The same conversation in the evening, when everything has ended. */
export const eveningItems: readonly Item[] = [
  { kind: "you", at: at("19:26"), text: "anything left for tonight?" },
  {
    kind: "agent",
    at: at("19:26:15"),
    who: "Boss",
    turn: { model: "sonnet-5-6", effort: "low", seconds: 8, cost: 0.02, actions: 3 },
    blocks: ["No, nothing is waiting for you. Card payments landed at 17:20, and there are no other open tasks.", "Four approved plans haven't been started. The two shortest ones have 3 steps each: Warn when seed stock runs low, and Print the berth list for the harbor master."],
  },
];

export const startTasks: Request = {
  id: "start",
  kind: "start-tasks",
  from: "Boss",
  since: at("14:05"),
  ask: "Start these two tasks?",
  short: "Start 2 tasks",
  tasks: [
    { title: "Warn when seed stock runs low", project: "nursery-stock", kind: "Build, 3 steps", model: "sonnet-5-6", effort: "medium", limit: 10 },
    { title: "Plan frost warnings on the bed map", project: "nursery-stock", kind: "Draft", model: "opus-5-5", effort: "high", limit: 15 },
  ],
  action: "Start both tasks",
  write: "Or describe what to change",
  then: "Boss creates a workspace and a conversation for each task.",
};
