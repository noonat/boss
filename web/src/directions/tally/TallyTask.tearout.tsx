import { at, changedNow, changedTask, crewAt, crewWith, endedNow, endedTask, limitTask, mainNow, pausedTask, worldAt, worldWith } from "../../story/index.js";
import { App } from "./App.js";
import { TallyTask } from "./Task.js";

export function Working() {
  return <App world={worldAt("working", mainNow.working)}><TallyTask now={mainNow.working} tasks={crewAt("working")} /></App>;
}

export function Question() {
  return <App world={worldAt("question", mainNow.question)}><TallyTask now={mainNow.question} tasks={crewAt("question")} /></App>;
}

export function PlanOpen() {
  return <App world={worldAt("working", mainNow.working)}><TallyTask now={mainNow.working} planOpen tasks={crewAt("working")} written="when this is done, does the office see" /></App>;
}

/** In the middle of an earlier answer, away from the end of the conversation. */
export function Reading() {
  return <App world={worldAt("working", mainNow.working)}><TallyTask from={at("13:27")} now={mainNow.working} tasks={crewAt("working")} /></App>;
}

export function LiveWork() {
  return <App world={worldAt("working", mainNow.working)}><TallyTask detail now={mainNow.working} planOpen tasks={crewAt("working")} /></App>;
}

/** The keyboard of an iPhone in portrait covers 336 px with its row of suggestions. */
export function Typing() {
  return <App world={worldAt("working", mainNow.working)}><TallyTask keyboard={336} now={mainNow.working} tasks={crewAt("working")} written="when this is done, does the office see why a payout was short, or only that it" /></App>;
}

export function NextStep() {
  return <App world={worldAt("next", mainNow.next)}><TallyTask now={mainNow.next} tasks={crewAt("next")} /></App>;
}

export function InReview() {
  return <App world={worldAt("review", mainNow.review)}><TallyTask now={mainNow.review} tasks={crewAt("review")} /></App>;
}

/** The commits of this task are in two repositories, and none of them has been pushed. */
export function Removing() {
  return <App world={worldAt("review", mainNow.review)}><TallyTask now={mainNow.review} removing tasks={crewAt("review")} /></App>;
}

/** The message that waits for step 4, in the field that Change opens. */
export function ChangingMessage() {
  return <App world={worldAt("working", mainNow.working)}><TallyTask changing={`at-${at("14:03")}`} now={mainNow.working} tasks={crewAt("working")} /></App>;
}

export function Paused() {
  const task = pausedTask();
  return <App world={worldWith(task, mainNow.working)}><TallyTask now={mainNow.working} tasks={crewWith(task)} /></App>;
}

export function Ended() {
  const task = endedTask();
  return <App world={{ ...worldAt("review", endedNow), tasks: [task] }}><TallyTask now={endedNow} tasks={[task]} /></App>;
}

export function CostLimit() {
  const task = limitTask();
  return <App world={worldWith(task, mainNow.working)}><TallyTask now={mainNow.working} tasks={crewWith(task)} /></App>;
}

export function CardChanged() {
  const task = changedTask();
  return <App world={{ ...worldAt("review", changedNow), tasks: [task] }}><TallyTask now={changedNow} tasks={[task]} /></App>;
}

export function Refused() {
  return <App world={worldAt("working", mainNow.working)}><TallyTask now={mainNow.working} tasks={crewAt("working")} tried written="/clear" /></App>;
}

export function Offline() {
  // Without its script a task does not move, as on a page that hears nothing.
  const tasks = crewAt("working").map(({ script: _script, ...task }) => task);
  return <App notice={{ kind: "offline", since: mainNow.working }} world={worldAt("working", mainNow.working)}><TallyTask now={mainNow.working} tasks={tasks} /></App>;
}

export function Updated() {
  return <App notice={{ kind: "updated" }} world={worldAt("working", mainNow.working)}><TallyTask now={mainNow.working} tasks={crewAt("working")} written="when this is done, does the office see" /></App>;
}

/** The answer was sent, and Boss has not said that it has it. */
export function NoAnswer() {
  const tasks = crewAt("question").map((t) => (t.id === "main" && t.request !== undefined ? { ...t, request: { ...t.request, picked: 0, unanswered: true } } : t));
  return <App world={{ ...worldAt("question", mainNow.question), tasks }}><TallyTask now={mainNow.question} tasks={tasks} /></App>;
}

export function NotSent() {
  return <App world={worldAt("working", mainNow.working)}><TallyTask now={mainNow.working} tasks={crewAt("working")} unsent written="when this is done, does the office see why a payout was short?" /></App>;
}

/** The details of the message box are open, with the button that stops the task. */
export function Stopping() {
  return <App world={worldAt("working", mainNow.working)}><TallyTask details now={mainNow.working} tasks={crewAt("working")} /></App>;
}
