import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { assistantOf, count, inOrder, priorities, priorityNames, setupLine, startOf } from "../../story/index.js";
import type { Item, PlanFile, World } from "../../story/index.js";
import { useDesk, waitingForYou, workingNow } from "../../shared/desk.js";
import { Composer } from "./Composer.js";
import { Conversation } from "./Conversation.js";
import { Frame } from "./Frame.js";
import type { View } from "./Frame.js";
import { useBoss, useLink } from "./go.js";
import { GroupHead } from "./GroupHead.js";
import { heldRows, Lists } from "./Lists.js";
import { Chevron, Mark, Yours } from "./Marks.js";
import { useCodeForm } from "./ProjectForm.js";
import plan from "./Plan.module.css";
import { ProjectLink } from "./Project.js";
import styles from "./ProjectPage.module.css";
import { Rail } from "./Rail.js";
import { listed, planLine, useStart } from "./Start.js";
import { TaskGroup } from "./TaskRow.js";
import text from "./text.module.css";

/** The level of one plan. The page shows it as saved only when it is. */
function PriorityPick({ of: p, saving, onPick }: { readonly of: PlanFile; readonly saving: string | undefined; readonly onPick: (next: string) => void }): ReactNode {
  const value = saving ?? p.priority ?? "";
  return (
    <span className={styles.level}>
      <span aria-hidden="true">{value === "" ? "–" : value}</span>
      <Chevron />
      <select
        aria-label={`Priority of ${p.name}`}
        data-plan={p.file}
        disabled={saving !== undefined}
        onChange={(e) => {
          onPick(e.target.value);
        }}
        value={value}
      >
        {priorities.map((level) => (
          <option key={level} value={level}>
            {level}: {priorityNames[level].toLowerCase()}
          </option>
        ))}
        <option value="">No priority: after all others</option>
      </select>
    </span>
  );
}

/** How long the mockup takes to save a level. */
const savingFor = 900;

/** A level that can be read here and is changed in the plan (ASST-1). */
function Level({ of: p }: { readonly of: PlanFile }): ReactNode {
  return (
    <span className={`${styles.level} ${styles.read}`}>
      <span aria-label={p.priority === undefined ? "No priority" : `Priority ${p.priority}`} role="img">
        {p.priority ?? "–"}
      </span>
    </span>
  );
}

function Plans({ plans, home, fixed }: { readonly plans: readonly PlanFile[]; readonly home: string; readonly fixed: boolean }): ReactNode {
  const { world, acts } = useBoss();
  const link = useLink();
  const [saving, setSaving] = useState<{ readonly file: string; readonly to: string }>();
  const [all, setAll] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const moved = useRef<string>(undefined);
  useEffect(() => {
    if (saving === undefined) {
      return;
    }
    const id = window.setTimeout(() => {
      moved.current = saving.file;
      acts.priority(saving.file, saving.to);
      setSaving(undefined);
    }, savingFor);
    return () => {
      window.clearTimeout(id);
    };
  }, [saving, acts]);
  // A field that is disabled while it saves loses the focus, and the row can move.
  useEffect(() => {
    if (moved.current !== undefined && saving === undefined) {
      list.current?.querySelector<HTMLElement>(`[data-plan="${moved.current}"]`)?.focus({ preventScroll: true });
      moved.current = undefined;
    }
  });
  const open = inOrder(plans.filter((p) => p.state !== "parked"));
  const parked = plans.filter((p) => p.state === "parked");
  const groups = [...new Set(open.map((p) => p.group))];
  const row = (p: PlanFile) => {
    const builds = p.state === "approved" && startOf(world, p).way !== "can't";
    const busy = saving?.file === p.file ? saving.to : undefined;
    return (
      <li className={styles.plan} key={p.file}>
        {fixed ? (
          <Level of={p} />
        ) : (
          <PriorityPick
            of={p}
            onPick={(to) => {
              setSaving({ file: p.file, to });
            }}
            saving={busy}
          />
        )}
        <a className={styles.opens} {...link(p.task === undefined ? { at: "plan", file: p.file } : { at: "task", id: p.task })}>
          <span className={styles.name}>{p.title}</span>
          <span className={styles.act}>{builds ? "Build" : ""}</span>
          <span className={styles.state}>{busy === undefined ? planLine(world, p) : busy === "" ? `Removing the priority in ${home}` : `Saving priority ${busy} in ${home}`}</span>
        </a>
      </li>
    );
  };
  return (
    <div ref={list}>
      {groups.map((g) => (
        <div key={g ?? ""}>
          {groups.length > 1 && <h3 className={styles.group}>{g ?? "Without a group"}</h3>}
          <ul>{open.filter((p) => p.group === g).map(row)}</ul>
        </div>
      ))}
      {parked.length > 0 && (
        <>
          <button
            aria-expanded={all}
            className={styles.more}
            onClick={() => {
              setAll(!all);
            }}
            type="button"
          >
            {all ? "Hide" : "Show"} {count(parked.length, "parked plan")}
          </button>
          {all && <ul>{parked.map(row)}</ul>}
        </>
      )}
    </div>
  );
}

/** Whether a project's plans are in a repository that also holds its code. Such a project has no assistant. */
export function besideCode(world: World, name: string): boolean {
  const home = world.projects.find((p) => p.name === name)?.home;
  return world.repositories.some((r) => r.name === home && r.holds === "both");
}

/** Why the place of the conversation is empty. */
function NoAssistant({ name, home, className }: { readonly name: string; readonly home: string; readonly className: string | undefined }): ReactNode {
  return (
    <div className={className}>
      <p className={styles.nothing}>This project has no assistant</p>
      <p>
        The plans of {name} are in the repository {home}, which also holds its code. An assistant saves its changes without a review, and every change to that repository needs your approval before it lands.
      </p>
      <p>You can read the priorities here. To change one, change the plan in a draft. Drafts and builds work as they do in any project.</p>
    </div>
  );
}

function Queue({ name }: { readonly name: string }): ReactNode {
  const { world } = useBoss();
  const link = useLink();
  const project = world.projects.find((p) => p.name === name);
  if (project === undefined) {
    return null;
  }
  const plans = world.plans.filter((p) => p.project === name);
  const home = world.repositories.find((r) => r.name === project.home);
  return (
    <>
      <section>
        <GroupHead count={plans.filter((p) => p.state !== "parked").length} title="Plans" wide />
        <p className={styles.from}>
          Ratchet sorts the plans by {plans.some((p) => p.group !== undefined) ? "group and then by " : ""}priority. {home?.clone.kind === "ready" ? `Boss fetched them from ${home.name} ${home.clone.fetched}.` : ""}
        </p>
        <Plans fixed={besideCode(world, name)} home={project.home} plans={plans} />
      </section>
      <section>
        <GroupHead count={project.ideas.length} title="Ideas in TODO.md" wide />
        <p className={styles.from}>An idea doesn't have a plan yet. It is removed from TODO.md when its plan is pushed.</p>
        <ul className={styles.ideas}>
          {project.ideas.map((idea) => {
            const task = world.tasks.find((t) => t.idea === idea);
            return (
              <li key={idea}>
                <a className={styles.idea} {...link(task === undefined ? { at: "project", name, idea } : { at: "task", id: task.id })}>
                  <span>{idea}</span>
                  <span className={styles.act}>{task === undefined ? "Draft" : "In progress"}</span>
                </a>
              </li>
            );
          })}
          <li>
            <a className={styles.idea} {...link({ at: "project", name, idea: "" })}>
              <span className={styles.other}>A new idea</span>
              <span className={styles.act}>Draft</span>
            </a>
          </li>
        </ul>
      </section>
    </>
  );
}

export interface TallyProjectProps {
  readonly name: string;
  /** Opens the form for a draft with these words in it. */
  readonly idea?: string;
  /** The assistant is in the middle of an answer. */
  readonly answering?: boolean;
  readonly first?: View;
  /** What was said after the conversation of the story. */
  readonly said?: readonly Item[];
}

/** One project: what it needs, its tasks, its queue, and the conversation with its assistant. */
export function TallyProject({ name, idea, answering = false, first, said = [] }: TallyProjectProps): ReactNode {
  const { world, go } = useBoss();
  const link = useLink();
  const assistant = assistantOf(name, world.now, answering);
  const desk = useDesk([...world.tasks, assistant], world.now, assistant.id);
  const drafting = idea !== undefined;
  const project = world.projects.find((p) => p.name === name);
  const beside = besideCode(world, name);
  const unset = !beside && project?.code.length === 0;
  const [chosen, setView] = useState<View>(first ?? (drafting || unset ? "talk" : "side"));
  const view: View = beside && !drafting && chosen === "talk" ? "side" : chosen;
  const code = useCodeForm({ name });
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const { now, current } = desk;
  const cancel = () => {
    go({ at: "project", name });
  };
  const form = useStart({ project: name, words: idea ?? "", onCancel: cancel });
  const tasks = desk.tasks.filter((t) => t.project === name && t.id !== assistant.id);
  const crew = desk.tasks.filter((t) => t.id !== assistant.id);
  const held = waitingForYou(tasks);
  const works = workingNow(tasks);
  const still = [...heldRows(tasks), ...world.still.filter((r) => r.project === name)];
  const over = world.over.filter((r) => r.project === name);
  const empty = tasks.length === 0 && still.length === 0 && over.length === 0 && (project?.ideas.length ?? 0) === 0 && !world.plans.some((p) => p.project === name);
  const doing = [held.length > 0 ? `${held.length} waiting for you` : "", works.length > 0 ? `${works.length} working` : ""].filter(Boolean).join(", ");
  return (
    <Frame
      composer={
        drafting ? (
          form.bar
        ) : beside ? null : unset ? (
          code.bar
        ) : (
          <Composer
            meter={{ model: current.model, effort: current.effort, context: current.context, cost: current.talkCost, turnSince: current.turnSince }}
            now={now}
            onChange={desk.write}
            onSend={() => {
              desk.send();
              setView("talk");
            }}
            to="Ask the assistant"
            value={desk.draft}
          />
        )
      }
      form={drafting ? "Draft a plan" : unset ? "Choose the code repositories" : undefined}
      id={assistant.id}
      led
      line={
        drafting
          ? { name: "Draft a plan", state: name, held: false, opens: "Close", leave: cancel }
          : beside
            ? { name, state: doing === "" ? "No agent is working" : doing, held: held.length > 0, opens: "", fixed: true }
            : unset
              ? { name, state: "No code repository yet", held: held.length > 0, opens: "Project", closes: "Repositories" }
              : { name, state: view === "talk" ? "Assistant" : doing === "" ? "No agent is working" : doing, held: held.length > 0, opens: "Project", closes: "Assistant" }
      }
      list={list}
      onView={setView}
      others={waitingForYou(crew).filter((t) => t.project !== name).length}
      rail={<Rail now={now} project={name} tasks={crew} />}
      root={root}
      side={
        empty ? (
          <div className={styles.empty}>
            <p className={styles.nothing}>This project has no plans yet</p>
            <p>Every task begins with a plan. Describe what you want in your own words, and an agent reads the code and writes the plan with you.</p>
            {!drafting && (
              <a className={text.button} {...link({ at: "project", name, idea: "" })}>
                Draft the first plan
              </a>
            )}
            <p>You can also talk to the assistant first. The assistant can read the code in {listed(project?.code ?? [])}, and it can add ideas to TODO.md.</p>
          </div>
        ) : (
          <>
            {beside && <NoAssistant className={styles.without} home={project?.home ?? ""} name={name} />}
            <TaskGroup now={now} tasks={held} title="Waiting for you" />
            <TaskGroup now={now} tasks={works} title="Working" />
            <Queue name={name} />
            <Lists
              lists={[
                { title: "Not running", rows: still },
                { title: "Finished", rows: over },
              ]}
              named={false}
            />
          </>
        )
      }
      sideLabel="Project"
      talk={
        drafting ? (
          form.body
        ) : beside ? (
          <NoAssistant className={styles.instead} home={project?.home ?? ""} name={name} />
        ) : unset ? (
          code.body
        ) : (
          <Conversation
            empty={`The assistant for ${name} can read this project's code and plans. You can ask the assistant questions, or ask it to add an idea or start a task.`}
            items={[...current.items, ...said]}
            list={list}
            now={now}
            onAnswer={desk.answer}
            usual={setupLine(current)}
          />
        )
      }
      title={
        <div className={styles.title}>
          <h1>{name}</h1>
          <a className={styles.settings} {...link({ at: "settings", open: `project:${name}` })}>
            Project settings
          </a>
          <p>
            {unset ? "No code repository yet" : `Code: ${(project?.code ?? []).join(", ")}`}. Plans: {project?.home}.
          </p>
        </div>
      }
      view={view}
    />
  );
}

/** A plan that has no task yet, to read and to build. */
export function TallyPlan({ file, first = "talk" }: { readonly file: string; readonly first?: View }): ReactNode {
  const { world, go } = useBoss();
  const link = useLink();
  const found = world.plans.find((p) => p.file === file);
  const holder = assistantOf(found?.project ?? "", world.now);
  const desk = useDesk([...world.tasks, holder], world.now, holder.id);
  const [view, setView] = useState<View>(first);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const form = useStart({
    plan: found,
    onCancel: () => {
      go({ at: "project", name: found?.project ?? "" });
    },
  });
  if (found === undefined) {
    return null;
  }
  const crew = desk.tasks.filter((t) => t.id !== holder.id);
  const home = world.projects.find((p) => p.name === found.project)?.home ?? "specs";
  return (
    <Frame
      composer={form.bar}
      form={`Build ${found.name}`}
      id={`plan ${file}`}
      line={{ name: found.name, state: form.state, held: false, opens: "Plan", closes: "Start" }}
      list={list}
      onView={setView}
      others={waitingForYou(crew).length}
      rail={<Rail now={desk.now} project={found.project} tasks={crew} />}
      root={root}
      side={
        <div className={plan.draft}>
          {found.waits !== undefined && (
            <section>
              <h2 className={plan.part}>Depends on</h2>
              <p>
                {found.waits.task === undefined ? (
                  found.waits.title
                ) : (
                  <a className={styles.other} {...link({ at: "task", id: found.waits.task })}>
                    {found.waits.title}
                  </a>
                )}
                . {found.waits.done} of the {found.waits.of} steps that come before landing are closed.
              </p>
            </section>
          )}
          <section>
            <h2 className={plan.part}>Goal</h2>
            {found.goal.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </section>
          <section>
            <h2 className={plan.part}>Steps</h2>
            <ol className={plan.plan}>
              {found.steps.map((s, i) => (
                <li className={plan.step} key={s.title}>
                  <div className={plan.row}>
                    <Mark state="open" />
                    <span className={plan.name}>
                      {i + 1}. {s.title}
                    </span>
                  </div>
                  <div className={plan.more}>
                    <ul className={plan.todos}>
                      {s.todos.map((t) => (
                        <li key={t}>
                          <Mark state="open" />
                          {t}
                        </li>
                      ))}
                    </ul>
                    <p className={plan.quiet}>
                      The step closes when <code className={text.code}>{s.gate}</code> passes.
                    </p>
                  </div>
                  {s.ack !== undefined && (
                    <p className={plan.ack}>
                      <Yours>You will confirm:</Yours> <q>{s.ack}</q>
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>
      }
      sideLabel="Plan"
      talk={form.body}
      title={
        <>
          <h1>{found.title}</h1>
          <p>
            <ProjectLink name={found.project} />. {found.since}. <span className={text.code}>{`${home}/${found.project}/${file}`}</span>
          </p>
        </>
      }
      view={view}
    />
  );
}
