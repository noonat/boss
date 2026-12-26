import type { ReactNode } from "react";

import { waitingCase } from "../../story/index.js";
import styles from "./Attention.module.css";
import { tones, windowOf } from "./blocks.js";
import { Graph, Tint, toneNames } from "./Graph.js";
import { Hold, Yours } from "./Marks.js";
import { palette } from "./palette.js";
import rail from "./Rail.module.css";
import card from "./Request.module.css";
import text from "./text.module.css";

function Use({ title, paper = false, children }: { readonly title: string; readonly paper?: boolean; readonly children: ReactNode }): ReactNode {
  return (
    <section className={paper ? styles.paper : styles.concrete}>
      <h2>{title}</h2>
      <div className={styles.use}>{children}</div>
    </section>
  );
}

function Listed({ open = false }: { readonly open?: boolean }): ReactNode {
  return (
    <div className={rail.row} {...(open ? { "aria-current": true } : {})}>
      <span className={rail.edge}>
        <Hold />
      </span>
      <span className={rail.name}>{open ? "Card payments" : "Supplier prices"}</span>
      <span className={rail.time}>{open ? "13 min" : "46 min"}</span>
      <span className={rail.line}>{open ? "2 reviews are open in Eyeball" : "Step 2 failed 3 times"}</span>
    </div>
  );
}

/** The final colors: each value in both themes, and the places where the screens use the attention color. */
export function AttentionColor(): ReactNode {
  const { history, now } = waitingCase;
  const { from, to } = windowOf(waitingCase.from, now);
  return (
    <div data-direction="tally">
      <main className={styles.page}>
        <h1>The colors</h1>
        <section className={styles.paper}>
          <h2>Each color with its value in both themes</h2>
          <ul className={styles.palette}>
            {palette.map((c) => (
              <li key={c.token}>
                <span aria-hidden="true" className={styles.patch} style={{ background: `var(--${c.token})` }} />
                <span className={styles.name}>{c.name}</span>
                <span className={styles.quiet}>{c.use}</span>
                <span className={styles.values}>
                  <span>
                    Light <code className={text.code}>{c.light}</code>
                  </span>
                  <span>
                    Dark <code className={text.code}>{c.dark}</code>
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <Use paper title="The attention color in the task list and on the open task">
          <Listed />
          <Listed open />
        </Use>
        <Use title="The attention color at the end of a graph, at rest and while the graph is pointed at">
          {[false, true].map((colored) => (
            <Graph colored={colored} from={from} history={{ ...history, started: waitingCase.from }} key={String(colored)} label={colored ? "A graph that ends in the attention color, pointed at" : "A graph that ends in the attention color, at rest"} now={now} size="row" to={to}>
              <p className={styles.name}>{colored ? "While the graph is pointed at" : "At rest"}</p>
            </Graph>
          ))}
        </Use>
        <Use paper title="The attention color on a question in the conversation">
          <div className={card.card}>
            <p className={card.from}>Step 4 asked at 14:19</p>
            <h3 className={card.ask}>What should happen to the disputed payment?</h3>
          </div>
        </Use>
        <Use title="A task that is waiting now, and a confirmation that Boss will ask for later">
          <div className={styles.marks}>
            <strong>
              <Hold /> 3 waiting
            </strong>
            <span className={styles.quiet}>
              <Yours>You will confirm:</Yours> The printed list can be read
            </span>
          </div>
        </Use>
        <Use title="The attention color beside the focus ring, changed lines, and the kinds of action">
          <div className={styles.beside}>
            <span className={styles.block}>
              <Hold /> Attention
            </span>
            <span className={`${text.quietButton} ${styles.ring}`}>Focus ring</span>
            <span>
              <span className={styles.added}>+88</span> <span className={styles.removed}>−12</span>
            </span>
            <ul className={styles.kinds}>
              {tones.map((t) => (
                <li key={t}>
                  <Tint tone={t} />
                  {toneNames[t]}
                </li>
              ))}
            </ul>
          </div>
        </Use>
      </main>
    </div>
  );
}
