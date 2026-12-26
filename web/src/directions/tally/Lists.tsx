import { useState } from "react";
import type { ReactNode } from "react";

import type { Row, Task } from "../../story/index.js";
import { heldBack } from "../../shared/desk.js";
import { useLink } from "./go.js";
import { GroupHead } from "./GroupHead.js";
import styles from "./Lists.module.css";
import { ProjectLink } from "./Project.js";

const step = 20;

export interface List {
  readonly title: string;
  readonly rows: readonly Row[];
  /** How many rows it opens with. */
  readonly first?: number;
}

/**
 * Tasks that no agent works on. A long list opens with its first rows, and the
 * rest makes the page longer. One row is never hidden, because the button would
 * take the same room.
 */
function Rows({ title, rows, first = 3, named }: List & { readonly named: boolean }): ReactNode {
  const [shown, setShown] = useState(first);
  const link = useLink();
  const rest = rows.length - shown;
  const seen = rest === 1 ? rows : rows.slice(0, shown);
  return (
    <section>
      <GroupHead count={rows.length} title={title} wide />
      <ul>
        {seen.map((row) => (
          <li className={styles.row} key={row.title}>
            {row.task === undefined ? (
              <span className={styles.name}>{row.title}</span>
            ) : (
              <a className={`${styles.name} ${styles.leads}`} {...link({ at: "task", id: row.task })}>
                {row.title}
              </a>
            )}
            {named && <ProjectLink className={styles.project} name={row.project} />}
            <span className={styles.detail}>{row.detail}</span>
          </li>
        ))}
      </ul>
      {rows.length > first + 1 && (
        <button
          className={styles.more}
          onClick={() => {
            setShown(rest > 1 ? Math.min(rows.length, shown + step) : first);
          }}
          type="button"
        >
          {rest <= 1 ? "Show fewer" : rest > step ? `Show ${step} more of ${rows.length}` : `Show ${rest} more`}
        </button>
      )}
    </section>
  );
}

/** One list below the other. Each has the full width, so none leaves a hole beside another. An empty one is left out. */
export function Lists({ lists, named = true }: { readonly lists: readonly List[]; /** Names the project of each task. */ readonly named?: boolean }): ReactNode {
  return lists.filter((l) => l.rows.length > 0).map((l) => <Rows key={l.title} named={named} {...l} />);
}

/** Tasks that were started and have no agent yet, as rows. */
export function heldRows(tasks: readonly Task[]): readonly Row[] {
  return heldBack(tasks).map((t) => ({ title: t.title, project: t.project, detail: t.doing ?? "Not started", task: t.id }));
}
