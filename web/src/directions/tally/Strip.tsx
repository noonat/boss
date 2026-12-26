import type { PointerEvent, ReactNode } from "react";

import type { Step } from "../../story/index.js";
import { cell, joined, near } from "./blocks.js";
import { Detail, toneIn } from "./Graph.js";
import graph from "./Graph.module.css";
import { Popover, usePointed } from "./Popover.js";
import styles from "./Strip.module.css";
import { useWidth } from "./useWidth.js";

const height = 8;
const low = 3;

interface StripProps {
  readonly step: Step;
  /** The working time that fills the whole row. It is the same for every step of a plan. */
  readonly full: number;
}

/**
 * What a finished step did, at the lower edge of its row. Its length is the time
 * that the row says, so waits for the user between two attempts are cut out.
 *
 * It lies over the row's padding and adds no height. A mouse can point at it. It
 * is not a control of its own, because it is inside the row's button. The opened
 * step has the same graph as a control, with its times.
 */
export function Strip({ step, full }: StripProps): ReactNode {
  const [box, width] = useWidth<HTMLSpanElement>(414);
  const { at, by, point, end } = usePointed();
  const units = joined(step.attempts, full / Math.max(10, Math.floor(width / cell)));
  const here = at === undefined ? undefined : near(units, at, 1);
  return (
    <span
      aria-hidden="true"
      className={styles.strip}
      onPointerLeave={end}
      onPointerMove={(e: PointerEvent<HTMLSpanElement>) => {
        if (e.pointerType === "mouse") {
          point(Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left) / cell), "mouse");
        }
      }}
      ref={box}
    >
      <svg height={height + 2} shapeRendering="crispEdges" width={width}>
        {units.map((u) => {
          const tone = here === undefined ? undefined : toneIn(u);
          return u.state === "acting" ? (
            <rect className={tone === undefined ? styles.acting : graph[tone]} height={height} key={u.a} width={(u.b - u.a + 1) * cell - 1} x={u.a * cell} y="0" />
          ) : (
            <rect className={styles.thinking} height={u.state === "thinking" ? low : 1} key={u.a} width={(u.b - u.a + 1) * cell} x={u.a * cell} y={height - (u.state === "thinking" ? low : 1)} />
          );
        })}
        {here !== undefined && <rect className={graph.here} height="2" width={Math.max(5, (here.b - here.a + 1) * cell - 1)} x={here.a * cell} y={height} />}
      </svg>
      {here !== undefined && (
        <Popover by={by} onClose={end} under={box}>
          <Detail unit={here} units={units} />
        </Popover>
      )}
    </span>
  );
}
