/** Seconds since midnight. The story takes place within one day. */
export type Time = number;

/** The models as a picker lists them. */
export const models = ["opus-5-5", "sonnet-5-6", "haiku-4-5"] as const;
export type Model = (typeof models)[number];

export const efforts = ["low", "medium", "high", "xhigh", "max"] as const;
export type Effort = (typeof efforts)[number];

/** What Claude Code's list says about each model (AGENT-13). The agents of the runner need `auto` (SET-2). */
const listed: Readonly<Record<Model, { readonly auto: boolean; readonly efforts: readonly Effort[] }>> = {
  "opus-5-5": { auto: true, efforts },
  "sonnet-5-6": { auto: true, efforts },
  "haiku-4-5": { auto: false, efforts: [] },
};

/** The models that an agent of the runner can use. The steps of a build can use every model. */
export const runnerModels: readonly Model[] = models.filter((m) => listed[m].auto);

export function effortsOf(model: Model): readonly Effort[] {
  return listed[model].efforts;
}

export type ActionKind = "read" | "search" | "edit" | "run" | "subagent";

/** Time inside a turn in which neither the model nor a tool worked. */
export interface Pause {
  readonly from: Time;
  readonly to: Time;
  readonly why: string;
}

/** One tool call of an agent, as its stream reports it. */
export interface Action {
  readonly at: Time;
  readonly kind: ActionKind;
  /** What it did, without the verb. A path, a pattern or a command. */
  readonly target: string;
  /** What came back: a count, a size of change, a test result. */
  readonly result?: string;
  readonly failed?: boolean;
  /** How long it took. Absent while it is still running. */
  readonly seconds?: number;
  readonly running?: boolean;
  /** How long this command took in earlier runs. */
  readonly usual?: string;
}

export interface FileChange {
  readonly path: string;
  readonly added: number;
  readonly removed: number;
}

export type TodoState = "done" | "doing" | "open";

export interface Todo {
  readonly text: string;
  readonly state: TodoState;
}

export interface Attempt {
  readonly start: Time;
  readonly end?: Time;
  /** Why it ended. */
  readonly ended?: string;
  /** Known only when the attempt has ended. */
  readonly cost?: number;
  readonly actions: readonly Action[];
}

export interface Step {
  readonly n: number;
  readonly title: string;
  readonly todos: readonly Todo[];
  /** Commands that have to pass before the step closes. */
  readonly gates: readonly string[];
  /** What only the user can confirm before the step closes. */
  readonly acks?: readonly string[];
  readonly afterLanding?: boolean;
  readonly attempts: readonly Attempt[];
  readonly closed?: Time;
  readonly files?: readonly FileChange[];
  /** The last words of the agent that worked the step. */
  readonly summary?: string;
}

/** What the build goes through that is not a step of the plan. */
export interface Stage {
  readonly title: string;
  readonly detail: string;
  readonly state: "next" | "now" | "done";
  /** Only the user can finish it. */
  readonly yours?: boolean;
}

/** What is known about the work of this moment, beside the actions themselves. */
export interface Live {
  /** The last lines of the command that runs, or that ran last. */
  readonly output: readonly string[];
  /** When the last line arrived. */
  readonly lastLine?: Time;
  /** The agents that this agent started. A run cannot start any. */
  readonly subagents?: readonly { readonly name: string; readonly doing: string; readonly since: Time }[];
}

export type Block =
  | string
  | { readonly list: readonly string[]; readonly ordered?: boolean }
  | { readonly code: string; readonly file?: string; /** Words and not code, so no line of it is cut off. */ readonly wraps?: boolean };

export interface Turn {
  readonly model: Model;
  readonly effort: Effort;
  readonly seconds: number;
  readonly cost: number;
  readonly actions: number;
}

export interface Choice {
  readonly label: string;
  readonly why?: string;
  readonly recommended?: boolean;
}

/** What Boss did with the files that an assistant changed in a turn (ASST-3). */
export interface FileDiff {
  readonly path: string;
  /** In a few words, such as "1 line added". */
  readonly words: string;
  readonly diff: string;
}

/** One request to the user. */
export interface Request {
  readonly id: string;
  readonly kind: "question" | "ack" | "failure" | "code-review" | "start-tasks" | "limit";
  readonly from: string;
  readonly since: Time;
  readonly ask: string;
  /** The same request in a few words, for a list. */
  readonly short: string;
  readonly why?: readonly Block[];
  readonly choices?: readonly Choice[];
  /** What Boss read itself and the user needs to know to decide. */
  readonly facts?: readonly { readonly name: string; readonly value: string }[];
  /** A field for an amount of dollars, which has to be above `above`. */
  readonly amount?: { readonly label: string; readonly start: string; readonly above: number };
  /** What happens when the user sends text of their own in place of confirming. */
  readonly sends?: string;
  /** Says that this card is not the one that the user answered. */
  readonly changed?: string;
  /** What the user had written when the card changed, or before an answer got lost. */
  readonly kept?: string;
  /** The choice that was made before an answer got lost. */
  readonly picked?: number;
  /** An answer was sent, and Boss has not answered it. */
  readonly unanswered?: boolean;
  /** Repositories to review in Eyeball. */
  readonly reviews?: readonly { readonly repo: string; readonly files: number; readonly added: number; readonly removed: number; readonly lands: string }[];
  /** Tasks to create. */
  readonly tasks?: readonly { readonly title: string; readonly project: string; readonly kind: string; readonly model: Model; readonly effort: Effort; readonly limit: number }[];
  /** The button. */
  readonly action: string;
  /** A second button, for the answer that ends it. */
  readonly other?: string;
  /** The label of the field for an answer in the user's own words. */
  readonly write?: string;
  /** What Boss does once it is answered. */
  readonly then: string;
}

export type Item =
  | { readonly kind: "session"; readonly at: Time; readonly title: string; readonly why: string }
  | { readonly kind: "you"; readonly at: Time; readonly text: string; readonly delivered?: string; /** When the request that this answers was made. */ readonly since?: Time; /** A message that is waiting keeps this while it is changed. */ readonly id?: string }
  | { readonly kind: "changes"; readonly at: Time; readonly title: string; readonly why: string; readonly files: readonly FileDiff[]; /** Boss put these files back, and did not save them. */ readonly restored?: boolean }
  | { readonly kind: "agent"; readonly at: Time; readonly who: string; readonly blocks: readonly Block[]; readonly turn?: Turn; readonly streaming?: boolean }
  | { readonly kind: "activity"; readonly at: Time; readonly actions: readonly Action[]; readonly seconds: number }
  | { readonly kind: "step"; readonly at: Time; readonly n: number; readonly text: string; readonly detail: string };

export type TaskState = "queued" | "working" | "needs-user" | "failed" | "waiting" | "paused" | "done";

export interface DraftPlan {
  readonly goal: readonly string[];
  readonly steps: readonly { readonly title: string; readonly todos: readonly string[]; readonly gate: string; readonly ack?: string; readonly fresh?: boolean }[];
  readonly toWrite: readonly string[];
  readonly open: readonly { readonly text: string; readonly mine: boolean }[];
  readonly settled: readonly { readonly question: string; readonly answer: string; readonly fresh?: boolean }[];
}

/** What changes while the page is open. `after` counts seconds from the start. */
export interface Script {
  /** `ends` is the result of the action before it, which was still running. */
  readonly actions: readonly {
    readonly after: number;
    readonly action: Omit<Action, "at">;
    readonly ends?: { readonly result: string; readonly failed?: boolean };
  }[];
  readonly say?: { readonly after: number; readonly who: string; readonly text: string };
  readonly output?: readonly { readonly after: number; readonly line: string }[];
  /** A request that appears while the user is elsewhere. */
  readonly arrives?: { readonly after: number; readonly request: Request };
}

export interface Task {
  readonly id: string;
  readonly project: string;
  readonly title: string;
  /** A few words, for a narrow place. */
  readonly name: string;
  readonly kind: "build" | "draft";
  readonly state: TaskState;
  readonly started: Time;
  readonly steps: readonly Step[];
  readonly stages: readonly Stage[];
  readonly items: readonly Item[];
  readonly live?: Live;
  readonly request?: Request;
  readonly draft?: DraftPlan;
  readonly model: Model;
  readonly effort: Effort;
  /** Tokens in the current session, in thousands, and where Boss starts a new one. */
  readonly context: { readonly used: number; readonly of: number; readonly fresh: number };
  /** Turns of the build agent that belong to no step. */
  readonly talkCost: number;
  readonly limit: number;
  readonly turnSince?: Time;
  readonly pauses?: readonly Pause[];
  /** One line for a list when no step is running. */
  readonly doing?: string;
  readonly script?: Script;
  /** The workspace is being created, or it could not be. */
  readonly making?: Making;
  /** Why it has not started. */
  readonly hold?: string;
  /** The name is made from the user's words, until the agent gives the task one. */
  readonly provisional?: boolean;
  /** What the agent will call it. */
  readonly named?: { readonly title: string; readonly name: string };
  /** The line of TODO.md that it began with. */
  readonly idea?: string;
  /** When the user stopped it. */
  readonly stopped?: Time;
  /** When it ended, and in a few words how. */
  readonly ended?: { readonly at: Time; readonly words: string };
  /** A message that was sent, and that Boss has not answered. */
  readonly unsent?: boolean;
}

/** Creating a workspace: a fetch, a worktree and the setup commands for each repository, and then Boss's own files. */
export interface Making {
  readonly repos: readonly { readonly name: string; /** In seconds. */ readonly fetch: number; readonly setup?: { readonly run: string; readonly seconds: number } }[];
  /** How far it is when the mockup opens, in seconds. */
  readonly from: number;
  /** When it began by the clock of the browser. It goes on while another screen is open. */
  readonly began?: number;
  readonly failed?: { readonly repo: string; readonly git: string };
}

/** A task that is only listed. */
export interface Row {
  readonly title: string;
  readonly project: string;
  readonly detail: string;
  /** The task that it leads to, where the mockup has one. */
  readonly task?: string;
  /** It starts when a slot is available. */
  readonly queued?: boolean;
}
