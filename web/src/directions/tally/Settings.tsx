import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { assistantOf } from "../../story/index.js";
import type { Repository, Settings, World } from "../../story/index.js";
import { useDesk, waitingForYou } from "../../shared/desk.js";
import { Frame } from "./Frame.js";
import type { View } from "./Frame.js";
import { LimitsForm, MachineForm, ModelsForm, NoticesForm, RunsForm } from "./General.js";
import { useBoss, useLink } from "./go.js";
import { GroupHead } from "./GroupHead.js";
import { ProjectForm } from "./ProjectForm.js";
import { FileError } from "./FileError.js";
import { Rail } from "./Rail.js";
import { NewRepositoryForm, RepositoryForm } from "./RepositoryForm.js";
import styles from "./Settings.module.css";
import { listed } from "./Start.js";

const general = ["models", "limits", "runs", "notices", "machine"] as const;
type General = (typeof general)[number];

const titles: Readonly<Record<General, string>> = { models: "Models and effort", limits: "Limits", runs: "Runs", notices: "Notifications", machine: "This machine" };

function wordsOf(which: General, s: Settings): string {
  switch (which) {
    case "models":
      return `Drafts use ${s.draft.model}, and builds use ${s.build.model}`;
    case "limits":
      return `${s.agents === "1" ? "1 agent" : `${s.agents} agents`} at once, $${s.draftLimit} per draft, $${s.buildLimit} per build`;
    case "runs":
      return `${s.attempts === "1" ? "1 attempt" : `${s.attempts} attempts`} per step, ${s.commits === "agent" ? "agents commit each step" : "you commit at the end"}`;
    case "notices":
      return `${s.tell.length} of 5 events`;
    case "machine":
      return `Workspaces in ${s.folder}`;
  }
}

/** What a repository is for and how its clone is, in one line. */
function lineOf(repo: Repository): string {
  const holds = repo.holds === "plans" ? "Plans" : repo.holds === "both" ? "Plans and code" : "Code";
  switch (repo.clone.kind) {
    case "none":
      return holds;
    case "cloning":
      return `${holds}. Cloning, ${repo.clone.percent}%`;
    case "failed":
      return repo.clone.why === "access" ? "Clone failed, no access" : "Clone failed, not found";
    case "ready":
      return repo.holds === "plans" ? holds : `${holds}. ${repo.land === "merge" ? "Lands by merge" : "Lands by pull request"}`;
  }
}

/** The form for one entry of the list. Its state is lost with it, and what is typed in it is not. */
function Open({ open, removing, tried }: { readonly open: string; readonly removing: boolean; readonly tried: boolean }): ReactNode {
  const [kind = "", ...rest] = open.split(":");
  const name = rest.join(":");
  const { world } = useBoss();
  // The general settings are in one file, and no form is filled from a file with an error.
  const found = general.find((g) => g === kind);
  if (found !== undefined && world.broken !== undefined) {
    return <FileError broken={world.broken} title={titles[found]} />;
  }
  switch (kind) {
    case "limits":
      return <LimitsForm />;
    case "runs":
      return <RunsForm />;
    case "notices":
      return <NoticesForm />;
    case "machine":
      return <MachineForm tried={tried} />;
    case "repo":
      return name === "new" || name.startsWith("new:") ? <NewRepositoryForm name={name.slice(4)} /> : <RepositoryForm name={name} removing={removing} />;
    case "project":
      return <ProjectForm name={name === "new" ? undefined : name} removing={removing} />;
    default:
      return <ModelsForm />;
  }
}

/** What the line on a phone calls the form. */
function nameOf(open: string): string {
  const [kind = "", ...rest] = open.split(":");
  const found = general.find((g) => g === kind);
  return found !== undefined ? titles[found] : rest[0] === "new" ? (kind === "repo" ? "Add a repository" : "Create a project") : rest.join(":");
}

interface EntriesProps {
  readonly title: string;
  readonly entries: readonly { readonly open: string; readonly name: string; readonly line: string }[];
  readonly shown: string | undefined;
  readonly add?: { readonly open: string; readonly label: string };
}

function Entries({ title, entries, shown, add }: EntriesProps): ReactNode {
  const { edits } = useBoss();
  const link = useLink();
  return (
    <section>
      <GroupHead count={add !== undefined && entries.length > 0 ? entries.length : undefined} title={title} wide />
      <ul>
        {entries.map((e) => (
          <li key={e.open}>
            <a aria-current={e.open === shown ? "page" : undefined} className={styles.row} {...link({ at: "settings", open: e.open })}>
              <span className={styles.name}>{e.name}</span>
              {edits[e.open] !== undefined && <span className={styles.changed}>Not saved</span>}
              <span className={styles.line}>{e.line}</span>
            </a>
          </li>
        ))}
        {add !== undefined && (
          <li>
            <a aria-current={shown?.startsWith(add.open) === true ? "page" : undefined} className={styles.row} {...link({ at: "settings", open: add.open })}>
              <span className={styles.name}>{add.label}</span>
            </a>
          </li>
        )}
      </ul>
    </section>
  );
}

function List({ world, shown }: { readonly world: World; readonly shown: string | undefined }): ReactNode {
  return (
    <>
      <Entries entries={general.map((g) => ({ open: g, name: titles[g], line: wordsOf(g, world.settings) }))} shown={shown} title="General" />
      <Entries add={{ open: "repo:new", label: "Add a repository" }} entries={world.repositories.map((r) => ({ open: `repo:${r.name}`, name: r.name, line: lineOf(r) }))} shown={shown} title="Repositories" />
      <Entries
        add={{ open: "project:new", label: "Create a project" }}
        entries={world.projects.map((p) => ({ open: `project:${p.name}`, name: p.name, line: p.code.length === 0 ? "No code repository yet" : `Uses ${listed(p.code)}` }))}
        shown={shown}
        title="Projects"
      />
    </>
  );
}

export interface TallySettingsProps {
  /** The form that is open. Without one, a phone shows the list and a laptop shows the first form. */
  readonly open?: string;
  /** Opens a repository or a project at the question about removing it. */
  readonly removing?: boolean;
  /** Save was pressed already. */
  readonly tried?: boolean;
}

/** The settings of everything, of each repository and of each project: a list in the middle, and one form in the place of a conversation. */
export function TallySettings({ open, removing = false, tried = false }: TallySettingsProps): ReactNode {
  const { world, go, visit } = useBoss();
  const holder = assistantOf("", world.now);
  const desk = useDesk([...world.tasks, holder], world.now, holder.id);
  const [rail, setRail] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const before = useRef(open);
  // Another form opens at its top, and the keyboard and a screen reader go on from its title.
  useEffect(() => {
    if (before.current !== open && open !== undefined) {
      const column = root.current?.querySelector<HTMLElement>('[data-column="talk"]');
      if (column !== null && column !== undefined) {
        column.scrollTop = 0;
        column.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
      }
    }
    before.current = open;
  }, [open]);
  useEffect(() => {
    setRail(false);
  }, [visit]);
  const crew = desk.tasks.filter((t) => t.id !== holder.id);
  const shown = open ?? "models";
  const view: View = rail ? "tasks" : open === undefined ? "side" : "talk";
  const toList = () => {
    setRail(false);
    go({ at: "settings" });
  };
  return (
    <Frame
      composer={null}
      form={nameOf(shown)}
      id="settings"
      led
      line={
        open === undefined
          ? { name: "Settings", state: "General, repositories, and projects", held: false, opens: "", fixed: true }
          : { name: nameOf(open), state: "Settings", held: false, opens: "All settings", leave: toList }
      }
      list={list}
      onView={(next) => {
        setRail(next === "tasks");
        if (next === "side" && open !== undefined) {
          toList();
        }
      }}
      others={waitingForYou(crew).length}
      rail={<Rail now={desk.now} settings tasks={crew} />}
      root={root}
      side={
        <div>
          <List shown={shown} world={world} />
        </div>
      }
      sideLabel="Settings"
      talk={<Open key={shown} open={shown} removing={removing} tried={tried} />}
      title={<h1>Settings</h1>}
      view={view}
    />
  );
}
