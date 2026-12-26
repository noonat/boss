import type { Action, ActionKind, Time } from "./types.js";

/** Commands take from a moment to a minute, and most are short. */
const runs = [3, 4, 6, 9, 14, 22, 38, 65] as const;

const suite = (files: readonly string[]): string => (files.some((f) => f.endsWith(".py")) ? "pytest" : files.some((f) => /\.tsx?$/.test(f)) ? "npm test" : "go test ./...");

/**
 * Tool calls for a stretch of work whose details no mockup writes out. A call
 * follows the one before it, with thinking between them: mostly seconds, and
 * now and then a minute or more. The same arguments always give the same calls.
 */
export function trace(from: Time, to: Time, n: number, seed: number, files: readonly string[]): readonly Action[] {
  let x = seed + 1;
  const next = () => {
    x = (x * 16807) % 2147483647;
    return x / 2147483647;
  };
  for (let i = 0; i < 5; i++) {
    next();
  }
  const pick = <T,>(list: readonly T[], fallback: T): T => list[Math.floor(next() * list.length)] ?? fallback;
  const calls = Array.from({ length: n }, (_, i) => {
    const early = i / n < 0.35;
    const r = next();
    const kind: ActionKind = early ? (r < 0.6 ? "read" : r < 0.85 ? "search" : "edit") : r < 0.25 ? "read" : r < 0.35 ? "search" : r < 0.7 ? "edit" : "run";
    const file = pick(files, "");
    const failed = kind === "run" && next() < 0.2;
    const pause = next();
    return {
      kind,
      target: kind === "run" ? suite(files) : kind === "search" ? (file.split("/").at(-1)?.split(".")[0] ?? file) : file,
      seconds: kind === "run" ? pick(runs, 6) : kind === "edit" ? 2 : 1,
      gap: pause < 0.6 ? 1 + next() * 3 : pause < 0.92 ? 6 + next() * 14 : 45 + next() * 60,
      result: kind === "run" ? (failed ? "a test failed" : "passed") : kind === "edit" ? `+${1 + Math.floor(next() * 40)} −${Math.floor(next() * 12)}` : undefined,
      failed,
    };
  });
  const long = to - from;
  const busy = calls.reduce((total, c) => total + c.seconds, 0);
  // Commands take half of the time at most, so that a short stretch still has room to think.
  const shrink = Math.min(1, (long * 0.5) / Math.max(1, busy));
  const seconds = calls.map((c) => Math.max(1, Math.floor(c.seconds * shrink)));
  const last = 4;
  const room = Math.max(0, long - seconds.reduce((a, b) => a + b, 0) - last);
  const scale = room / Math.max(1, calls.reduce((total, c) => total + c.gap, 0));
  let at = from;
  return calls.map(({ kind, target, gap, result, failed }, i) => {
    at += gap * scale;
    const start = Math.floor(at);
    const took = seconds[i] ?? 1;
    at += took;
    return { at: start, kind, target, seconds: took, ...(result === undefined ? {} : { result }), ...(failed ? { failed } : {}) };
  });
}
