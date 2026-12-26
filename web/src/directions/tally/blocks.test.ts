import { describe, expect, it } from "vitest";

import type { Action, History } from "../../story/index.js";
import { stretches } from "../../story/index.js";
import { blocks, cell, chief, joined, near, toneOf, windowOf } from "./blocks.js";

const history = (actions: readonly Action[], more: Partial<History> = {}): History => ({ actions, turns: [{ from: 0, to: 3600 }], pauses: [], waits: [], ...more });
const read = (at: number, seconds = 1): Action => ({ at, kind: "read", target: "a.go", seconds });

/** A graph of 414 px, which is the width of the plan on a laptop, over 15 minutes. */
const cells = 414 / cell;
const draw = (h: History, now = 900) => blocks(stretches(h, 0, now), 0, 900 / cells, cells);
const acting = (h: History, now?: number) => draw(h, now).filter((u) => u.state === "acting");

it("keeps many short calls apart from one long call", () => {
  const many = acting(history(Array.from({ length: 40 }, (_, i) => read(100 + i * 1.5))));
  const one = acting(history([read(100, 60)]));
  expect(one.length).toBe(1);
  expect((one[0]?.b ?? 0) - (one[0]?.a ?? 0)).toBeGreaterThan(7);
  expect(many.length).toBeGreaterThan(7);
  expect(many.every((u) => u.a === u.b)).toBe(true);
});

it("shows a call that is shorter than a pixel, and loses none", () => {
  const calls = Array.from({ length: 90 }, (_, i) => read(i * 9, 0.2));
  const units = acting(history(calls));
  expect(units.flatMap((u) => u.parts.flatMap((p) => p.actions)).length).toBe(90);
});

it("joins calls that overlap, and says how many there were", () => {
  const units = acting(history([read(100, 60), read(120, 20), read(150, 40)]));
  expect(units.length).toBe(1);
  expect(units[0]?.parts[0]?.actions.length).toBe(3);
  expect(units[0]?.parts[0]?.to).toBe(190);
});

it("ends where it began to wait for the user", () => {
  const units = draw(history([read(100), read(500)], { waiting: 400 }));
  expect(units.at(-1)?.state).toBe("waiting");
  expect(units.filter((u) => u.state === "waiting").length).toBe(1);
  expect(units.flatMap((u) => u.parts.flatMap((p) => p.actions)).length).toBe(1);
});

it("uses each cell once, in order", () => {
  const units = draw(history([read(3), read(4), read(5, 30), read(36, 2), read(60, 200)], { pauses: [{ from: 300, to: 500, why: "" }] }));
  for (const [i, u] of units.entries()) {
    expect(u.a).toBe((units[i - 1]?.b ?? -1) + 1);
  }
});

it("does not move a block while time goes on", () => {
  const h = history([read(100), read(300, 40)]);
  expect(windowOf(0, 620)).toEqual(windowOf(0, 899));
  expect(acting(h, 620)).toEqual(acting(h, 890));
});

describe("a finished step", () => {
  const attempt = (start: number, end: number, actions: readonly Action[] = []) => ({ start, end, actions });

  it("is as long as the time that was worked, without the waits between attempts", () => {
    // 20 minutes and 10 minutes of work, with half an hour of waiting between them.
    const units = joined([attempt(0, 1200), attempt(3000, 3600)], 15);
    // The cell between the attempts is empty.
    expect(units.map((u) => [u.a, u.b])).toEqual([
      [0, 78],
      [80, 1800 / 15 - 1],
    ]);
  });

  it("keeps the times of its actions", () => {
    const unit = near(joined([attempt(0, 1200), attempt(3000, 3600, [read(3060, 30)])], 15), 84, 0);
    expect(unit?.parts[0]?.from).toBe(3060);
  });
});

describe("the action that stands for a block", () => {
  const act = (kind: Action["kind"], seconds: number, failed = false): Action => ({ at: 0, kind, target: "x", seconds, failed });

  it("is the one that failed, or else the longest", () => {
    expect(chief([act("read", 1), act("run", 9), act("edit", 2)])?.kind).toBe("run");
    expect(chief([act("run", 9), act("edit", 2, true)])?.kind).toBe("edit");
    expect(chief([])).toBeUndefined();
  });

  it("gives a failed call no hue, and a subagent the color of reading", () => {
    expect(toneOf(act("run", 9, true))).toBe("failed");
    expect(toneOf(act("subagent", 9))).toBe("read");
  });
});
