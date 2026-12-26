import { currentStep, span, worked } from "../story/index.js";
import type { Task, Time } from "../story/index.js";
import { lastSeen } from "./desk.js";

// Boss's words about a task are put together from states and times that Boss
// has. No model writes them, so they can be on a screen that nobody asked for.

/** An agent that has been silent for this long is worth a look. Ratchet stops one after 15 minutes. */
const quiet = 5 * 60;

/** What a task does, in one line for a list. */
export function stateLine(task: Task, now: Time): string {
  const silent = now - lastSeen(task, now);
  if (task.state === "working" && silent > quiet) {
    return `No activity for ${span(silent)}`;
  }
  const step = currentStep(task);
  if (task.doing !== undefined) {
    return task.doing;
  }
  return step === undefined ? "Starting" : `Step ${step.n} of ${task.steps.length}: ${step.title}`;
}

export function sinceLine(task: Task, now: Time): string {
  const step = currentStep(task);
  return step === undefined ? span(now - (task.turnSince ?? task.started)) : span(worked(step, now));
}
