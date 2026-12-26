import { crewAt, mainNow, worldAt } from "../../story/index.js";
import { App } from "./App.js";
import { TallyTask } from "./Task.js";

export function Writing() {
  return <App world={worldAt("working", mainNow.working)}><TallyTask now={mainNow.working} selected="draft" tasks={crewAt("working")} /></App>;
}
