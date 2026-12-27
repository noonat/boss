import { bossItems, crewAt, eveningItems, finished, mainNow, paused, ready, unreadable, worldAt } from "../../story/index.js";
import { App } from "./App.js";
import { TallyHome } from "./Home.js";
import { UnevenLists } from "./Uneven.js";
import { busyLists } from "./busy.js";

export function Busy() {
  return <App world={worldAt("working", mainNow.working)}><TallyHome items={bossItems.slice(0, 4)} lists={busyLists} now={mainNow.working} tasks={crewAt("working")} /></App>;
}

/** Card payments has landed, so nothing waits for it. */
const day = worldAt("review", mainNow.review + 3 * 3600);
const evening = { ...day, tasks: [], plans: day.plans.filter((p) => p.task === undefined).map(({ waits: _waits, ...p }) => p) };

export function Idle() {
  return (
    <App world={evening}>
    <TallyHome
      idle="No agent is working, and no task is waiting for you."
      items={[...bossItems.slice(0, 4), ...eveningItems]}
      lists={[
        { title: "Approved, not started", rows: ready },
        { title: "Finished", rows: [{ title: "Reconcile card payments with the bank feed", project: "harbor-ledger", detail: "Landed at 17:20" }, ...finished] },
        { title: "Paused", rows: paused },
      ]}
      now={mainNow.review + 3 * 3600}
      tasks={[]}
    />
    </App>
  );
}

export function Uneven() {
  return <App world={worldAt("working", mainNow.working)}><UnevenLists /></App>;
}

const busy = <TallyHome items={bossItems.slice(0, 4)} lists={busyLists} now={mainNow.working} tasks={crewAt("working")} />;

export function Unreadable() {
  return <App world={{ ...worldAt("working", mainNow.working), unreadable }}>{busy}</App>;
}

export function Starting() {
  return <App notice={{ kind: "starting" }} world={worldAt("working", mainNow.working)}>{busy}</App>;
}
