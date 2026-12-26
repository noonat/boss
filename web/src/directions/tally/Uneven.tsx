import type { ReactNode } from "react";

import { finished, older, paused, queued, stalled, waiting } from "../../story/index.js";
import type { Row } from "../../story/index.js";
import { Lists } from "./Lists.js";
import { busyFirst } from "./busy.js";
import styles from "./Uneven.module.css";

const idle = [...waiting, ...queued, ...paused, ...stalled];
const done = [...finished, ...older];

const cases: readonly { readonly title: string; readonly words: string; readonly not: readonly Row[]; readonly done: readonly Row[] }[] = [
  { title: "One and many", words: "One task isn't running, and 14 tasks have finished.", not: queued, done },
  { title: "Many and one", words: "Seven tasks aren't running, and one of them has a long name.", not: [...stalled, ...waiting, ...queued, ...paused], done: finished.slice(0, 1) },
  { title: "None and two", words: "No task is waiting, so the heading Not running is left out.", not: [], done: finished },
  { title: "Three and none", words: "Three tasks aren't running, and no task has finished yet.", not: idle.slice(0, 3), done: [] },
  { title: "One over the limit", words: "The lists have six and four rows, and their last row is shown because a button would take the same space.", not: idle.slice(0, 6), done: done.slice(0, 4) },
];

/** The lower part of Home by itself, with the counts that are hard to lay out. */
export function UnevenLists(): ReactNode {
  return (
    <div data-direction="tally">
    <main className={styles.page}>
      <h1>The lists Not running and Finished with uneven counts</h1>
      <ul className={styles.cases}>
        {cases.map((c) => (
          <li key={c.title}>
            <p className={styles.words}>
              <strong>{c.title}.</strong> {c.words}
            </p>
            <Lists
              lists={[
                { title: "Not running", rows: c.not, first: busyFirst },
                { title: "Finished", rows: c.done },
              ]}
            />
          </li>
        ))}
      </ul>
    </main>
    </div>
  );
}
