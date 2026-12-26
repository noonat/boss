import { bossItems, crewAt, mainNow, startTasks, worldAt } from "../../story/index.js";
import { App } from "./App.js";
import { TallyHome } from "./Home.js";
import { busyLists } from "./busy.js";

export function Asking() {
  return <App world={worldAt("working", mainNow.working)}><TallyHome first="talk" items={bossItems} lists={busyLists} now={mainNow.working} request={startTasks} tasks={crewAt("working")} /></App>;
}
