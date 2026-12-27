import { brokenSettings, devices, localSteps, mainNow, worldAt } from "../../story/index.js";
import { App } from "./App.js";
import { TallySettings } from "./Settings.js";

const world = worldAt("question", mainNow.question);

export function AtRest() {
  return <App place={{ at: "settings", open: "models" }} world={world} />;
}

export function Changed() {
  return <App edits={{ limits: { agents: "2", buildLimit: "20" } }} place={{ at: "settings", open: "limits" }} world={world} />;
}

export function Refused() {
  return (
    <App edits={{ machine: { folder: "~/src/harbor-web/workspaces" } }} world={world}>
      <TallySettings open="machine" tried />
    </App>
  );
}

export function Runs() {
  return <App place={{ at: "settings", open: "runs" }} world={world} />;
}

export function Notifications() {
  return <App place={{ at: "settings", open: "notices" }} world={world} />;
}

export function Project() {
  return <App place={{ at: "settings", open: "project:harbor-ledger" }} world={world} />;
}

export function NewProject() {
  return <App place={{ at: "settings", open: "project:new" }} world={world} />;
}

export function NamedModel() {
  return <App place={{ at: "settings", open: "models" }} world={{ ...world, settings: { ...world.settings, draft: { ...world.settings.draft, named: true } } }} />;
}

export function LocalSteps() {
  return <App place={{ at: "settings", open: "models" }} world={{ ...world, settings: { ...world.settings, steps: localSteps } }} />;
}

export function Devices() {
  return <App place={{ at: "settings", open: "notices" }} world={{ ...world, devices }} />;
}

export function CannotRemoveProject() {
  return (
    <App world={world}>
      <TallySettings open="project:harbor-ledger" removing />
    </App>
  );
}

/** The project has no open task, so Boss asks. */
export function RemovingProject() {
  return (
    <App world={{ ...world, tasks: world.tasks.filter((t) => t.project !== "nursery-stock") }}>
      <TallySettings open="project:nursery-stock" removing />
    </App>
  );
}

export function FileError() {
  return <App place={{ at: "settings", open: "limits" }} world={{ ...world, broken: brokenSettings }} />;
}

export function NoNotifications() {
  return <App place={{ at: "settings", open: "notices" }} world={{ ...world, push: "home-screen" }} />;
}

export function NoHttps() {
  return <App place={{ at: "settings", open: "notices" }} world={{ ...world, push: "https" }} />;
}

export function RefusedNotifications() {
  return <App place={{ at: "settings", open: "notices" }} world={{ ...world, push: "refused" }} />;
}
