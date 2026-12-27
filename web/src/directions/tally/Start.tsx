import { useState } from "react";
import type { ReactNode } from "react";

import { count, defaults as usualSettings, emptyWorld, inOrder, setupLine, slot, startOf } from "../../story/index.js";
import type { Making, PlanFile, Repository, Role, Settings, Start, Task, World } from "../../story/index.js";
import { AnyOf, Bar, Form, More, PickField, Problem, Setup, TextField } from "./Fields.js";
import fields from "./Fields.module.css";
import { useBoss, useLink } from "./go.js";
import { GroupHead } from "./GroupHead.js";
import styles from "./Start.module.css";
import { Yours } from "./Marks.js";

/** "harbor-api, harbor-web, and specs" */
export function listed(names: readonly string[], word = "and"): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")}${names.length > 2 ? "," : ""} ${word} ${names.at(-1) ?? ""}`;
}

const small = new Set(["be", "able", "could", "this", "one", "a", "an", "the", "of", "on", "in", "to", "and", "for", "with", "each", "every", "per", "at", "that", "it", "is", "i", "we", "want", "should", "let", "can", "you", "please", "make", "add", "show"]);

/** The names that the draft agent of the mockups gives to the two drafts that it knows. Any other draft keeps its provisional name. */
const agentNames: readonly { readonly of: RegExp; readonly name: string; readonly title: string }[] = [
  { of: /close a berth/i, name: "Berth repairs", title: "Close a berth for repairs" },
  { of: /two parts/i, name: "Split payment", title: "Pay one invoice in two parts" },
  { of: /card fees/i, name: "Report rounding", title: "Round card fees per payment in the month-end report" },
];

/** A name for the folder and the branch, from the first words that say something. */
export function slug(words: string): string {
  const all = words.toLowerCase().replaceAll(/[^a-z0-9\s-]/g, "").split(/[\s-]+/).filter(Boolean);
  const telling = all.filter((w) => !small.has(w));
  return (telling.length > 1 ? telling : all).slice(0, 3).join("-");
}

export function nameProblem(world: World, name: string): string | undefined {
  if (name.trim() === "") {
    return "Enter a name for the workspace. Boss uses this name for the folder and the branch.";
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(name) || /\.\.|\/$|\.$|\.lock$/.test(name)) {
    return `Git doesn't accept ${name} as a branch name. Use letters, numbers, and hyphens.`;
  }
  return world.tasks.some((t) => t.id === name) ? `There is already a workspace named ${name}. Choose another name.` : undefined;
}

function moneyProblem(limit: string): string | undefined {
  return Number(limit) > 0 ? undefined : "Enter the cost limit as a number of dollars, such as 15.";
}

const seconds: Readonly<Record<string, number>> = { "harbor-web": 11, "harbor-api": 7, specs: 3 };

/** What creating the workspace goes through. The times are invented. */
export function makingOf(repos: readonly string[], known: readonly Repository[], from = 0): Making {
  return {
    from,
    ...(typeof window === "undefined" || from > 0 ? {} : { began: Date.now() }),
    repos: repos.map((name) => {
      const run = known.find((r) => r.name === name)?.own?.find((o) => o.name === "Setup command")?.value;
      return { name, fetch: seconds[name] ?? 5, ...(run === undefined ? {} : { setup: { run, seconds: run === "npm ci" ? 16 : 6 } }) };
    }),
  };
}

interface NewTask {
  readonly world: World;
  readonly plan?: PlanFile | undefined;
  readonly project: string;
  readonly words: string;
  readonly name: string;
  readonly repos: readonly string[];
  readonly role: Role;
  readonly limit: string;
  readonly start: Start;
  readonly from?: number;
}

/** The task as it is in the moment after the button was pressed. */
export function newTask({ world, plan, project, words, name, repos, role, limit, start, from = 0 }: NewTask): Task {
  const said = words.trim().split(/[.\n]/)[0] ?? "";
  const title = plan?.title ?? `${said.slice(0, 1).toUpperCase()}${said.slice(1)}`;
  const home = world.projects.find((p) => p.name === project)?.home ?? "specs";
  const all = [...new Set([home, ...repos])];
  const goes = start.way === "now";
  const when = world.now;
  const agentName = plan === undefined ? agentNames.find((g) => g.of.test(words)) : undefined;
  const idea = world.projects.find((p) => p.name === project)?.ideas.find((i) => words.startsWith(i));
  return {
    id: name,
    project,
    title: title.length > 72 ? `${title.slice(0, 70)}...` : title,
    name: plan?.name ?? (title.length > 28 ? `${title.slice(0, 26).trimEnd()}...` : title),
    kind: plan === undefined ? "draft" : "build",
    ...(plan === undefined ? { provisional: true, ...(agentName === undefined ? {} : { named: { name: agentName.name, title: agentName.title } }), ...(idea === undefined ? {} : { idea }) } : {}),
    state: goes ? "working" : start.way === "slot" ? "queued" : "waiting",
    started: when,
    model: role.model,
    effort: role.effort,
    context: { used: 0, of: 200, fresh: 160 },
    talkCost: 0,
    limit: Number(limit),
    steps: (plan?.steps ?? []).map((s, i) => ({ n: i + 1, title: s.title, todos: s.todos.map((text) => ({ text, state: "open" })), gates: [s.gate], ...(s.ack === undefined ? {} : { acks: [s.ack] }), attempts: [] })),
    stages: [],
    items: plan === undefined ? [{ kind: "you", at: when, text: words.trim() }] : [{ kind: "session", at: when, title: goes ? "You started the build" : "You asked for the build", why: `${plan.since}. The plan has ${count(plan.steps.length, "step")}.` }],
    doing: goes ? "Creating the workspace" : start.way === "slot" ? "Waiting for a slot" : `Waiting for ${plan?.waits?.name ?? "another plan"}`,
    ...(goes ? { making: makingOf(all, world.repositories, from) } : { hold: `${start.when ?? ""} ${start.why}` }),
  };
}

export interface StartProps {
  /** A build of this plan. Without one, the task is a draft. */
  readonly plan?: PlanFile | undefined;
  readonly project?: string | undefined;
  /** What the task is about, as far as it is known. */
  readonly words?: string;
  readonly onCancel: () => void;
}

/** What works the steps of a build. Without a choice of their own, it is the model of the build agent (SET-2). */
export function stepsLine(steps: Settings["steps"], build: Role): string {
  if (steps === undefined) {
    return `The steps use ${setupLine(build)}, the same as the build agent.`;
  }
  return "executor" in steps ? `The steps use ${steps.model}, a local model at ${steps.host}.` : `The steps use ${setupLine(steps)}, which you set for step agents.`;
}

/** One line that says what a plan needs from another place, for the plans to choose from. */
export function planLine(world: World, plan: PlanFile): string {
  if (plan.waits !== undefined && plan.state === "approved") {
    return `Waiting for ${plan.waits.name}, ${plan.waits.done} of ${plan.waits.of} steps closed`;
  }
  const missing = plan.repos.find((r) => !world.repositories.some((k) => k.name === r));
  if (plan.state === "approved") {
    return missing === undefined ? `Approved, ${count(plan.steps.length, "step")}` : `Approved, but the repository ${missing} is missing`;
  }
  return { draft: "Draft in progress", review: "In review in Eyeball", changed: "Changed after your approval", building: "Build in progress", parked: "Parked" }[plan.state];
}

/** What the user presses when the plan cannot be built yet. */
function useWayOut(plan: PlanFile | undefined): { readonly action: string; readonly act: () => void } | undefined {
  const { world, go } = useBoss();
  if (plan === undefined) {
    return undefined;
  }
  const missing = plan.repos.find((r) => !world.repositories.some((k) => k.name === r));
  switch (plan.state) {
    case "draft":
      return { action: "Open the draft", act: () => { go({ at: "task", id: plan.task ?? "" }); } };
    case "building":
      return { action: "Open the task", act: () => { go({ at: "task", id: plan.task ?? "" }); } };
    case "review":
      return { action: "Open the draft and its review", act: () => { go({ at: "task", id: plan.task ?? "" }); } };
    case "changed":
      return { action: "Start a draft to revise the plan", act: () => { go({ at: "project", name: plan.project, idea: `Revise the plan "${plan.title}" so that I can approve it again` }); } };
    case "parked":
      return { action: "Open the project", act: () => { go({ at: "project", name: plan.project }); } };
    case "approved":
      return missing === undefined ? undefined : { action: `Add ${missing}`, act: () => { go({ at: "settings", open: `repo:new:${missing}` }); } };
  }
}

/**
 * The form for a new task and its bar. It stands where the task's conversation
 * will be, so nothing on the screen moves when the task has started. Everything
 * is filled in from the plan, the project and the settings, apart from the words
 * for a draft.
 */
export function useStart({ plan, project: given, words: before = "", onCancel }: StartProps): { readonly body: ReactNode; readonly bar: ReactNode; readonly state: string } {
  const boss = useBoss();
  const link = useLink();
  const world = boss.world.projects.length === 0 ? { ...emptyWorld, ...boss.world } : boss.world;
  const [words, setWords] = useState(before);
  const [project, setProject] = useState(given ?? plan?.project ?? world.projects.find((p) => p.name === "harbor-ledger")?.name ?? world.projects[0]?.name ?? "");
  const own = world.projects.find((p) => p.name === project);
  const fromPlan = plan?.repos;
  const [chosen, setChosen] = useState<readonly string[]>();
  const repos = fromPlan === undefined ? (chosen ?? own?.code ?? []) : [...fromPlan, ...(chosen ?? [])];
  const [typed, setTyped] = useState<string>();
  const name = typed ?? (plan === undefined ? slug(words) : plan.file.replace(/\.md$/, ""));
  const [based, setBased] = useState(plan?.waits?.task ?? "");
  const [branch, setBranch] = useState("");
  const defaults = plan === undefined ? { role: world.settings.draft, limit: world.settings.draftLimit } : { role: world.settings.build, limit: world.settings.buildLimit };
  const [role, setRole] = useState<Role>(defaults.role);
  const [limit, setLimit] = useState(defaults.limit);
  const [tried, setTried] = useState(false);
  const start = plan === undefined ? slot(world) : startOf(world, plan);
  const wayOut = useWayOut(plan);
  const code = world.repositories.filter((r) => r.holds !== "plans");
  const wordless = plan === undefined && words.trim() === "";
  const badName = wordless ? undefined : nameProblem(world, name);
  const badLimit = moneyProblem(limit);
  const none = plan === undefined && repos.length === 0 ? "Choose at least one repository, so that the agent has code to read." : undefined;
  // Work can only be based on that of a task that changes one of the same repositories.
  const bases = world.tasks.filter((t) => t.kind === "build" && t.state !== "done" && (world.projects.find((p) => p.name === t.project)?.code ?? []).some((c) => repos.includes(c)));
  const submit = () => {
    setTried(true);
    if (wordless || badName !== undefined || badLimit !== undefined || none !== undefined) {
      return;
    }
    const task = newTask({ world, plan, project, words, name, repos, role, limit, start });
    boss.acts.start(task);
    boss.go({ at: "task", id: task.id });
  };
  const stopped = start.way === "can't";
  const home = own?.home ?? "specs";
  // Plans beside the code make one repository of the two.
  const beside = code.some((r) => r.name === home);
  const details = (
    <More
      open={(plan === undefined && own?.code.length === 0) || (tried && (badName !== undefined || none !== undefined))}
      words={
        <>
          <strong>Repositories:</strong> {[...new Set([...repos, home])].join(", ")}
          {name !== "" && (
            <>
              <br />
              <strong>Branch:</strong> {world.settings.prefix}
              {name}
            </>
          )}
        </>
      }
    >
      <AnyOf
        hint={beside ? `The plans are in ${home}, so the workspace always contains it.` : `The workspace also contains ${home}, because the plans are in that repository.`}
        label="Repositories"
        onChange={(next) => {
          setChosen(fromPlan === undefined ? next : next.filter((r) => !fromPlan.includes(r)));
        }}
        options={code.map((r) => ({ value: r.name, label: r.name, ...(fromPlan?.includes(r.name) === true ? { fixed: true, why: "The plan uses this repository." } : beside && r.name === home ? { fixed: true, why: "The plans are in this repository." } : r.about === "" ? {} : { why: r.about }) }))}
        problem={none}
        value={repos}
      />
      <PickField
        hint={
          based === ""
            ? "Each repository starts from the latest commit on its target branch."
            : based === "branch"
              ? "The task starts from this branch and lands after the branch has landed."
              : `The task starts with the changes of ${bases.find((t) => t.id === based)?.name ?? "the other task"} and lands after them.`
        }
        label="Starting point"
        onChange={setBased}
        options={[["", "The target branch"], ...bases.map((t): [string, string] => [t.id, `The changes of ${t.name}, which haven't landed`]), ["branch", "Another branch on the remote"]]}
        value={based}
      />
      {based === "branch" && <TextField code hint={`Enter a branch that exists in ${listed(repos, "or")}, such as a colleague's branch.`} label="Branch" onChange={setBranch} problem={tried && branch === "" ? "Enter a branch name, or choose another starting point." : undefined} value={branch} />}
      <TextField code hint={plan === undefined ? `The workspace is in the folder ${world.settings.folder}/${name === "" ? "..." : name}. The folder and the branch keep this name, even after the agent renames the task.` : `The workspace is in the folder ${world.settings.folder}/${name === "" ? "..." : name}.`} label="Workspace name" onChange={setTyped} problem={badName} value={name} />
    </More>
  );
  const waits = (start.way === "waits" || start.way === "slot") && (
    <div className={styles.wait}>
      <p className={styles.strong}>{start.when}</p>
      <p>{start.why}</p>
    </div>
  );
  const acks = (plan?.steps ?? []).flatMap((s) => (s.ack === undefined ? [] : [s.ack]));
  const body =
    plan === undefined ? (
      <Form about="The draft agent reads the code and writes a plan with you. The code doesn't change until you approve the plan and start its build." id="start" onCancel={onCancel} onSubmit={submit} title={given === undefined ? "Start a task" : "Draft a plan"}>
        <TextField
          focus={before === ""}
          label="Description"
          long
          onChange={setWords}
          problem={tried && wordless ? "Describe what you want in at least one sentence." : undefined}
          value={words}
          hint={own?.ideas.includes(before) === true ? "This idea is from TODO.md, and it is removed from that file when its plan is pushed. You can add more details here before you start." : "Describe what you want in your own words. The task is named after the first few words until the agent gives it a better name."}
        />
        {waits}
        {given === undefined && (
          <PickField
            label="Project"
            onChange={(p) => {
              setProject(p);
              setChosen(undefined);
            }}
            options={world.projects.map((p): [string, string] => [p.name, p.name])}
            value={project}
          />
        )}
        {details}
        {given === undefined && world.plans.some((p) => p.state === "approved") && (
          <section className={styles.plans}>
            <GroupHead className={fields.band} sub title="Or build an approved plan" />
            <ul>
              {inOrder(world.plans.filter((p) => p.state === "approved").map(({ group: _group, ...p }) => p)).map((p) => (
                <li key={p.file}>
                  <a className={styles.plan} {...link({ at: "plan", file: p.file })}>
                    <span className={styles.name}>{p.title}</span>
                    <span className={styles.line}>
                      {p.project}. {planLine(world, p)}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Form>
    ) : (
      <Form about={stopped ? `The plan has ${count(plan.steps.length, "step")}.` : `${plan.since}. The plan has ${count(plan.steps.length, "step")}.`} id="start" onCancel={onCancel} onSubmit={submit} title={stopped ? `${plan.name} can't be built yet` : `Build ${plan.name}`}>
        {stopped ? (
          <>
            <Problem>{start.why}</Problem>
            {plan.state === "approved" && <p>Add the repository to Boss, and then you can start the build on this page.</p>}
            {plan.state === "parked" && <p>To continue with this plan, ask the project's assistant to unpark it.</p>}
            {plan.state === "changed" && <p>A draft agent can revise the plan and open a new review. The existing text stays in the plan.</p>}
          </>
        ) : (
          <>
            {waits}
            <div className={styles.what}>
              <p>The agents work through the steps on their own, and the build stops when it needs you. You review all changes in Eyeball before they land.</p>
              <p>{stepsLine(world.settings.steps, role)}</p>
              {acks.length > 0 && (
                <ul>
                  {acks.map((a) => (
                    <li key={a}>
                      <Yours>You will confirm:</Yours> <q>{a}</q>
                    </li>
                  ))}
                </ul>
              )}
              <ul>
                {plan.repos.map((r) => {
                  const known = world.repositories.find((k) => k.name === r);
                  return known === undefined ? null : (
                    <li key={r}>
                      {known.land === "merge" ? `Changes to ${r} are merged into ${branchOf(known)}.` : `Changes to ${r} go into a draft pull request for ${branchOf(known)}.`}
                    </li>
                  );
                })}
              </ul>
            </div>
            {details}
          </>
        )}
      </Form>
    );
  const same = role.model === defaults.role.model && role.effort === defaults.role.effort && limit === defaults.limit;
  const usual = same ? "This task uses your default model, effort, and cost limit." : `Your defaults are ${setupLine(defaults.role)}, and a cost limit of $${defaults.limit}.`;
  const verb = plan === undefined ? "draft" : "build";
  const bar = stopped ? (
    <Bar action={wayOut?.action} onAction={wayOut?.act ?? onCancel} />
  ) : (
    <Bar
      action={start.way === "now" ? `Start the ${verb}` : start.way === "slot" ? "Start when a slot is available" : `Start when ${plan?.waits?.name ?? "the other plan"} is ready to land`}
      form="start"
      note={usual}
    >
      <Setup limit={limit} onLimit={setLimit} onRole={setRole} problem={badLimit} role={role} usual={(plan === undefined ? usualSettings.draft : usualSettings.build).model} />
    </Bar>
  );
  return { body, bar, state: plan === undefined ? (given ?? "A draft, or the build of a plan") : stopped ? "Can't be built yet" : plan.waits !== undefined ? `Waiting for ${plan.waits.name}` : planLine(world, plan) };
}

/** The branch that a repository lands on, or a word for it while nobody has asked the remote. */
export function branchOf(repo: Repository): string {
  return repo.target !== "" ? repo.target : repo.clone.kind === "ready" ? repo.clone.branch : "the default branch";
}
