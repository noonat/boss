import { emptyWorld, projects, repositories } from "../../story/index.js";
import { App } from "./App.js";

const some = repositories.filter((r) => ["harbor-api", "specs"].includes(r.name)).map(({ loose: _loose, ...r }) => r);

export function Nothing() {
  return <App place={{ at: "home" }} world={emptyWorld} />;
}

export function Halfway() {
  return <App place={{ at: "home" }} world={{ ...emptyWorld, repositories: some }} />;
}

const first = projects.filter((p) => p.name === "harbor-ledger").map((p) => ({ ...p, code: ["harbor-api"], ideas: [] }));

export function FirstDraft() {
  return <App place={{ at: "project", name: "harbor-ledger", idea: "" }} world={{ ...emptyWorld, repositories: some, projects: first }} />;
}
