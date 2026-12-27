import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode, RefObject } from "react";

import { covered, scrollerOf, toTop, useFollow, useKeyboard } from "../../shared/scroll.js";
import { useFontsReady } from "../../shared/desk.js";
import { clock } from "../../story/index.js";
import { useColumns } from "./columns.js";
import { Edge } from "./Edge.js";
import styles from "./Frame.module.css";
import { useBoss } from "./go.js";
import type { Notice } from "./go.js";
import { Chevron, Hold } from "./Marks.js";

/** What a phone shows between the line at the top and the message box. A laptop shows all of it. */
export type View = "talk" | "side" | "tasks";

export interface Line {
  /** Which conversation this is. */
  readonly name: string;
  /** What it does now. */
  readonly state: string;
  /** How long that has run. It stays whole when the words before it are cut. */
  readonly time?: string | undefined;
  /** It has stopped for the user. */
  readonly held: boolean;
  /** What the line opens. */
  readonly opens: string;
  /** What it leads back to, when that is a place of its own and not only the end of this one. */
  readonly closes?: string;
  /** There is nothing to open. */
  readonly fixed?: boolean;
  /** Leaves this screen, in the place of opening the other part of it. */
  readonly leave?: () => void;
}

interface FrameProps {
  /** Changes when another task is shown. */
  readonly id: string;
  readonly view: View;
  readonly onView: (view: View) => void;
  readonly line: Line;
  /** How many other tasks need the user. */
  readonly others: number;
  readonly rail?: ReactNode;
  readonly title: ReactNode;
  /** The line on a phone has the name already, so the title does not say it again there. */
  readonly led?: boolean;
  readonly side: ReactNode;
  readonly sideLabel: string;
  /** What the last column has, if that is not a conversation. A form opens at its top. */
  readonly form?: string | undefined;
  readonly talk: ReactNode;
  readonly composer: ReactNode;
  readonly list: RefObject<HTMLDivElement | null>;
  readonly root: RefObject<HTMLDivElement | null>;
  readonly asked?: string | undefined;
  /** Opens the plan with its open step at the top, and not with the next step in view. */
  readonly atStep?: boolean;
  readonly from?: number | undefined;
  /** Draws a keyboard of this height, for a mockup. */
  readonly keyboard?: number | undefined;
}

function noticeWords(notice: Notice): string {
  switch (notice.kind) {
    case "offline":
      return `No connection to Boss since ${clock(notice.since)}. This page shows what it had then.`;
    case "starting":
      return "Boss is starting. It refuses every action until it is ready.";
    case "updated":
      return "Boss was updated. This page loads again when you have sent or cleared your text.";
  }
}

/**
 * The columns of every screen. On a laptop each column is one scroll area from
 * its top edge to its bottom edge, and nothing inside it scrolls up or down. On
 * a phone the page scrolls, one line stays at the top, and the message box stays
 * at the bottom.
 */
export function Frame({ id, view, onView, line, others, rail, title, led = false, side, sideLabel, form, talk, composer, list, root, asked, atStep = false, from, keyboard }: FrameProps): ReactNode {
  useKeyboard();
  const columns = useColumns();
  const fonts = useFontsReady();
  const { notice } = useBoss();
  const top = useRef<HTMLParagraphElement>(null);
  const [tall, setTall] = useState(0);
  // The line at the top of a phone stays below this one, which can take two lines there.
  useLayoutEffect(() => {
    const el = top.current;
    if (el === null) {
      return;
    }
    const seen = new ResizeObserver(() => {
      setTall(el.offsetHeight);
    });
    seen.observe(el);
    return () => {
      seen.disconnect();
    };
  }, [notice]);
  const places = useRef<Record<string, number>>({});
  const [shown, setShown] = useState(false);
  useFollow({ root, thread: list, shown: shown && form === undefined && !(`${id} talk` in places.current), asked, id, from });

  const go = useCallback(
    (next: View) => {
      places.current[`${id} ${view}`] = window.scrollY;
      onView(next);
    },
    [id, view, onView],
  );

  // The plan opens with the next step in view, and never past the start of the one that is open.
  useLayoutEffect(() => {
    setShown(true);
    const base = root.current;
    const pane = base?.querySelector<HTMLElement>("[data-side]");
    if (base === null || pane === null || pane === undefined) {
      return;
    }
    const box = scrollerOf(pane);
    const phone = box === document.scrollingElement;
    const place = places.current[`${id} ${view}`];
    if (phone && view === "talk" && form !== undefined && place === undefined) {
      const here = base.querySelector<HTMLElement>("[data-here]");
      if (here === null) {
        window.scrollTo(0, 0);
      } else {
        toTop(base, here);
      }
      return;
    }
    if (phone && (view === "talk" || view === "tasks" || place !== undefined)) {
      if (view === "tasks" || place !== undefined) {
        window.scrollTo(0, view === "tasks" ? 0 : (place ?? 0));
      }
      return;
    }
    if (document.querySelector('[data-note="open"]') !== null && phone) {
      return;
    }
    // A question that the plan opens with, such as whether to remove the task.
    const here = pane.querySelector<HTMLElement>("[data-here]");
    if (here !== null) {
      toTop(base, here);
      return;
    }
    const step = pane.querySelector<HTMLElement>('[aria-current="step"]');
    const next = pane.querySelector<HTMLElement>("[data-next]");
    if (step === null) {
      if (phone && view === "side") {
        window.scrollTo(0, 0);
      }
      return;
    }
    box.scrollTop = 0;
    const cover = phone ? covered(base) : { top: 0, bottom: 0 };
    const top = phone ? 0 : box.getBoundingClientRect().top;
    const over = (next?.getBoundingClientRect().bottom ?? 0) - top - (box.clientHeight - cover.bottom);
    const most = step.getBoundingClientRect().top - top - cover.top - 8;
    if (atStep || over > most) {
      toTop(base, step);
    } else if (over > 0) {
      box.scrollTop = over + 1;
    }
  }, [id, view, atStep, fonts, root, form, tall]);

  const own = view === "side" && rail !== undefined ? false : view !== "talk";
  return (
    <div
      className={`${styles.screen} ${rail === undefined ? styles.two : ""} ${form === undefined ? "" : styles.form} ${led ? styles.led : ""} ${notice === undefined ? "" : styles.noticed}`}
      data-direction="tally"
      data-leaves={line.leave !== undefined}
      data-view={view}
      ref={root}
      style={{ "--rail": `${columns.width.rail}px`, "--plan": `${columns.width.plan}px`, "--home": `${columns.width.home}px`, "--notice": `${tall}px`, ...(keyboard === undefined ? {} : { "--typing": `${keyboard}px` }) } as CSSProperties}
      {...(keyboard === undefined ? {} : { "data-typing": true })}
    >
      {notice !== undefined && (
        <p className={styles.notice} data-stays="notice" ref={top} role="status">
          {noticeWords(notice)}
        </p>
      )}
      <div className={`${styles.stays} ${own && rail === undefined ? styles.none : ""}`} data-stays="top">
        <button
          {...(line.leave === undefined ? { "aria-expanded": view !== "talk" } : {})}
          className={styles.where}
          disabled={line.fixed === true && view !== "tasks"}
          onClick={() => {
            if (line.leave !== undefined && view === "talk") {
              line.leave();
              return;
            }
            go(view === "talk" || (view === "tasks" && line.fixed === true) ? "side" : "talk");
          }}
          type="button"
        >
          <span className={styles.edge}>{line.held && <Hold />}</span>
          <span className={styles.name}>{line.name}</span>
          <span className={styles.state}>
            <span>{line.state}</span>
            {line.time !== undefined && <span className={styles.time}>{line.time}</span>}
          </span>
          {(line.fixed !== true || view === "tasks") && (
            <span className={styles.opens}>
              {view === "talk" ? line.opens : view === "side" && line.closes !== undefined ? line.closes : "Close"}
              {(view !== "side" || line.closes === undefined) && line.leave === undefined && <Chevron open={view !== "talk"} />}
            </span>
          )}
        </button>
        {rail !== undefined && (
          <button
            aria-expanded={view === "tasks"}
            className={styles.tasks}
            onClick={() => {
              go(view === "tasks" ? (line.closes === undefined && line.fixed !== true ? "talk" : "side") : "tasks");
            }}
            type="button"
          >
            {others > 0 && <Hold />}
            {others > 0 ? `${others} ${line.held ? "more" : "waiting"}` : "Tasks"}
          </button>
        )}
      </div>
      {rail !== undefined && (
        <nav aria-label="Tasks" className={styles.rail} data-column="rail">
          {rail}
        </nav>
      )}
      <main className={styles.main}>
        <section aria-label={sideLabel} className={styles.side} data-column="plan">
          <header className={styles.title}>{title}</header>
          <div className={styles.pane} data-side key={id}>
            {side}
          </div>
        </section>
        <section aria-label={form ?? "Conversation"} className={styles.talk} data-column="talk">
          <div className={styles.thread}>{talk}</div>
          {composer}
        </section>
      </main>
      {rail === undefined ? (
        <Edge column="home" columns={columns} from={0} label={`Width of the column ${sideLabel}`} />
      ) : (
        <>
          <Edge column="rail" columns={columns} from={0} label="Width of the task list" />
          <Edge column="plan" columns={columns} from={columns.width.rail} label={`Width of the column ${sideLabel}`} />
        </>
      )}
      {keyboard !== undefined && (
        <div aria-hidden="true" className={styles.keyboard}>
          The phone's keyboard
        </div>
      )}
    </div>
  );
}
