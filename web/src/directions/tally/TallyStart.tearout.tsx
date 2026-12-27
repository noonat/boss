import { bossItems, localSteps, mainNow, notMade, slot, startOf, worldAt } from "../../story/index.js";
import { App } from "./App.js";
import { TallyHome } from "./Home.js";
import { newTask } from "./Start.js";
import { busyLists } from "./busy.js";

const free = worldAt("question", mainNow.question);
const full = worldAt("working", mainNow.working);

/** Words that are in the form already, so that its other fields have something to show. */
export function Words() {
  return (
    <App world={free}>
      <TallyHome items={bossItems} lists={busyLists} now={free.now} start tasks={free.tasks} words="owners should be able to pay one invoice in two parts. the office does this by hand now" />
    </App>
  );
}

export function Idea() {
  return <App place={{ at: "project", name: "harbor-ledger", idea: "Let the harbor master close a berth for repairs" }} world={free} />;
}

export function Build() {
  return <App place={{ at: "plan", file: "berth-list.md" }} world={free} />;
}

export function NoSlot() {
  return <App place={{ at: "plan", file: "seed-stock.md" }} world={full} />;
}

export function WillWait() {
  return <App place={{ at: "plan", file: "meter-readings.md" }} world={free} />;
}

export function CannotStart() {
  return <App place={{ at: "plan", file: "owner-phone.md" }} world={worldAt("question", mainNow.question, true)} />;
}

const asked = "close a berth for repairs. the harbor master should do it on the dock, and nobody can book it until it is open again";

const starting = newTask({ world: free, project: "harbor-ledger", words: asked, name: "close-berth", repos: ["harbor-api", "harbor-web"], role: free.settings.draft, limit: "15", start: slot(free), from: 9 });

export function Starting() {
  return <App place={{ at: "task", id: starting.id }} world={{ ...free, tasks: [...free.tasks, starting] }} />;
}

const plan = free.plans.find((p) => p.file === "berth-list.md");
const git = "fatal: unable to access 'https://github.com/saltmarsh-example/harbor-web.git/': Failed to connect to github.com port 443 after 134120 ms: Could not connect to server";
const built = plan === undefined ? starting : newTask({ world: { ...free, now: free.now - 130 }, plan, project: plan.project, words: "", name: "berth-list", repos: plan.repos, role: free.settings.build, limit: "10", start: startOf(free, plan), from: 1 });
const failed = {
  ...built,
  state: "failed",
  request: notMade("harbor-web", git, free.now - 90),
  ...(built.making === undefined ? {} : { making: { ...built.making, failed: { repo: "harbor-web", git } } }),
} as const;

export function Failed() {
  return <App place={{ at: "task", id: failed.id }} world={{ ...free, tasks: [...free.tasks, failed] }} />;
}

/** The step agents use a local model, whatever model the build is started with. */
export function Steps() {
  return <App place={{ at: "plan", file: "berth-list.md" }} world={{ ...free, settings: { ...free.settings, steps: localSteps } }} />;
}
