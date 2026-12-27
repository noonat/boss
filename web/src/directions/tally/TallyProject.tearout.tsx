import { assistantChanges, boatPlans, boatYard, mainNow, newProject, sensorPlans, sensors, sensorsRepository, worldAt } from "../../story/index.js";
import { App } from "./App.js";
import { TallyProject } from "./ProjectPage.js";

const world = worldAt("question", mainNow.question);

export function Busy() {
  return <App place={{ at: "project", name: "harbor-ledger" }} world={world} />;
}

export function LongQueue() {
  return <App place={{ at: "project", name: "harbor-ledger" }} world={worldAt("question", mainNow.question, true)} />;
}

export function Answering() {
  return (
    <App world={world}>
      <TallyProject answering first="talk" name="harbor-ledger" />
    </App>
  );
}

export function Empty() {
  return <App place={{ at: "project", name: newProject.name }} world={{ ...world, projects: [...world.projects, newProject] }} />;
}

/** A project whose plans are in the repository of its code. */
export function BesideCode() {
  return <App place={{ at: "project", name: sensors.name }} world={{ ...world, repositories: [sensorsRepository, ...world.repositories], projects: [sensors, ...world.projects], plans: [...world.plans, ...sensorPlans] }} />;
}

export function NotSetUp() {
  return <App place={{ at: "project", name: boatYard.name }} world={{ ...world, projects: [boatYard, ...world.projects], plans: [...world.plans, ...boatPlans] }} />;
}

/** The queue after the turn: the new idea is in it, and meter readings has its new priority. */
const changed = {
  ...world,
  projects: world.projects.map((p) => (p.name === "harbor-ledger" ? { ...p, ideas: [...p.ideas, "Email the berth list to the harbor master"] } : p)),
  plans: world.plans.map((p) => (p.file === "meter-readings.md" ? { ...p, priority: "P1" as const } : p)),
};

export function Changes() {
  return (
    <App world={changed}>
      <TallyProject first="talk" name="harbor-ledger" said={assistantChanges} />
    </App>
  );
}
