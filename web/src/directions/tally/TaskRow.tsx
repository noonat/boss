import type { ReactNode } from "react";

import { clock, historyOf, span } from "../../story/index.js";
import type { Task, Time } from "../../story/index.js";
import { sinceLine, stateLine } from "../../shared/report.js";
import { lastHour } from "./blocks.js";
import { useLink } from "./go.js";
import { Graph } from "./Graph.js";
import { GroupHead } from "./GroupHead.js";
import styles from "./Home.module.css";
import { Hold } from "./Marks.js";
import { ProjectLink } from "./Project.js";

/** The quarter hours of the axis. */
function quarters(from: Time, to: Time): readonly { readonly at: Time; readonly label: string }[] {
  const first = Math.ceil(from / 900) * 900;
  return [0, 1, 2, 3, 4].map((i) => first + i * 900).filter((t) => t < to).map((t) => ({ at: t, label: clock(t) }));
}

export function Axis({ from, to }: { readonly from: Time; readonly to: Time }): ReactNode {
  return (
    <div className={styles.axis}>
      <span>{clock(from)}</span>
      {quarters(from, to).map((q) => {
        const x = ((q.at - from) / (to - from)) * 100;
        // The first quarter can run into the start, and the last one into "Now".
        return x < 16 || x > 86 ? null : (
          <span key={q.at} style={{ insetInlineStart: `${x}%` }}>
            {q.label}
          </span>
        );
      })}
      <span className={styles.end}>Now</span>
    </div>
  );
}

export interface TaskRowProps {
  readonly task: Task;
  readonly now: Time;
  /** Names the project, where a list has more than one. */
  readonly project?: boolean;
}

/** One task: its name, what it did in the last hour, and what it needs or does. */
export function TaskRow({ task, now, project = false }: TaskRowProps): ReactNode {
  const link = useLink();
  const { from, to } = lastHour(now);
  const since = task.request?.since;
  const words = (
    <p className={task.request === undefined ? styles.state : styles.ask}>
      {task.request === undefined ? (
        `${stateLine(task, now)}, ${sinceLine(task, now)}`
      ) : (
        <>
          {task.request.short} {task.request.since >= from && <span>{span(now - task.request.since)}</span>}
        </>
      )}
    </p>
  );
  return (
    <li className={styles.task} data-row>
      <div className={styles.what}>
        <a className={styles.open} {...link({ at: "task", id: task.id })}>
          <span className={styles.edge}>{since !== undefined && <Hold />}</span>
          <span className={styles.name}>{task.name}</span>
        </a>
        {project && <ProjectLink className={styles.project} name={task.project} />}
      </div>
      <div className={styles.graph}>
        {since !== undefined && since < from ? (
          <>
            {/* A block at the start of the axis would say that it stopped then. */}
            <p className={styles.before}>Stopped at {clock(since)}, {span(now - since)} ago</p>
            {words}
          </>
        ) : (
          <Graph from={from} history={historyOf(task, now)} label={`Activity of ${task.name} in the last hour`} marks={quarters(from, to)} now={now} size="row" to={to}>
            {words}
          </Graph>
        )}
      </div>
    </li>
  );
}

/** Tasks under one heading, with the hour that their graphs share. */
export function TaskGroup({ title, tasks, now, project = false }: { readonly title: string; readonly tasks: readonly Task[]; readonly now: Time; readonly project?: boolean }): ReactNode {
  const { from, to } = lastHour(now);
  return tasks.length === 0 ? null : (
    <section>
      <GroupHead className={styles.group} count={tasks.length} title={title} wide>
        <Axis from={from} to={to} />
      </GroupHead>
      <ul>
        {tasks.map((task) => (
          <TaskRow key={task.id} now={now} project={project} task={task} />
        ))}
      </ul>
    </section>
  );
}
