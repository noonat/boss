import { at } from "./format.js";
import type { History } from "./activity.js";
import { trace } from "./trace.js";
import type { Action, Time } from "./types.js";

/** One history to judge the graph by. Each has a shape that the others do not. */
export interface Case {
  readonly title: string;
  readonly words: string;
  readonly from: Time;
  readonly now: Time;
  readonly history: History;
  /** When a new attempt began. */
  readonly again?: readonly { readonly at: Time; readonly label: string }[];
}

const files = ["internal/tide/table.go", "internal/tide/parse.go", "internal/tide/table_test.go"];

const act = (time: string, kind: Action["kind"], target: string, seconds: number, result?: string, failed = false): Action => ({ at: at(time), kind, target, seconds, ...(result === undefined ? {} : { result }), ...(failed ? { failed } : {}) });

const turn = (from: string, to: string) => ({ from: at(from), to: at(to) });

/** Forty short calls in four minutes, twice, with a pause to think between them. */
const quick = (from: Time, n: number, seed: number): readonly Action[] =>
  Array.from({ length: n }, (_, i): Action => {
    const kind = (["read", "read", "search", "edit", "read"] as const)[(i * seed) % 5] ?? "read";
    return { at: from + Math.floor(i * 6.4 + ((i * seed) % 3)), kind, target: files[(i * seed) % 3] ?? "", seconds: 1 + ((i * seed) % 2), ...(kind === "edit" ? { result: `+${3 + i} −${i % 5}` } : {}) };
  });

const none = { pauses: [], waits: [] } as const;

/** The one that ends in the attention color. */
export const waitingCase: Case = {
  title: "Waiting for you",
  words: "The agent asked a question at 10:17 and stopped, so the graph ends there.",
  from: at("10:00"),
  now: at("10:29"),
  history: { ...none, turns: [turn("10:00", "10:17")], waiting: at("10:17"), actions: trace(at("10:00"), at("10:16:40"), 39, 6, files) },
};

export const cases: readonly Case[] = [
  {
    title: "Busy",
    words: "The agent makes many short reads and edits, and it runs some tests.",
    from: at("10:00"),
    now: at("10:21"),
    history: { ...none, turns: [turn("10:00", "10:21")], actions: [...quick(at("10:00:20"), 38, 7), act("10:05:10", "run", "go test ./internal/tide", 14, "a test failed", true), ...quick(at("10:06:40"), 44, 3), act("10:12:20", "run", "go test ./internal/tide", 15, "passed"), ...quick(at("10:14:00"), 52, 11), act("10:20:10", "run", "go test ./...", 38, "passed")] },
  },
  {
    title: "One long command",
    words: "The agent made two edits and then started a test suite, which has been running for 11 minutes.",
    from: at("10:00"),
    now: at("10:15:30"),
    history: { ...none, turns: [turn("10:00", "10:15:30")], actions: [act("10:01:10", "read", "e2e/booking.spec.ts", 1), act("10:01:50", "read", "e2e/berths.ts", 1), act("10:03:05", "edit", "e2e/booking.spec.ts", 2, "+22 −4"), act("10:03:50", "edit", "e2e/berths.ts", 2, "+6 −1"), { at: at("10:04:20"), kind: "run", target: "npm run e2e", running: true, usual: "12 min" }] },
  },
  {
    title: "Long thinking",
    words: "The agent reads for a minute, and then no tool runs while the model is thinking.",
    from: at("10:00"),
    now: at("10:14"),
    history: { ...none, turns: [turn("10:00", "10:14")], actions: [...quick(at("10:00:15"), 9, 7), act("10:07:40", "read", "docs/tides.md", 1), act("10:13:20", "edit", "docs/tides.md", 2, "+88 −0")] },
  },
  {
    title: "Idle",
    words: "The model service was overloaded for 6 minutes, so the agent could not work.",
    from: at("10:00"),
    now: at("10:18"),
    history: { ...none, turns: [turn("10:00", "10:18")], pauses: [{ from: at("10:07:10"), to: at("10:13:20"), why: "The model service was overloaded" }], actions: [...trace(at("10:00"), at("10:07"), 19, 5, files), ...trace(at("10:13:30"), at("10:18"), 14, 9, files)] },
  },
  {
    title: "Two attempts",
    words: "The first attempt ended when the tests failed, and the second attempt has their output.",
    from: at("10:00"),
    now: at("10:26"),
    again: [{ at: at("10:12:40"), label: "Attempt 2" }],
    history: { ...none, turns: [turn("10:00", "10:12:20"), turn("10:12:40", "10:26")], actions: [...trace(at("10:00"), at("10:11:20"), 34, 8, files), act("10:11:25", "run", "go test ./...", 52, "3 of 61 failed", true), ...trace(at("10:12:40"), at("10:26"), 37, 12, files)] },
  },
  waitingCase,
  {
    title: "Just started",
    words: "The agent started 70 seconds ago.",
    from: at("10:00"),
    now: at("10:01:10"),
    history: { ...none, turns: [turn("10:00:06", "10:01:10")], actions: [act("10:00:14", "read", "internal/tide/table.go", 1), act("10:00:21", "read", "internal/tide/parse.go", 1), act("10:00:33", "search", "HighWater", 1, "9 matches in 3 files"), act("10:00:41", "read", "internal/tide/table_test.go", 1), { at: at("10:01:02"), kind: "run", target: "go test ./internal/tide", running: true, usual: "12 s" }] },
  },
];
