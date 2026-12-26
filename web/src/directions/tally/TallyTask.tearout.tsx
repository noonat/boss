import { at, crewAt, mainNow, worldAt } from "../../story/index.js";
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
