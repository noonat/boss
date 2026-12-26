import type { ReactNode } from "react";

import { cases } from "../../story/index.js";
import type { Case } from "../../story/index.js";
import { lastHour, windowOf } from "./blocks.js";
import { Graph } from "./Graph.js";
import styles from "./States.module.css";

const hint = "Point at the graph, tap it, or use the arrow keys to see what happened at each time.";

function One({ item }: { readonly item: Case }): ReactNode {
  const { from, to } = windowOf(item.from, item.now);
  const hour = lastHour(item.now);
  return (
    <li className={styles.case}>
      <div className={styles.words}>
        <h2>{item.title}</h2>
        <p>{item.words}</p>
      </div>
      <div className={styles.step}>
        <Graph axis from={from} history={{ ...item.history, started: item.from }} label={`${item.title}, in the open step`} marks={item.again} now={item.now} size="step" sums to={to}>
          <p className={styles.hint}>{hint}</p>
        </Graph>
      </div>
      <div className={styles.row}>
        <Graph axis from={hour.from} history={{ ...item.history, started: item.from }} label={`${item.title}, on Home`} now={item.now} size="row" to={hour.to}>
          <p className={styles.hint}>The same history on Home, in a graph of one hour</p>
        </Graph>
      </div>
    </li>
  );
}

/** The graph by itself, at the two sizes that the screens use. */
export function AllStates(): ReactNode {
  return (
    <div data-direction="tally">
    <main className={styles.page}>
      <h1>The activity graph</h1>
      <p className={styles.sizes}>
        <span>In the open step</span>
        <span>On Home</span>
      </p>
      <ul>
        {cases.map((item) => (
          <One item={item} key={item.title} />
        ))}
      </ul>
    </main>
    </div>
  );
}
