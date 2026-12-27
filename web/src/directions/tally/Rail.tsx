import type { ReactNode } from "react";

import { span } from "../../story/index.js";
import type { Task, Time } from "../../story/index.js";
import { heldBack, pausedNow, waitingForYou, workingNow } from "../../shared/desk.js";
import { sinceLine, stateLine } from "../../shared/report.js";
import { useBoss, useLink } from "./go.js";
import type { Place } from "./go.js";
import { GroupHead } from "./GroupHead.js";
import { Cross, Hold } from "./Marks.js";
import styles from "./Rail.module.css";

interface RailProps {
  readonly tasks: readonly Task[];
  readonly now: Time;
  /** What is open: a task, a project, or the settings. */
  readonly task?: string;
  readonly project?: string | undefined;
  readonly settings?: boolean;
  /** Opens a task on the same screen. Without it, the task is a new place. */
  readonly onSelect?: (id: string) => void;
}

/**
 * The way to everything, on every screen but Home. Tasks are first, with what
 * waits for the user before what works, then the projects and the settings. What
 * is open is a block that joins the column beside it.
 */
export function Rail({ tasks, now, task: open, project, settings = false, onSelect }: RailProps): ReactNode {
  const { world, go } = useBoss();
  const link = useLink();
  const row = (task: Task) => (
    <li key={task.id}>
      <button
        aria-current={task.id === open ? "page" : undefined}
        className={styles.row}
        onClick={() => {
          if (onSelect === undefined) {
            go({ at: "task", id: task.id });
          } else {
            onSelect(task.id);
          }
        }}
        type="button"
      >
        <span className={styles.edge}>{task.request !== undefined && <Hold />}</span>
        <span className={styles.name}>{task.name}</span>
        <span className={styles.time}>{task.request !== undefined ? span(now - task.request.since) : task.stopped !== undefined ? span(now - task.stopped) : task.hold === undefined ? sinceLine(task, now) : ""}</span>
        <span className={styles.line}>{task.request === undefined ? stateLine(task, now) : task.request.short}</span>
      </button>
    </li>
  );
  const place = (to: Place, name: string, current: boolean) => (
    <a aria-current={current ? "page" : undefined} className={`${styles.row} ${styles.place}`} {...link(to)}>
      <span className={styles.name}>{name}</span>
    </a>
  );
  return (
    <>
      <a className={styles.home} {...link({ at: "home" })}>
        <strong>Boss</strong>
        <span>All tasks</span>
      </a>
      <div className={`${styles.row} ${styles.ways}`}>
        {world.projects.length > 0 && <a {...link({ at: "home", start: true })}>Start a task</a>}
        <a aria-current={settings ? "page" : undefined} className={styles.settings} {...link({ at: "settings" })}>
          Settings
        </a>
      </div>
      <Group rows={waitingForYou(tasks).map(row)} title="Waiting for you" />
      <Group rows={workingNow(tasks).map(row)} title="Working" />
      <Group rows={heldBack(tasks).map(row)} title="Waiting to start" />
      <Group rows={pausedNow(tasks).map(row)} title="Paused" />
      <Group
        rows={(world.unreadable ?? []).map((u) => (
          <li className={styles.unread} key={u.id}>
            <Cross />
            <span className={styles.name}>{u.id}</span>
            <span className={styles.line}>{u.error}</span>
          </li>
        ))}
        title="Can't be read"
      />
      <Group rows={world.projects.map((p) => <li key={p.name}>{place({ at: "project", name: p.name }, p.name, p.name === project)}</li>)} title="Projects" />
    </>
  );
}

function Group({ title, rows }: { readonly title: string; readonly rows: readonly ReactNode[] }): ReactNode {
  return rows.length === 0 ? null : (
    <section>
      <GroupHead className={styles.band} count={rows.length} title={title} />
      <ul>{rows}</ul>
    </section>
  );
}
