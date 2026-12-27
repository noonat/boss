import type { Effort, Model, Task, Time } from "./types.js";
import { crewAt } from "./crew.js";
import { at } from "./format.js";
import { finished, older, paused, queued, waiting } from "./others.js";
import type { MainStage } from "./main.js";
import type { Row } from "./types.js";

// Projects, plans, repositories and settings of the same Friday. The words for
// states are those of Boss's and Ratchet's documents.

export const priorities = ["P0", "P1", "P2", "P3"] as const;
export type Priority = (typeof priorities)[number];

/** What Ratchet says that each level means. */
export const priorityNames: Readonly<Record<Priority, string>> = { P0: "Stop other work", P1: "Next", P2: "Soon", P3: "Someday" };

export type PlanState = "draft" | "review" | "approved" | "changed" | "building" | "parked";

export interface PlanStep {
  readonly title: string;
  readonly todos: readonly string[];
  readonly gate: string;
  readonly ack?: string;
}

/** A plan as its file and its record say. */
export interface PlanFile {
  readonly file: string;
  readonly project: string;
  readonly title: string;
  readonly name: string;
  readonly priority?: Priority;
  readonly group?: string;
  readonly state: PlanState;
  /** What led to the state, such as when it was approved. */
  readonly since: string;
  readonly repos: readonly string[];
  /** A plan that this one depends on, and that is not ready to land. */
  readonly waits?: { readonly title: string; readonly name: string; readonly task?: string; readonly done: number; readonly of: number };
  readonly goal: readonly string[];
  readonly steps: readonly PlanStep[];
  /** The task that writes it or builds it. */
  readonly task?: string;
}

export type Holds = "code" | "plans" | "both";

export type CloneState =
  | { readonly kind: "ready"; readonly branch: string; readonly fetched: string; readonly size: string }
  | { readonly kind: "none" }
  | { readonly kind: "cloning"; readonly percent: number }
  | { readonly kind: "failed"; readonly why: "access" | "address"; readonly git: string };

/** A repository in the list, with what the machine knows about its clone. */
export interface Repository {
  readonly name: string;
  readonly remote: string;
  readonly about: string;
  readonly holds?: Holds | undefined;
  readonly folder: string;
  readonly land: "pull_request" | "merge";
  /** Empty for the default branch of the remote. */
  readonly target: string;
  readonly clone: CloneState;
  /** From the `ratchet.json` that is committed in it. */
  readonly own?: readonly { readonly name: string; readonly value: string }[];
  /** Commits that exist only in the clone. */
  readonly loose?: readonly Branch[];
}

/** A branch with the commits on it that exist nowhere else, the newest first. */
export interface Branch {
  readonly branch: string;
  readonly commits: readonly Commit[];
}

export interface Commit {
  readonly id: string;
  readonly subject: string;
}

export interface Project {
  readonly name: string;
  /** The repository that holds its plans. */
  readonly home: string;
  readonly code: readonly string[];
  /** Empty for none. */
  readonly branch: string;
  readonly ideas: readonly string[];
}

const owner = "https://github.com/saltmarsh-example";

const ready = (fetched: string, size: string): CloneState => ({ kind: "ready", branch: "main", fetched, size });

export const repositories: readonly Repository[] = [
  { name: "choir-library", remote: `${owner}/choir-library.git`, about: "Scores, loans, and rehearsals of a choir", holds: "code", folder: "", land: "pull_request", target: "", clone: ready("12 min ago", "38 MB") },
  { name: "courier-routes", remote: `${owner}/courier-routes.git`, about: "The planner for the office and the app for riders", holds: "code", folder: "", land: "merge", target: "", clone: ready("31 min ago", "96 MB") },
  {
    name: "harbor-api",
    remote: `${owner}/harbor-api.git`,
    about: "The server for invoices, payments, and berths, in Go and PostgreSQL",
    holds: "code",
    folder: "",
    land: "merge",
    target: "",
    clone: ready("4 min ago", "61 MB"),
    own: [
      { name: "Setup command", value: "go mod download" },
      { name: "Time limit for a gate", value: "20 min" },
    ],
    loose: [
      {
        branch: "sam/fee-table",
        commits: [
          { id: "b81f0a4", subject: "Read the card fees from a table" },
          { id: "57c2e90", subject: "Add a table for card fees" },
        ],
      },
    ],
  },
  {
    name: "harbor-web",
    remote: `${owner}/harbor-web.git`,
    about: "The web pages that the harbor office uses",
    holds: "code",
    folder: "",
    land: "pull_request",
    target: "",
    clone: ready("4 min ago", "44 MB"),
    own: [
      { name: "Setup command", value: "npm ci" },
      { name: "Time limit for a gate", value: "30 min" },
    ],
  },
  { name: "nursery-stock", remote: `${owner}/nursery-stock.git`, about: "Beds, seed stock, and pot labels of a nursery", holds: "code", folder: "", land: "merge", target: "", clone: ready("6 min ago", "27 MB") },
  { name: "specs", remote: `${owner}/specs.git`, about: "The plans of all projects", holds: "plans", folder: "", land: "pull_request", target: "", clone: ready("1 min ago", "3 MB") },
];

/** A repository that no project uses, with work on two branches that was never pushed. */
export const unusedRepository: Repository = {
  name: "berth-map",
  remote: `${owner}/berth-map.git`,
  about: "A first attempt at the berth plan as a map",
  holds: "code",
  folder: "",
  land: "pull_request",
  target: "",
  clone: ready("3 weeks ago", "18 MB"),
  loose: [
    {
      branch: "sam/zoom",
      commits: [
        { id: "e40d7b2", subject: "Keep the berth names readable at every zoom level" },
        { id: "0f9a6c1", subject: "Zoom to one dock" },
      ],
    },
    { branch: "sam/print-map", commits: [{ id: "91bb3ce", subject: "Print the map on one A3 sheet" }] },
  ],
};

/**
 * Three that git could not fetch. The answer for `access` was measured with git
 * 2.56.1 and no sign-in, for an address that does not exist, so git gives it for
 * a wrong address too. The other two are the usual answers of git and GitHub to a
 * signed-in account and to an unknown SSH key, and were not measured.
 */
export const brokenRepositories = {
  access: {
    name: "specs",
    remote: `${owner}/plans.git`,
    about: "",
    holds: "plans",
    folder: "",
    land: "pull_request",
    target: "",
    clone: { kind: "failed", why: "access", git: "fatal: could not read Username for 'https://github.com': terminal prompts disabled" },
  },
  key: {
    name: "specs",
    remote: "git@github.com:saltmarsh-example/plan-files.git",
    about: "",
    holds: "plans",
    folder: "",
    land: "pull_request",
    target: "",
    clone: { kind: "failed", why: "access", git: "git@github.com: Permission denied (publickey).\nfatal: Could not read from remote repository." },
  },
  address: {
    name: "harbor-mobil",
    remote: `${owner}/harbor-mobil.git`,
    about: "",
    holds: "code",
    folder: "",
    land: "pull_request",
    target: "",
    clone: { kind: "failed", why: "address", git: `remote: Repository not found.\nfatal: repository '${owner}/harbor-mobil.git/' not found` },
  },
} as const satisfies Record<string, Repository>;

export const projects: readonly Project[] = [
  { name: "choir-library", home: "specs", code: ["choir-library"], branch: "", ideas: ["Print the seating plan", "Remind members when a loan is overdue"] },
  { name: "courier-routes", home: "specs", code: ["courier-routes"], branch: "", ideas: ["Show a rider the weather on the route"] },
  {
    name: "harbor-ledger",
    home: "specs",
    code: ["harbor-api", "harbor-web"],
    branch: "",
   
    ideas: ["Round card fees per payment in the month-end report", "Send invoices and reminders in German", "Show what each berth earned last year", "Let the harbor master close a berth for repairs"],
  },
  { name: "nursery-stock", home: "specs", code: ["nursery-stock"], branch: "", ideas: ["Frost warnings on the bed map", "Import photos from the phone", "Archive beds that were empty for two years"] },
];

/** A project that was made a minute ago. */
export const newProject: Project = { name: "regatta-signup", home: "specs", code: ["harbor-web"], branch: "", ideas: [] };

const cardPayments = { title: "Reconcile card payments with the bank feed", name: "Card payments", task: "main", done: 3, of: 6 };

const written: readonly PlanFile[] = [
  {
    file: "berth-list.md",
    project: "harbor-ledger",
    title: "Print the berth list for the harbor master",
    name: "Berth list",
    priority: "P1",
    state: "approved",
    since: "You approved the plan on Monday",
    repos: ["harbor-api", "harbor-web"],
    goal: [
      "The harbor master walks the docks every morning with a list of which boat is at which berth. Someone in the office types this list by hand, and it is out of date by noon.",
      "The app will print the list from the current berths, with one sheet for each dock.",
    ],
    steps: [
      { title: "Collect the berths of one dock", todos: ["Query each berth with its boat and owner", "Leave out closed berths", "Sort the berths in walking order"], gate: "go test ./internal/berth/..." },
      { title: "Lay the list out on one sheet", todos: ["Add a page that prints without the menu", "Keep 40 berths on one A4 sheet"], gate: "npm test -- berth-list", ack: "The printed list can be read at arm's length" },
      { title: "Add the button for the office", todos: ["Add the button Print berth list to the berths page", "Ask which dock to print"], gate: "make check" },
    ],
  },
  {
    file: "meter-readings.md",
    project: "harbor-ledger",
    title: "Read the meter at each berth and add it to the monthly invoice of its owner",
    name: "Meter readings",
    priority: "P2",
    state: "approved",
    since: "You approved the plan on Tuesday",
    repos: ["harbor-api", "harbor-web"],
    waits: cardPayments,
    goal: ["The office bills a fixed amount for power today. Each berth has a meter, and the dock hands write down its reading once a month.", "This plan depends on the card payments plan, because both plans change how an invoice is closed."],
    steps: [
      { title: "Store a reading for each berth", todos: ["Add a table for readings with its checks", "Refuse a reading that is lower than the previous one"], gate: "go test ./internal/meter/..." },
      { title: "Let a dock hand enter readings on a phone", todos: ["Show one berth at a time, in walking order", "Keep the entered readings when the signal is lost"], gate: "npm test -- readings", ack: "A dock hand can enter a reading with one hand" },
      { title: "Add the power to the invoice", todos: ["Add one line for each month", "Show both readings on that line"], gate: "go test ./internal/invoice/..." },
      { title: "Bill the first month", todos: ["Bill November and compare the amounts with the office's spreadsheet"], gate: "make check" },
    ],
  },
  {
    file: "tide-table.md",
    project: "harbor-ledger",
    title: "Show the tide on the berth plan",
    name: "Tide",
    priority: "P3",
    state: "parked",
    since: "You parked this plan 2 weeks ago, because the office is still choosing a tide service",
    repos: ["harbor-web"],
    goal: ["Boats with a deep keel can't leave at low tide, and the office has to look up the tide on another site."],
    steps: [{ title: "Read the tide table", todos: ["Fetch the tide table once a day"], gate: "npm test -- tide" }],
  },
  {
    file: "seed-stock.md",
    project: "nursery-stock",
    title: "Warn when seed stock runs low",
    name: "Seed stock",
    priority: "P1",
    state: "approved",
    since: "You approved the plan on Wednesday",
    repos: ["nursery-stock"],
    goal: ["The nursery orders seeds when a drawer is already empty, and an order takes ten days to arrive."],
    steps: [
      { title: "Count what each sowing uses", todos: ["Subtract the seeds when a bed is planted"], gate: "make test" },
      { title: "Set the warning level for each kind of seed", todos: ["Suggest a level from last year's use"], gate: "make test" },
      { title: "Show the warning", todos: ["List the seeds to order this week"], gate: "make check" },
    ],
  },
  {
    file: "share-program.md",
    project: "choir-library",
    title: "Share a program with the audience",
    name: "Share a program",
    priority: "P2",
    state: "approved",
    since: "You approved the plan last week",
    repos: ["choir-library"],
    goal: ["The choir prints a program for each concert, and half of the copies are left over."],
    steps: [
      { title: "Give each concert a page", todos: ["List the pieces in concert order"], gate: "npm test" },
      { title: "Add the texts", todos: ["Show each text beside its translation"], gate: "npm test" },
      { title: "Add a code that opens the page", todos: ["Print the code on the poster"], gate: "npm test" },
      { title: "Take the page down after the concert", todos: ["Remove the page two weeks later"], gate: "npm test" },
    ],
  },
];

type Short = Pick<PlanFile, "file" | "title" | "name" | "state" | "since"> & Partial<PlanFile>;

/** A plan of which only the list is seen, with one step that says as much. */
const brief = (p: Short): PlanFile => ({
  project: "harbor-ledger",
  repos: ["harbor-api"],
  goal: ["The mockups contain only the title of this plan."],
  steps: [
    { title: "The first step", todos: ["A todo of this step"], gate: "make test" },
    { title: "The second step", todos: ["A todo of this step"], gate: "make check" },
  ],
  ...p,
});

const monday = "You approved the plan on Monday";
const lastWeek = "You approved the plan last week";

/** A queue that is longer than a screen, with every state that a plan can have. */
export const manyPlans: readonly PlanFile[] = [
  brief({ file: "first-working-day.md", title: "Send invoices on the first working day", name: "First working day", group: "invoices", priority: "P1", state: "changed", since: "The gate of step 2 changed after you approved the plan" }),
  brief({
    file: "owner-phone.md",
    title: "Let owners see their invoices on a phone",
    name: "Owner's phone",
    group: "invoices",
    priority: "P1",
    state: "approved",
    since: monday,
    repos: ["harbor-api", "harbor-mobile"],
    goal: ["Owners get their invoices by mail and call the office when they have lost one. Owners are already signed in to the app, so the app can show their invoices of the last two years."],
    steps: [
      { title: "List the invoices of one owner", todos: ["Leave out drafts", "Mark the paid invoices"], gate: "go test ./internal/invoice/..." },
      { title: "Show them in the app", todos: ["Show the newest invoice first", "Open an invoice as a PDF"], gate: "make test", ack: "An invoice can be read on a phone without zooming" },
    ],
  }),
  brief({ file: "split-invoice.md", title: "Split an invoice between two owners", name: "Split invoice", group: "invoices", priority: "P2", state: "approved", since: lastWeek }),
  brief({ file: "credit-note.md", title: "Write a credit note", name: "Credit note", group: "invoices", priority: "P2", state: "approved", since: lastWeek, waits: { title: "Split an invoice between two owners", name: "Split invoice", done: 0, of: 2 } }),
  brief({ file: "yearly-discount.md", title: "Give a discount to owners who pay for a year", name: "Yearly discount", group: "invoices", priority: "P3", state: "approved", since: lastWeek }),
  brief({ file: "move-boat.md", title: "Move a boat to another berth", name: "Move a boat", group: "berths", priority: "P1", state: "review", since: "The plan has been in review in Eyeball since 13:20", task: "move" }),
  brief({ file: "guest-berths.md", title: "Rent an empty berth to a guest", name: "Guest berths", group: "berths", priority: "P2", state: "approved", since: monday }),
  brief({ file: "waiting-list.md", title: "Keep the waiting list for a berth", name: "Waiting list", group: "berths", priority: "P2", state: "approved", since: lastWeek }),
  brief({ file: "winter-storage.md", title: "Plan the winter storage on land", name: "Winter storage", group: "berths", priority: "P3", state: "approved", since: lastWeek }),
  brief({ file: "keys.md", title: "Hand out keys for the docks", name: "Keys", group: "berths", state: "approved", since: lastWeek }),
];

const moveBoat: Task = {
  id: "move",
  project: "harbor-ledger",
  title: "Move a boat to another berth",
  name: "Move a boat",
  kind: "draft",
  state: "needs-user",
  started: at("12:10"),
  model: "opus-5-5",
  effort: "high",
  context: { used: 58, of: 200, fresh: 160 },
  talkCost: 1.32,
  limit: 15,
  steps: [],
  stages: [],
  items: [
    { kind: "session", at: at("12:10"), title: "Draft started", why: "You asked for a plan to move a boat to another berth without a new contract." },
    { kind: "agent", at: at("13:20"), who: "Draft agent", blocks: ["The plan has 2 steps. I have opened a review in Eyeball, and I am waiting for your approval."] },
  ],
  draft: { goal: ["A boat can move to another berth while its contract and its invoices stay the same."], steps: [], toWrite: [], open: [], settled: [] },
  request: {
    id: "move-review",
    kind: "code-review",
    from: "The draft agent",
    since: at("13:20"),
    ask: "Review the plan in Eyeball",
    short: "The plan is ready for your review",
    action: "Open the review",
    then: "Your approval ends this draft task. The build starts only when you start it.",
  },
};

export interface Role {
  /** The full name. */
  readonly model: Model;
  readonly effort: Effort;
  /** The user chose this full name. Without it the model is the default, and the name is the one that the default has now (SET-2). */
  readonly named?: boolean;
}

/** Step agents that a model on the user's own machine works (SET-2). */
export interface LocalSteps {
  readonly executor: "local";
  readonly model: string;
  readonly host: string;
}

/** What is set for all of Boss. */
export interface Settings {
  readonly draft: Role;
  readonly build: Role;
  /** Absent while the steps of a run use what the build agent uses. */
  readonly steps?: Role | LocalSteps | undefined;
  readonly review: Role;
  readonly boss: Role;
  readonly assistants: Role;
  readonly draftLimit: string;
  readonly buildLimit: string;
  readonly agents: string;
  readonly fresh: string;
  /** Who commits the work of a run, as in Ratchet. */
  readonly commits: "user" | "agent";
  readonly attempts: string;
  readonly operations: string;
  readonly silence: string;
  readonly tell: readonly string[];
  readonly folder: string;
  readonly prefix: string;
}

/** What Boss starts with. Ratchet's documents give those of a run (DIS-4, RUN-8), except that its agents do not commit by default. The others are invented. */
export const defaults: Settings = {
  draft: { model: "opus-5-5", effort: "high" },
  build: { model: "sonnet-5-6", effort: "medium" },
  review: { model: "opus-5-5", effort: "high" },
  boss: { model: "sonnet-5-6", effort: "low" },
  assistants: { model: "sonnet-5-6", effort: "medium" },
  draftLimit: "15",
  buildLimit: "10",
  agents: "3",
  fresh: "80",
  commits: "agent",
  attempts: "3",
  operations: "200",
  silence: "15",
  tell: ["asks", "failure", "limit", "files", "pull-request"],
  folder: "~/workspaces",
  prefix: "",
};

export const settings: Settings = { ...defaults, agents: "4", prefix: "sam/" };

/** A browser that gets notifications (SET-6). */
export interface Device {
  readonly name: string;
  /** When the last notification was accepted. */
  readonly accepted?: string;
  readonly error?: string;
  /** The push service says that it is gone, and Boss sends nothing more to it. */
  readonly gone?: boolean;
}

/** Everything that Boss knows, at one moment. */
export interface World {
  readonly now: Time;
  readonly tasks: readonly Task[];
  readonly repositories: readonly Repository[];
  readonly projects: readonly Project[];
  readonly plans: readonly PlanFile[];
  readonly settings: Settings;
  /** Tasks that only have a line. */
  readonly still: readonly Row[];
  readonly over: readonly Row[];
  /** What this device lacks for notifications (SET-6): the home screen of an iPhone, an HTTPS address, or a permission that the user refused. */
  readonly push?: "home-screen" | "https" | "refused";
  readonly devices?: readonly Device[];
  /** `settings.json` has an error (SET-1). */
  readonly broken?: { readonly path: string; readonly error: string };
  /** Tasks whose record Boss cannot read (SERV-9). */
  readonly unreadable?: readonly { readonly id: string; readonly error: string }[];
}

/** The repository that a file of a task is in. */
export function repoOf(project: string, path: string): string {
  const code = projects.find((p) => p.name === project)?.code ?? [];
  return (code.length > 1 && path.startsWith("src/") ? code[1] : code[0]) ?? project;
}

/** An invented commit id that stays the same for the same words. */
const idOf = (words: string) => [...words].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7).toString(16).padStart(7, "0").slice(0, 7);

export interface Lost {
  /** Commits of a task that exist only in its workspace, by repository. */
  readonly commits: readonly { readonly repo: string; readonly commits: readonly Commit[] }[];
  /** Files with changes that nobody has committed. */
  readonly files: readonly { readonly repo: string; readonly paths: readonly string[] }[];
}

/** The work of a task that is in no other place than its workspace. */
export function lostWith(world: World, task: Task): Lost {
  const home = world.projects.find((p) => p.name === task.project)?.home ?? "specs";
  if (task.kind === "draft") {
    const file = world.plans.find((p) => p.task === task.id)?.file;
    return { commits: [], files: task.draft === undefined || file === undefined ? [] : [{ repo: home, paths: [`${task.project}/${file}`] }] };
  }
  const byAgents = world.settings.commits === "agent";
  const pieces = task.steps.flatMap((step) => (step.files ?? []).map((f) => ({ repo: repoOf(task.project, f.path), path: f.path, step, committed: byAgents && step.closed !== undefined })));
  const repos = [...new Set(pieces.map((p) => p.repo))].sort();
  return {
    commits: repos.flatMap((repo) => {
      const steps = [...new Set(pieces.filter((p) => p.repo === repo && p.committed).map((p) => p.step))].reverse();
      return steps.length === 0 ? [] : [{ repo, commits: steps.map((s) => ({ id: idOf(`${repo} ${s.title}`), subject: s.title })) }];
    }),
    files: repos.flatMap((repo) => {
      const paths = [...new Set(pieces.filter((p) => p.repo === repo && !p.committed).map((p) => p.path))];
      return paths.length === 0 ? [] : [{ repo, paths }];
    }),
  };
}

const priorityOf: Readonly<Record<string, Priority>> = { main: "P1", draft: "P2", stops: "P1", scans: "P1", prices: "P1", labels: "P2", search: "P2" };
const fileOf: Readonly<Record<string, string>> = { main: "match-card-payouts.md", draft: "unpaid-reminders.md" };

/** The plan that a task writes or builds. */
function planOf(task: Task): PlanFile {
  const project = projects.find((p) => p.name === task.project);
  const priority = priorityOf[task.id];
  return {
    file: fileOf[task.id] ?? `${task.id}.md`,
    project: task.project,
    title: task.title,
    name: task.name,
    ...(priority === undefined ? {} : { priority }),
    state: task.kind === "draft" ? "draft" : "building",
    since: task.kind === "draft" ? "The draft agent is writing the plan" : "The plan is being built",
    repos: project?.code ?? [],
    goal: [],
    steps: task.steps.map((s) => ({ title: s.title, todos: s.todos.map((t) => t.text), gate: s.gates[0] ?? "" })),
    task: task.id,
  };
}

export function worldAt(stage: MainStage, now: Time, long = false): World {
  const tasks = long ? [...crewAt(stage), moveBoat] : crewAt(stage);
  const plans = [...tasks.filter((t) => t.id !== "move").map(planOf), ...written, ...(long ? manyPlans : [])];
  const main = tasks.find((t) => t.id === "main");
  const closed = main?.steps.filter((s) => s.closed !== undefined).length ?? 0;
  return {
    now,
    tasks,
    repositories,
    projects,
    // The count has to agree with the task that is on the same page. A step after landing is not in it.
    plans: plans.map((p) => (p.waits?.task === "main" ? { ...p, waits: { ...p.waits, done: closed } } : p)),
    settings,
    still: [...waiting, ...queued, ...paused],
    over: [...finished, ...older],
  };
}

export const emptyWorld: World = { now: at("09:12"), tasks: [], repositories: [], projects: [], plans: [], settings, still: [], over: [] };

/** Ratchet's order: groups by name with the plans that have none last, and in each by priority and then by path. */
export function inOrder(plans: readonly PlanFile[]): readonly PlanFile[] {
  const rank = (p: PlanFile) => (p.priority === undefined ? 4 : priorities.indexOf(p.priority));
  return [...plans].sort((a, b) => (a.group ?? "\uffff").localeCompare(b.group ?? "\uffff") || rank(a) - rank(b) || a.file.localeCompare(b.file));
}

export type Way = "now" | "slot" | "waits" | "can't";

export interface Start {
  readonly way: Way;
  /** Why it does not start at once, in whole sentences. */
  readonly why: string;
  /** What starts it, in one sentence. */
  readonly when?: string;
}

const have = (n: number, one: string, many = `${one}s`) => (n === 1 ? `is currently 1 ${one}` : `are currently ${n} ${many}`);

/** Whether a slot is available for a new task, which is all that a draft needs. */
export function slot(world: World, kind: "draft" | "build" = "draft"): Start {
  const working = world.tasks.filter((t) => t.request === undefined && t.state === "working").length;
  const limit = Number(world.settings.agents);
  const ahead = world.tasks.filter((t) => t.state === "queued").length + world.still.filter((r) => r.queued === true).length;
  if (working < limit) {
    return { way: "now", why: "" };
  }
  return {
    way: "slot",
    when: `The ${kind} will start once a slot is available.`,
    why: `There ${have(working, "agent")} working, ${working === limit ? "which is the limit" : `and the limit is ${limit}`}.${ahead > 0 ? ` There ${ahead === 1 ? "is 1 task" : `are ${ahead} tasks`} ahead of it in the queue.` : ""}`,
  };
}

/** Whether a build of this plan can start, and what stops it. */
export function startOf(world: World, plan: PlanFile): Start {
  const missing = plan.repos.find((r) => !world.repositories.some((known) => known.name === r));
  if (plan.state === "changed") {
    return { way: "can't", why: `${plan.since}. You have to approve the current version before you can build it.` };
  }
  if (plan.state === "review") {
    return { way: "can't", why: "The plan is still in review in Eyeball. You can build the plan after you approve it." };
  }
  if (plan.state === "parked") {
    return { way: "can't", why: `${plan.since}. A parked plan can't be built.` };
  }
  if (plan.state === "draft") {
    return { way: "can't", why: "The draft agent is still writing the plan. You can build the plan after you approve it." };
  }
  if (missing !== undefined) {
    return { way: "can't", why: `The plan uses the repository ${missing}, and Boss doesn't have a repository with that name.` };
  }
  if (plan.waits !== undefined) {
    return {
      way: "waits",
      when: `The build will start when ${plan.waits.name} is ready to land.`,
      why: `This plan depends on ${plan.waits.title}. ${plan.waits.done} of the ${plan.waits.of} steps that come before landing are closed.`,
    };
  }
  return slot(world, "build");
}
