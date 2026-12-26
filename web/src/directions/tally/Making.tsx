import type { ReactNode } from "react";

import { span } from "../../story/index.js";
import type { Making, Task } from "../../story/index.js";
import { Cross, Mark } from "./Marks.js";
import styles from "./Making.module.css";

type Stand = { readonly state: "done" | "doing" | "open" | "failed"; readonly words: string };

/** Where each repository is. Boss fetches all of them first and runs their setup commands after that. */
function standOf(making: Making, i: number): Stand {
  const { repos, from: gone, failed } = making;
  const repo = repos[i];
  if (repo === undefined) {
    return { state: "open", words: "" };
  }
  if (failed !== undefined) {
    const at = repos.findIndex((r) => r.name === failed.repo);
    return i === at ? { state: "failed", words: "Fetch failed" } : { state: "open", words: i < at ? "Removed" : "Not started" };
  }
  const fetchFrom = repos.slice(0, i).reduce((sum, r) => sum + r.fetch, 0);
  const setupFrom = repos.reduce((sum, r) => sum + r.fetch, 0) + repos.slice(0, i).reduce((sum, r) => sum + (r.setup?.seconds ?? 0), 0);
  if (gone < fetchFrom) {
    return { state: "open", words: "Not started" };
  }
  if (gone < fetchFrom + repo.fetch) {
    return { state: "doing", words: "Fetching" };
  }
  if (repo.setup === undefined || gone >= setupFrom + repo.setup.seconds) {
    return { state: "done", words: "Ready" };
  }
  return gone < setupFrom ? { state: "doing", words: `Checked out. Next: ${repo.setup.run}` } : { state: "doing", words: `Running ${repo.setup.run}` };
}

const labels = { done: "Done", doing: "In progress", open: "Not started" } as const;

/** The workspace of a new task while it is created. It has the place and the look of the open step. */
export function MakingView({ making, folder }: { readonly making: Making; readonly folder: string }): ReactNode {
  const failed = making.failed !== undefined;
  return (
    <section aria-label="Workspace" className={styles.making}>
      <div className={styles.row}>
        <h2>{failed ? "The workspace was not created" : "Creating the workspace"}</h2>
        {!failed && <span className={styles.clock}>{span(making.from)}</span>}
      </div>
      <p className={styles.folder}>{folder}</p>
      <ul>
        {making.repos.map((r, i) => {
          const { state, words } = standOf(making, i);
          return (
            <li key={r.name}>
              {state === "failed" ? <Cross /> : <Mark label={labels[state]} state={state} />}
              <span className={styles.name}>{r.name}</span>
              <span className={styles.words}>{words}</span>
            </li>
          );
        })}
      </ul>
      {!failed && <p className={styles.words}>The agent starts when every repository is ready.</p>}
    </section>
  );
}

/** Why a task that was started has no agent yet. */
export function HoldView({ task }: { readonly task: Task }): ReactNode {
  return (
    <section aria-label="Not started" className={styles.making}>
      <h2>{task.doing}</h2>
      <p>{task.hold}</p>
      <p className={styles.words}>Boss creates the workspace when the {task.kind} starts, so the task doesn't cost anything until then.</p>
    </section>
  );
}
