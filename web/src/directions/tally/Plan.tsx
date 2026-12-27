import { useState } from "react";
import type { PointerEvent, ReactNode } from "react";

import { clock, count, counter, currentStep, historyOf, span, stepActions, stepState, sum, tallied, verb, worked } from "../../story/index.js";
import type { Action, Stage, Step, Task, Time } from "../../story/index.js";
import { lastSeen } from "../../shared/desk.js";
import { Inline } from "../../shared/Rich.js";
import { toneOf, windowOf } from "./blocks.js";
import { Graph, Tint } from "./Graph.js";
import { Chevron, Hold, Mark, Yours } from "./Marks.js";
import styles from "./Plan.module.css";
import { Strip } from "./Strip.js";
import text from "./text.module.css";

/** One tool call as a line: when, what, and what came back. */
export function ActionLine({ action, now, lit = false, onPoint }: { readonly action: Action; readonly now: Time; /** It shows the color of its kind, as its block in the graph does. */ readonly lit?: boolean; readonly onPoint?: (action: Action | undefined) => void }): ReactNode {
  const code = action.kind === "run" || action.kind === "search" || /[./]/.test(action.target);
  return (
    <li
      className={styles.action}
      {...(onPoint === undefined
        ? {}
        : {
            onPointerEnter: (e: PointerEvent) => {
              if (e.pointerType === "mouse") {
                onPoint(action);
              }
            },
            onPointerLeave: () => {
              onPoint(undefined);
            },
          })}
    >
      {lit && <Tint tone={toneOf(action)} />}
      <span className={styles.when}>{clock(action.at)}</span>
      <span>
        {verb(action)} {code ? <code className={text.code}>{action.target}</code> : action.target}
        {action.running === true && action.kind === "run" && <span className={styles.result}> {counter(now - action.at)}</span>}
        {action.result !== undefined && <span className={action.failed === true ? styles.failed : styles.result}> {action.result.replace(" −", "\u00a0−")}</span>}
      </span>
    </li>
  );
}

/** What the agent does at this moment, in the few words that fit beside the step on a phone. */
export function moment(task: Task, now: Time): { readonly words: string; readonly time?: string } {
  const last = currentStep(task)?.attempts.at(-1);
  const action = last?.actions.at(-1);
  if (last === undefined || last.end !== undefined || action === undefined) {
    return { words: (task.doing ?? "Starting").toLowerCase() };
  }
  return action.running === true
    ? { words: { run: action.target, read: "reading", search: "searching", edit: "editing", subagent: "starting a subagent" }[action.kind], time: counter(now - action.at) }
    : { words: "thinking", time: counter(now - action.at - (action.seconds ?? 1)) };
}

function Gates({ step, passed = false }: { readonly step: Pick<Step, "gates">; readonly passed?: boolean }): ReactNode {
  return (
    <>
      {step.gates.map((gate, i) => (
        <span key={gate}>
          {i > 0 && " and "}
          <code className={text.code}>{gate}</code>
        </span>
      ))}
      {passed ? " passed." : ""}
    </>
  );
}

function Files({ step }: { readonly step: Step }): ReactNode {
  return (
    <ul className={styles.files}>
      {(step.files ?? []).map((f) => (
        <li key={f.path}>
          <code className={text.code}>{f.path}</code>
          <span className={styles.size}>
            <span className={styles.added}>+{f.added}</span> <span className={styles.removed}>−{f.removed}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Attempts({ step, now }: { readonly step: Step; readonly now: Time }): ReactNode {
  if (step.attempts.length < 2) {
    return null;
  }
  return (
    <ul className={styles.attempts}>
      {step.attempts.map((a, i) => (
        <li key={a.start}>
          Attempt {i + 1} {a.end === undefined ? "has been running for" : "took"} {span((a.end ?? now) - a.start)}.{a.ended !== undefined && ` ${a.ended}.`}
        </li>
      ))}
    </ul>
  );
}

/** A finished step is one line: a full block, what it was, how long it took, and a small graph at its lower edge. */
function Closed({ task, step, now, full }: { readonly task: Task; readonly step: Step; readonly now: Time; readonly full: number }): ReactNode {
  const start = step.attempts[0]?.start ?? 0;
  const end = step.attempts.at(-1)?.end ?? step.closed ?? now;
  const actions = stepActions(step);
  const changed = sum(step.files ?? []);
  return (
    <li className={styles.step} data-row>
      <details>
        <summary className={`${styles.row} ${styles.closed}`}>
          <Mark label="Done" state="done" />
          <span className={styles.name}>
            {step.n}. {step.title}
          </span>
          <span className={styles.took}>{span(worked(step, now))}</span>
          <Strip full={full} step={step} />
        </summary>
        <div className={styles.more}>
          {step.summary !== undefined && <p>{step.summary}</p>}
          <Graph axis from={start} history={{ ...historyOf(task, now), started: start, waiting: undefined }} label={`Activity in step ${step.n}`} now={end} over size="row" to={end}>
            <p className={styles.quiet}>{tallied(actions)}</p>
          </Graph>
          <p className={styles.quiet}>
            {count((step.files ?? []).length, "file")} changed, +{changed.added} −{changed.removed}. The step closed at {clock(step.closed ?? 0)}. <Gates passed step={step} />
          </p>
          <Files step={step} />
          <Attempts now={now} step={step} />
        </div>
      </details>
    </li>
  );
}

const marks = { done: "Done", doing: "In progress", open: "Not started" } as const;

function Todos({ step }: { readonly step: Pick<Step, "todos"> }): ReactNode {
  return (
    <ul className={styles.todos}>
      {step.todos.map((todo) => (
        <li className={styles[todo.state]} key={todo.text}>
          <Mark label={marks[todo.state]} state={todo.state} />
          <span>{todo.text}</span>
        </li>
      ))}
    </ul>
  );
}

const shownLines = 6;

/** The end of a command's output. The rest is one press away and makes the page longer, so that nothing scrolls inside it. */
function Output({ lines, command }: { readonly lines: readonly string[]; readonly command: string }): ReactNode {
  const [all, setAll] = useState(false);
  const cut = lines.length > shownLines && !all;
  return (
    <>
      <h3 className={styles.sub}>
        Output of <code className={text.code}>{command}</code>
      </h3>
      <pre className={styles.output} tabIndex={0}>
        {(cut ? lines.slice(-shownLines) : lines).join("\n")}
      </pre>
      {lines.length > shownLines && (
        <button
          className={text.quietButton}
          onClick={() => {
            setAll(!all);
          }}
          type="button"
        >
          {cut ? `Show all ${lines.length} lines` : `Show the last ${shownLines} lines`}
        </button>
      )}
    </>
  );
}

function Moment({ task, step, now, onAsk }: { readonly task: Task; readonly step: Step; readonly now: Time; readonly onAsk?: (() => void) | undefined }): ReactNode {
  const last = step.attempts.at(-1);
  const action = last?.actions.at(-1);
  const silent = now - lastSeen(task, now);
  if (task.stopped !== undefined) {
    return (
      <>
        <p className={styles.now}>Stopped by you {span(now - task.stopped)} ago</p>
        <p className={styles.quiet}>Continue starts this step again.</p>
      </>
    );
  }
  if (task.request !== undefined) {
    return (
      <div className={styles.held}>
        <p className={styles.now}>Stopped {span(now - task.request.since)} ago</p>
        {onAsk !== undefined && (
          <button className={text.quietButton} onClick={onAsk} type="button">
            <Hold />
            Go to the question
          </button>
        )}
      </div>
    );
  }
  if (last === undefined || last.end !== undefined || action === undefined) {
    return (
      <>
        <p className={styles.now}>{task.doing ?? "Starting"}</p>
        <p className={styles.quiet}>{silent >= 5 ? `The last activity was ${span(silent)} ago.` : "\u00a0"}</p>
      </>
    );
  }
  if (action.running !== true) {
    const since = action.at + (action.seconds ?? 1);
    return (
      <>
        <p className={styles.now}>
          Thinking <span className={styles.count}>{counter(now - since)}</span>
        </p>
        <p className={styles.quiet}>The last action ended at {clock(since)}.</p>
      </>
    );
  }
  return (
    <>
      <p className={styles.now}>
        {verb(action)} <code className={text.code}>{action.kind === "run" ? action.target : lastPart(action.target)}</code> <span className={styles.count}>{counter(now - action.at)}</span>
      </p>
      <p className={styles.quiet}>
        {action.kind === "run" ? (
          <>
            {action.usual === undefined ? "" : `Usually takes ${action.usual}. `}
            Last output: {silent >= 5 ? `${span(silent)} ago` : "now"}
          </>
        ) : (
          <code className={text.code}>{action.target}</code>
        )}
      </p>
    </>
  );
}

const lastPart = (path: string) => path.split(",")[0]?.split("/").at(-1) ?? path;

interface CurrentProps {
  readonly task: Task;
  readonly step: Step;
  readonly now: Time;
  readonly detail: boolean;
  readonly onAsk?: (() => void) | undefined;
}

/** The step that is open: what happens in it now, and what it has done so far. */
function Current({ task, step, now, detail, onAsk }: CurrentProps): ReactNode {
  const [open, setOpen] = useState(detail);
  const [lit, setLit] = useState<Action>();
  const isLit = (a: Action) => lit !== undefined && a.at === lit.at && a.kind === lit.kind && a.target === lit.target;
  const files = (step.files ?? []).length;
  const last = step.attempts.at(-1);
  const first = step.attempts[0];
  if (last === undefined || first === undefined) {
    return null;
  }
  const halted = task.request?.since ?? task.stopped;
  const held = halted !== undefined;
  const changed = sum(step.files ?? []);
  const actions = [...last.actions].reverse();
  const command = actions.find((a) => a.kind === "run")?.target;
  // A step that waits ended its graph when it stopped, however long ago that was.
  const { from, to } = windowOf(first.start, halted ?? now);
  const again = step.attempts.slice(1).flatMap((a, i) => (a.start > from ? [{ at: a.start, label: `Attempt ${i + 2}` }] : []));
  // An attempt that has only begun has no room for its label beside "Now".
  const labels = again.filter((m, i) => m.at < (halted ?? now) - (to - from) * 0.2 && (again[i + 1]?.at ?? to) - m.at > (to - from) * 0.2);
  return (
    <li aria-current="step" className={`${styles.step} ${styles.current}`} data-row>
      <div className={styles.row}>
        <h2 className={styles.name}>
          {step.n}. {step.title}
        </h2>
        <span className={styles.clock}>{held ? span(worked(step, now)) : counter(worked(step, now))}</span>
      </div>
      <Graph axis from={from} history={{ ...historyOf(task, now), started: first.start }} label={`Activity in step ${step.n}`} lit={lit} marks={labels} now={now} size="step" sums to={to}>
        <Moment now={now} onAsk={onAsk} step={step} task={task} />
      </Graph>
      {!open && actions.length > 1 && (
        <ul aria-label="Latest actions" className={styles.actions}>
          {/* The line above already says what runs now. */}
          {actions.slice(actions[0]?.running === true ? 1 : 0).slice(0, 2).map((a, i) => (
            <ActionLine action={a} key={`${a.at} ${i}`} lit={isLit(a)} now={now} onPoint={setLit} />
          ))}
        </ul>
      )}
      <Todos step={step} />
      <button
        aria-expanded={open}
        className={styles.disclose}
        onClick={() => {
          setOpen(!open);
        }}
        type="button"
      >
        <Chevron open={open} />
        {open ? "Hide the details" : `Show all ${count(actions.length, "action")}${files === 0 ? "" : `, ${count(files, "changed file")},`} and the gates`}
      </button>
      {open && (
        <div className={styles.details}>
          {task.live !== undefined && task.live.output.length > 0 && command !== undefined && <Output command={command} lines={task.live.output} />}
          {(step.files ?? []).length > 0 && (
            <>
              <h3 className={styles.sub}>
                Changed files, +{changed.added} −{changed.removed}
              </h3>
              <Files step={step} />
            </>
          )}
          <h3 className={styles.sub}>{step.gates.length > 1 ? "Gates" : "Gate"}</h3>
          <p>
            The step closes when <Gates step={step} /> {step.gates.length > 1 ? "pass" : "passes"}.
          </p>
          {step.attempts.length > 1 && <h3 className={styles.sub}>Attempts</h3>}
          <Attempts now={now} step={step} />
          <h3 className={styles.sub}>Actions{step.attempts.length > 1 ? " in this attempt" : ""}, newest first</h3>
          <ul className={styles.actions}>
            {actions.map((a, i) => (
              <ActionLine action={a} key={`${a.at} ${actions.length - i}`} lit={isLit(a)} now={now} onPoint={setLit} />
            ))}
          </ul>
        </div>
      )}
      {step.acks?.map((ack) => <Ack ack={ack} key={ack} />)}
    </li>
  );
}

function Ack({ ack }: { readonly ack: string }): ReactNode {
  return (
    <p className={styles.ack}>
      <Yours>You will confirm:</Yours> <q>{ack}</q>
    </p>
  );
}

function Next({ step, first }: { readonly step: Step; readonly first: boolean }): ReactNode {
  return (
    <li className={styles.step}>
      <details>
        <summary className={styles.row} {...(first ? { "data-next": true } : {})}>
          <Mark label="Not started" state="open" />
          <span className={styles.name}>
            {step.n}. {step.title}
          </span>
          <span className={styles.took}>{first ? "Next" : ""}</span>
        </summary>
        <div className={styles.more}>
          <Todos step={step} />
          <p className={styles.quiet}>
            The step closes when <Gates step={step} /> {step.gates.length > 1 ? "pass" : "passes"}.
          </p>
        </div>
      </details>
      {step.acks?.map((ack) => <Ack ack={ack} key={ack} />)}
    </li>
  );
}

function StageRow({ stage, asks, first }: { readonly stage: Stage; readonly asks: boolean; readonly first: boolean }): ReactNode {
  const now = stage.state === "now";
  return (
    <li className={`${styles.step} ${now ? styles.current : ""}`} {...(now ? { "aria-current": "step" as const } : {})}>
      <div className={styles.stage} {...(first ? { "data-next": true } : {})}>
        {now && asks ? <Hold /> : <Mark label={stage.state === "done" ? "Done" : now ? "In progress" : "Not started"} state={stage.state === "done" ? "done" : now ? "doing" : "open"} />}
        <span className={styles.name}>{stage.title}</span>
        <span className={styles.took}>{now ? "Now" : first ? "Next" : ""}</span>
        <span className={styles.quiet}>{stage.detail}</span>
      </div>
      {asks && !now && (
        <p className={styles.ack}>
          <Yours>You will review</Yours> the changes here before they land.
        </p>
      )}
    </li>
  );
}

export interface PlanProps {
  readonly task: Task;
  readonly now: Time;
  /** Opens the live work in full. */
  readonly detail?: boolean;
  readonly onAsk?: (() => void) | undefined;
}

/** The steps of a build: what is finished, what happens now, and what comes next. */
export function Plan({ task, now, detail = false, onAsk }: PlanProps): ReactNode {
  const before = task.steps.filter((s) => s.afterLanding !== true);
  const after = task.steps.filter((s) => s.afterLanding === true);
  const next = before.find((s) => stepState(task, s) === "next");
  const stage = task.stages.find((s) => s.state === "next");
  // All finished steps have one scale. It is that of the open step's graph, unless a finished step took longer than that covers.
  const open = currentStep(task)?.attempts[0]?.start;
  const { from, to } = open === undefined ? { from: 0, to: 0 } : windowOf(open, task.request?.since ?? task.stopped ?? now);
  const full = Math.max(to - from, ...task.steps.filter((s) => s.closed !== undefined).map((s) => worked(s, now)));
  const draw = (step: Step) => {
    switch (stepState(task, step)) {
      case "closed":
        return <Closed full={full} key={step.n} now={now} step={step} task={task} />;
      case "next":
        return <Next first={step === next} key={step.n} step={step} />;
      case "working":
      case "stopped":
        return <Current detail={detail} key={step.n} now={now} onAsk={onAsk} step={step} task={task} />;
    }
  };
  return (
    <ol className={styles.plan}>
      {before.map(draw)}
      {task.stages.map((s) => (
        <StageRow asks={s.yours === true} first={next === undefined && s === stage} key={s.title} stage={s} />
      ))}
      {after.map(draw)}
    </ol>
  );
}

/** A plan that is being written. */
export function DraftPlanView({ task }: { readonly task: Task }): ReactNode {
  const plan = task.draft;
  if (plan === undefined) {
    return null;
  }
  const questions = [...plan.open].sort((a, b) => Number(b.mine) - Number(a.mine));
  return (
    <div className={styles.draft}>
      <section>
        <h2 className={styles.part}>Open questions</h2>
        <ul className={styles.questions}>
          {questions.map((q) => (
            <li key={q.text}>
              {q.text}
              {q.mine ? (
                <span className={styles.quiet}>
                  <Yours>You will answer</Yours> this question when the agent asks it.
                </span>
              ) : (
                <span className={styles.quiet}>The agent is looking for the answer in the code.</span>
              )}
            </li>
          ))}
        </ul>
      </section>
      {task.live?.subagents !== undefined && (
        <section>
          <h2 className={styles.part}>{count(task.live.subagents.length, "subagent")} working</h2>
          <ul className={styles.settled}>
            {task.live.subagents.map((s) => (
              <li key={s.name}>
                {s.name} <span className={styles.quiet}>{s.doing}, since {clock(s.since)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className={styles.part}>Goal</h2>
        {plan.goal.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </section>
      <section>
        <h2 className={styles.part}>Steps so far</h2>
        <ol className={styles.plan}>
          {plan.steps.map((s, i) => (
            <li className={styles.step} key={s.title}>
              <div className={styles.row}>
                <Mark state="open" />
                <span className={styles.name}>
                  {i + 1}. {s.title}
                </span>
                <span className={styles.took}>{s.fresh === true ? "New" : ""}</span>
              </div>
              <div className={styles.more}>
                <ul className={styles.lines}>
                  {s.todos.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
                <p className={styles.quiet}>
                  The step closes when <code className={text.code}>{s.gate}</code> passes.
                </p>
              </div>
              {s.ack !== undefined && <Ack ack={s.ack} />}
            </li>
          ))}
          {plan.toWrite.map((title, i) => (
            <li className={styles.step} key={title}>
              <div className={styles.row}>
                <Mark state="open" />
                <span className={styles.name}>
                  {plan.steps.length + i + 1}. {title}
                </span>
                <span className={styles.took}>Not written yet</span>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section>
        <h2 className={styles.part}>Decided</h2>
        <dl className={styles.decided}>
          {plan.settled.map((d) => (
            <div key={d.question}>
              <dt>{d.question}</dt>
              <dd>
                <Inline css={text} text={d.answer} />
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
