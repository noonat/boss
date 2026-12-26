import { mainNow, newProject, worldAt } from "../../story/index.js";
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
