import { brokenRepositories, emptyWorld, mainNow, unusedRepository, worldAt } from "../../story/index.js";
import type { Repository } from "../../story/index.js";
import { App } from "./App.js";
import { TallySettings } from "./Settings.js";

const world = worldAt("question", mainNow.question);

const withRepo = (repo: Repository) => ({ ...world, repositories: [...world.repositories, repo].sort((a, b) => a.name.localeCompare(b.name)) });

const mobile: Repository = { name: "harbor-mobile", remote: "https://github.com/saltmarsh-example/harbor-mobile.git", about: "The mobile app for boat owners", holds: "code", folder: "", land: "pull_request", target: "", clone: { kind: "cloning", percent: 38 } };

export function List() {
  return <App place={{ at: "settings" }} world={world} />;
}

export function Adding() {
  return <App edits={{ "repo:new": { remote: mobile.remote, about: mobile.about } }} place={{ at: "settings", open: "repo:new" }} world={world} />;
}

export function Cloning() {
  return <App place={{ at: "settings", open: "repo:harbor-mobile" }} world={withRepo(mobile)} />;
}

export function NoAccess() {
  return <App place={{ at: "settings", open: "repo:specs" }} world={{ ...emptyWorld, repositories: [brokenRepositories.access] }} />;
}

export function KeyRefused() {
  return <App place={{ at: "settings", open: "repo:specs" }} world={{ ...emptyWorld, repositories: [brokenRepositories.key] }} />;
}

export function WrongAddress() {
  return <App place={{ at: "settings", open: "repo:harbor-mobil" }} world={withRepo(brokenRepositories.address)} />;
}

export function Editing() {
  return <App edits={{ "repo:harbor-api": { land: "pull_request" } }} place={{ at: "settings", open: "repo:harbor-api" }} world={world} />;
}

export function CannotRemove() {
  return (
    <App world={world}>
      <TallySettings open="repo:harbor-api" removing />
    </App>
  );
}

/** Nothing uses this repository, so what is left is the work that was never pushed. */
export function DeletingCommits() {
  return (
    <App world={withRepo(unusedRepository)}>
      <TallySettings open="repo:berth-map" removing />
    </App>
  );
}
