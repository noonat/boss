import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { bossItems, brokenRepositories, lostWith, priorities } from "../../story/index.js";
import type { Repository, World } from "../../story/index.js";
import { BossContext } from "./go.js";
import type { Acts, Notice, Place } from "./go.js";
import { TallyHome } from "./Home.js";
import { heldRows } from "./Lists.js";
import { pausedNow } from "../../shared/desk.js";
import { TallyPlan, TallyProject } from "./ProjectPage.js";
import { TallySettings } from "./Settings.js";
import { TallyTask } from "./Task.js";

const listsOf = (world: World) => [
  { title: "Not running", rows: [...heldRows(world.tasks), ...pausedNow(world.tasks).map((t) => ({ title: t.title, project: t.project, detail: t.doing ?? "Paused", task: t.id })), ...world.still], first: 5 },
  { title: "Finished", rows: world.over, first: 3 },
];

function Screen({ place, world }: { readonly place: Place; readonly world: World }): ReactNode {
  switch (place.at) {
    case "home":
      return <TallyHome items={world.tasks.length === 0 ? [] : bossItems.slice(0, 4)} lists={listsOf(world)} now={world.now} start={place.start === true} tasks={world.tasks} />;
    case "task":
      return <TallyTask now={world.now} selected={place.id} tasks={world.tasks} />;
    case "project":
      return <TallyProject name={place.name} {...(place.idea === undefined ? {} : { idea: place.idea })} />;
    case "plan":
      return <TallyPlan file={place.file} />;
    case "settings":
      return <TallySettings {...(place.open === undefined ? {} : { open: place.open })} />;
  }
}

/** A clone that is being made gets further, and is complete at the end. */
function further(repo: Repository): Repository {
  if (repo.clone.kind !== "cloning") {
    return repo;
  }
  const percent = repo.clone.percent + 3;
  const broken = Object.values(brokenRepositories).find((b) => b.remote === repo.remote);
  if (broken !== undefined && percent > 6) {
    return { ...repo, clone: broken.clone };
  }
  return { ...repo, clone: percent >= 100 ? { kind: "ready", branch: "main", fetched: "just now", size: "52 MB" } : { kind: "cloning", percent } };
}

interface AppProps {
  readonly world: World;
  /** Opens at a place. */
  readonly place?: Place;
  /** Forms that were changed before the mockup opened. */
  readonly edits?: Readonly<Record<string, unknown>>;
  /** The line at the top about the connection or the server. */
  readonly notice?: Notice;
  /** Opens with a screen that is put together for one mockup, until the user goes somewhere else. */
  readonly children?: ReactNode;
}

/**
 * One mockup with everything that can be reached from it. The address stays the
 * same, because the viewer takes all of it for the name of the mockup. The
 * browser's Back leads to the place before.
 */
export function App({ world: first, place: opens, edits: changed = {}, notice, children }: AppProps): ReactNode {
  const [world, setWorld] = useState(first);
  const [place, setPlace] = useState(opens);
  const [visit, setVisit] = useState(0);
  const [edits, setEdits] = useState(changed);
  useEffect(() => {
    const back = (e: PopStateEvent) => {
      const state = e.state as { readonly boss?: Place } | null;
      setPlace(state?.boss ?? opens);
      setVisit((n) => n + 1);
    };
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
    };
  }, [opens]);
  const cloning = world.repositories.some((r) => r.clone.kind === "cloning");
  useEffect(() => {
    if (!cloning) {
      return;
    }
    const id = window.setInterval(() => {
      setWorld((w) => ({ ...w, repositories: w.repositories.map(further) }));
    }, 500);
    return () => {
      window.clearInterval(id);
    };
  }, [cloning]);
  const acts = useMemo<Acts>(
    () => ({
      start: (task) => {
        setWorld((w) => ({ ...w, tasks: [...w.tasks.filter((t) => t.id !== task.id), task] }));
      },
      remove: (task, commits) => {
        setWorld((w) => {
          const kept = commits === "keep" ? lostWith(w, task).commits : [];
          const plan = w.plans.find((p) => p.task === task.id);
          const branch = `${w.settings.prefix}${plan?.file.replace(/\.md$/, "") ?? task.id}`;
          return {
            ...w,
            tasks: w.tasks.filter((t) => t.id !== task.id),
            // The plan of a build can be built again, and a plan that was never pushed is gone with its draft.
            plans: w.plans.flatMap((p) => {
              if (p.task !== task.id) {
                return [p];
              }
              const { task: _task, ...rest } = p;
              return task.kind === "draft" ? [] : [{ ...rest, state: "approved" as const, since: "You approved the plan" }];
            }),
            repositories: w.repositories.map((r) => {
              const own = kept.find((k) => k.repo === r.name);
              return own === undefined ? r : { ...r, loose: [...(r.loose ?? []), { branch, commits: own.commits }] };
            }),
          };
        });
      },
      repository: (name, next) => {
        setWorld((w) => {
          const rest = w.repositories.filter((r) => r.name !== name && r.name !== next?.name);
          return { ...w, repositories: next === undefined ? rest : [...rest, next].sort((a, b) => a.name.localeCompare(b.name)) };
        });
      },
      project: (name, next) => {
        setWorld((w) => ({ ...w, projects: [...w.projects.filter((p) => p.name !== name), next].sort((a, b) => a.name.localeCompare(b.name)) }));
      },
      settings: (settings) => {
        setWorld((w) => ({ ...w, settings }));
      },
      devices: (devices) => {
        setWorld((w) => ({ ...w, devices }));
      },
      priority: (file, next) => {
        const priority = priorities.find((p) => p === next);
        setWorld((w) => ({
          ...w,
          plans: w.plans.map((p) => {
            const { priority: _before, ...rest } = p;
            return p.file !== file ? p : priority === undefined ? rest : { ...rest, priority };
          }),
        }));
      },
    }),
    [],
  );
  const boss = useMemo(
    () => ({
      world,
      notice,
      acts,
      edits,
      visit,
      edit: (key: string, value: unknown) => {
        setEdits((all) => ({ ...all, [key]: value }));
      },
      go: (next: Place) => {
        window.history.pushState({ boss: next }, "");
        window.scrollTo(0, 0);
        setPlace(next);
        setVisit((n) => n + 1);
      },
    }),
    [world, notice, acts, edits, visit],
  );
  return <BossContext value={boss}>{place === undefined ? children : <Screen key={place.at === "settings" ? "settings" : visit} place={place} world={world} />}</BossContext>;
}
