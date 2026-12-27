import { effortsOf } from "./types.js";
import type { Action, Effort, FileChange, Model, Step, Task, Time } from "./types.js";

export function at(clock: string): Time {
  const [h = 0, m = 0, s = 0] = clock.split(":").map(Number);
  return h * 3600 + m * 60 + s;
}

const two = (n: number) => String(n).padStart(2, "0");

/** 14:06 */
export function clock(t: Time): string {
  return `${two(Math.floor(t / 3600))}:${two(Math.floor(t / 60) % 60)}`;
}

/** 23:04, or 1:35:10. For something that is counting. */
export function counter(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** 23 min, 1 h 35 min, 40 s. For something that is over. Its spaces do not break, so a unit is never alone on a line. */
export function span(seconds: number): string {
  if (seconds < 60) {
    return `${Math.max(0, Math.floor(seconds))}\u00a0s`;
  }
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `${minutes}\u00a0min`;
  }
  const rest = minutes % 60;
  return rest === 0 ? `${Math.floor(minutes / 60)}\u00a0h` : `${Math.floor(minutes / 60)}\u00a0h\u00a0${rest}\u00a0min`;
}

/** What is wrong with the address of a local model's server. */
export function hostProblem(host: string): string | undefined {
  return /^https?:\/\/[^\s/]+/.test(host.trim()) ? undefined : "Enter an address that starts with http:// or https://.";
}

export function money(dollars: number): string {
  return `$${dollars.toFixed(2)}`;
}

/** The levels of effort as labels. */
export const effortNames: Readonly<Record<Effort, string>> = { low: "Low", medium: "Medium", high: "High", xhigh: "Extra high", max: "Max" };

/** "opus-5-5, High effort", or the name alone for a model that has no effort levels. */
export function setupLine(setup: { readonly model: Model; readonly effort: Effort }): string {
  return effortsOf(setup.model).length === 0 ? setup.model : `${setup.model}, ${effortNames[setup.effort]} effort`;
}

export function count(n: number, one: string, many = `${one}s`): string {
  return `${n}\u00a0${n === 1 ? one : many}`;
}

const numbers = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

/** A number at the start of a sentence. */
export function word(n: number): string {
  return numbers[n] ?? String(n);
}

const past = { read: "Read", search: "Searched for", edit: "Edited", run: "Ran", subagent: "A subagent read about" } as const;
const now = { read: "Reading", search: "Searching for", edit: "Editing", run: "Running", subagent: "A subagent is reading about" } as const;

export function verb(action: Action): string {
  return action.running === true ? now[action.kind] : past[action.kind];
}

/** "6 edits, 3 commands (1 failed), 4 reads". What changed something comes first. */
export function tallied(actions: readonly Action[]): string {
  const n = (...kinds: readonly Action["kind"][]) => actions.filter((a) => kinds.includes(a.kind)).length;
  const failed = actions.filter((a) => a.kind === "run" && a.failed === true).length;
  return [
    n("edit") > 0 ? count(n("edit"), "edit") : "",
    n("run") > 0 ? `${count(n("run"), "command")}${failed > 0 ? ` (${failed}\u00a0failed)` : ""}` : "",
    n("read", "search") > 0 ? count(n("read", "search"), "read") : "",
    n("subagent") > 0 ? count(n("subagent"), "subagent") : "",
  ]
    .filter(Boolean)
    .join(", ");
}

export function sum(files: readonly FileChange[]): { readonly added: number; readonly removed: number } {
  return files.reduce((a, f) => ({ added: a.added + f.added, removed: a.removed + f.removed }), { added: 0, removed: 0 });
}

export function stepActions(step: Step): readonly Action[] {
  return step.attempts.flatMap((a) => a.actions);
}

/** The time that attempts took. Waiting for an answer is not in it. */
export function worked(step: Step, now: Time): number {
  return step.attempts.reduce((total, a) => total + ((a.end ?? now) - a.start), 0);
}

export function stepCost(step: Step): number {
  return step.attempts.reduce((total, a) => total + (a.cost ?? 0), 0);
}

/** What every finished turn cost. The turn in progress reports its cost at its end. */
export function cost(task: Task): number {
  return task.talkCost + task.steps.reduce((total, s) => total + stepCost(s), 0);
}

export type StepState = "closed" | "working" | "stopped" | "next";

export function stepState(task: Task, step: Step): StepState {
  if (step.closed !== undefined) {
    return "closed";
  }
  if (step.attempts.length === 0) {
    return "next";
  }
  return step.attempts.at(-1)?.end === undefined ? "working" : task.request === undefined && task.stopped === undefined ? "working" : "stopped";
}

/** The step that is open now: the one being worked, or the one that stopped. */
export function currentStep(task: Task): Step | undefined {
  return task.steps.find((s) => s.closed === undefined && s.attempts.length > 0);
}

/** Steps that close before the work lands, which is what "of 7" would otherwise overstate. */
export function position(task: Task, step: Step): string {
  return `Step ${step.n} of ${task.steps.length}`;
}
