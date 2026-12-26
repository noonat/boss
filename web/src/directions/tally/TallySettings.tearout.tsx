import { mainNow, worldAt } from "../../story/index.js";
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
