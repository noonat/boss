import { createContext, useContext } from "react";
import type { MouseEvent } from "react";

import { mainNow, worldAt } from "../../story/index.js";
import type { Device, Project, Repository, Settings, Task, World } from "../../story/index.js";

/** Every place that a screen can lead to. */
export type Place =
  | { readonly at: "home"; readonly start?: boolean }
  | { readonly at: "task"; readonly id: string }
  | { readonly at: "project"; readonly name: string; /** A draft of this idea, or of nothing yet when it is empty. */ readonly idea?: string }
  | { readonly at: "plan"; readonly file: string }
  | { readonly at: "settings"; readonly open?: string };

/** What the user can change in this world. */
export interface Acts {
  readonly start: (task: Task) => void;
  /** Removes a task with its workspace. Its commits stay in the clones, or they are deleted too. */
  readonly remove: (task: Task, commits: "keep" | "delete") => void;
  readonly repository: (name: string, next: Repository | undefined) => void;
  readonly project: (name: string, next: Project) => void;
  readonly settings: (next: Settings) => void;
  readonly priority: (file: string, next: string) => void;
  readonly devices: (next: readonly Device[]) => void;
}

/** What the line at the top says about the connection and the server (SERV-6, SERV-8, SERV-9). */
export type Notice = { readonly kind: "offline"; readonly since: number } | { readonly kind: "starting" } | { readonly kind: "updated" };

export interface Boss {
  readonly world: World;
  readonly notice?: Notice | undefined;
  /** Counts the places that were gone to, so that going to the same one again is seen. */
  readonly visit: number;
  /** Forms with changes that are not saved, by the place in the settings. */
  readonly edits: Readonly<Record<string, unknown>>;
  readonly edit: (key: string, value: unknown) => void;
  readonly go: (place: Place) => void;
  readonly acts: Acts;
}

const nothing = () => {};

export const BossContext = createContext<Boss>({
  world: worldAt("working", mainNow.working),
  edits: {},
  visit: 0,
  edit: nothing,
  go: nothing,
  acts: { start: nothing, remove: nothing, repository: nothing, project: nothing, settings: nothing, priority: nothing, devices: nothing },
});

export function useBoss(): Boss {
  return useContext(BossContext);
}

/** The mockup that shows a place, for a link that is opened in another tab. */
function mockup(place: Place): string {
  switch (place.at) {
    case "home":
      return place.start === true ? "TallyStart--Words" : "TallyHome--Busy";
    case "task":
      return "TallyTask--Working";
    case "project":
      return place.idea === undefined ? "TallyProject--Busy" : "TallyStart--Idea";
    case "plan":
      return "TallyStart--Build";
    case "settings":
      return place.open?.startsWith("repo") === true ? "TallyRepositories--List" : "TallySettings--AtRest";
  }
}

/** The attributes of a link to a place. */
export function useLink(): (place: Place) => { readonly href: string; readonly onClick: (e: MouseEvent) => void } {
  const { go } = useBoss();
  return (place) => ({
    href: `#/${mockup(place)}`,
    onClick: (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) {
        return;
      }
      e.preventDefault();
      go(place);
    },
  });
}
