import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";

import { clock, count, shares, span, stretches, tallied, totals, verb } from "../../story/index.js";
import type { Action, ActivityState, History, Stretch, Time } from "../../story/index.js";
import { blocks, cell, chief, near, toneOf, tones } from "./blocks.js";
import type { Tone, Unit } from "./blocks.js";
import styles from "./Graph.module.css";
import { Popover, usePointed } from "./Popover.js";
import text from "./text.module.css";
import { useWidth } from "./useWidth.js";

export const stateNames: Readonly<Record<ActivityState, string>> = { acting: "Acting", thinking: "Thinking", idle: "Idle", waiting: "Waiting for you" };

const heights = { step: 44, row: 22 } as const;
/** The low level, as a share of the height. */
const low = { step: 13, row: 7 } as const;

/** The mark of one state, drawn as the graph draws it. */
export function Swatch({ state }: { readonly state: ActivityState }): ReactNode {
  const h = 14;
  return (
    <svg aria-hidden="true" className={styles.swatch} height={h} shapeRendering="crispEdges" width="11">
      {state === "acting" && [0, 3, 6].map((x) => <rect className={styles.acting} height={h} key={x} width={x === 6 ? 5 : 2} x={x} y="0" />)}
      {state === "thinking" && <rect className={styles.thinking} height="5" width="11" x="0" y={h - 5} />}
      {state === "idle" && <rect className={styles.idle} height="1" width="11" x="0" y={h - 1} />}
      {state === "waiting" && <rect className={styles.waiting} height={h} width="8" x="0" y="0" />}
    </svg>
  );
}

export const toneNames: Readonly<Record<Tone, string>> = { read: "Read", search: "Search", edit: "Edit", run: "Run", failed: "Failed" };

/** The color of a kind of action, next to its word. */
export function Tint({ tone }: { readonly tone: Tone }): ReactNode {
  return <i aria-hidden="true" className={`${styles.tint} ${styles[tone]}`} />;
}

/** The color of a block's action. */
export function toneIn(unit: Unit): Tone | undefined {
  const action = chief(unit.parts.flatMap((p) => p.actions));
  return unit.state !== "acting" || action === undefined ? undefined : toneOf(action);
}

/** Only the kinds that are drawn. */
function Key({ units }: { readonly units: readonly Unit[] }): ReactNode {
  const seen = new Set(units.map(toneIn));
  return (
    <ul aria-hidden="true" className={styles.key}>
      {tones.map((t) =>
        seen.has(t) ? (
          <li key={t}>
            <Tint tone={t} />
            {toneNames[t]}
          </li>
        ) : null,
      )}
    </ul>
  );
}

const paths = (a: Action) => a.kind === "run" || a.kind === "search" || /[./]/.test(a.target);

/** The end of a path says more than its start, and there is one line for it. */
const short = (a: Action) => (a.kind === "run" ? a.target : a.target.split("/").slice(-2).join("/"));

function Call({ action }: { readonly action: Action }): ReactNode {
  return (
    <>
      {verb(action)} {paths(action) ? <code className={text.code}>{short(action)}</code> : action.target}
    </>
  );
}

/** How a call ended. */
const ended = (a: Action) => (a.running === true ? "not finished" : a.result);

const lasting = (s: Stretch) => span(Math.max(1, s.to - s.from));

interface Words {
  readonly head: string;
  readonly body: ReactNode;
  /** How it ended. This stays whole when the body is cut. */
  readonly end?: string | undefined;
  readonly spoken: string;
}

function wordsFor(unit: Unit): Words {
  const [part] = unit.parts;
  const actions = unit.parts.flatMap((p) => p.actions);
  if (part === undefined) {
    return { head: "", body: "", spoken: "" };
  }
  const when = clock(part.from);
  if (unit.state === "waiting") {
    return { head: `${when} Waiting for you, ${lasting(part)}`, body: "The agent stopped here", spoken: `${when}. Waiting for you for ${lasting(part)}.` };
  }
  if (unit.state !== "acting") {
    const why = part.why ?? (unit.state === "thinking" ? "The model is working, and no tool is running" : "The agent was not working");
    return { head: `${when} ${stateNames[unit.state]} for ${lasting(part)}`, body: why, spoken: `${when}. ${stateNames[unit.state]} for ${lasting(part)}. ${why}.` };
  }
  const [only] = actions;
  if (actions.length === 1 && only !== undefined) {
    return {
      head: `${when} Acting for ${lasting(part)}`,
      body: <Call action={only} />,
      end: ended(only),
      spoken: `${when}. Acting for ${lasting(part)}. ${verb(only)} ${only.target}${only.result === undefined ? "" : `, ${only.result}`}.`,
    };
  }
  const seconds = unit.parts.reduce((total, p) => total + p.to - p.from, 0);
  const together = unit.parts.length === 1 ? " at once" : "";
  const last = chief(actions);
  if (last === undefined) {
    return { head: when, body: "", spoken: when };
  }
  return {
    head: `${when} ${count(actions.length, "action")}${together}, ${span(Math.max(1, seconds))}`,
    end: last.failed === true ? ended(last) : undefined,
    body: (
      <>
        <Call action={last} /> and {actions.length - 1} more
      </>
    ),
    spoken: `${when}. ${actions.length} actions${together} in ${span(seconds)}: ${tallied(actions)}.`,
  };
}

/** What a block was, in words, with its color beside them and what the other colors are. Every graph says it in this form. */
export function Detail({ unit, units }: { readonly unit: Unit; readonly units: readonly Unit[] }): ReactNode {
  const tone = toneIn(unit);
  const words = wordsFor(unit);
  return (
    <>
      <p className={styles.head}>{words.head}</p>
      <p className={styles.body}>
        {tone !== undefined && <Tint tone={tone} />}
        <span>{words.body}</span>
        {words.end !== undefined && <span className={styles.end}>{words.end}</span>}
      </p>
      <Key units={units} />
    </>
  );
}

export interface GraphProps {
  readonly history: History;
  readonly from: Time;
  /** The end of the axis, which can be later than now. */
  readonly to: Time;
  readonly now: Time;
  readonly size: "step" | "row";
  /** What it is a graph of, for a reader who cannot see it. */
  readonly label: string;
  /** Times that get a line and a label. */
  readonly marks?: readonly { readonly at: Time; readonly label: string }[] | undefined;
  /** What stands under the graph. Without an axis these words belong to the graph, and the detail opens under them. */
  readonly children: ReactNode;
  /** Draws its own axis under it. Rows on a shared axis do not. */
  readonly axis?: boolean;
  /** How long each state lasted, which is also what the levels are called. */
  readonly sums?: boolean;
  /** It is about something that has ended, so its axis ends in a time and not in "Now". */
  readonly over?: boolean;
  /** An action that is pointed at somewhere else. Its block takes its color. */
  readonly lit?: Action | undefined;
  /** Keeps the colors that it has while it is pointed at, to compare them. */
  readonly colored?: boolean;
}

/**
 * What an agent did over time. High is acting, low is thinking, a line is idle,
 * and a block in the attention color is where it stopped for the user.
 */
export function Graph({ history, from, to, now, size, label, marks = [], children, axis = false, sums = false, over = false, lit, colored = false }: GraphProps): ReactNode {
  const [box, width] = useWidth<HTMLDivElement>(414);
  const under = useRef<HTMLDivElement>(null);
  const { at, by, point: setAt, end } = usePointed();
  const [held, setHeld] = useState(false);
  // A press anywhere else ends the detail that a tap has opened.
  useEffect(() => {
    if (!held) {
      return;
    }
    const away = (e: globalThis.PointerEvent) => {
      const on = e.target as Element;
      if (box.current?.contains(on) !== true && on.closest("[data-detail]") === null) {
        setHeld(false);
        end();
      }
    };
    document.addEventListener("pointerdown", away);
    return () => {
      document.removeEventListener("pointerdown", away);
    };
  }, [held, box, end]);

  const h = heights[size];
  const cells = Math.max(10, Math.floor(width / cell));
  const seconds = (to - from) / cells;
  const list = stretches(history, from, now);
  const units = blocks(list, from, seconds, cells);
  const index = at === undefined ? -1 : units.findLastIndex((u) => u.a <= at);
  const unit = units[Math.max(0, index)];
  const words = at === undefined || unit === undefined ? undefined : wordsFor(unit);
  const sum = totals(list);
  const said = shares(sum);
  const place = (t: Time) => ((t - from) / (to - from)) * 100;

  const point = (e: PointerEvent<HTMLDivElement>) => {
    const x = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left) / cell);
    // A finger is wider than a block, so the nearest block is what it means.
    const reach = e.pointerType === "mouse" ? 1 : 4;
    setAt(near(units, x, reach)?.a ?? Math.max(0, x), e.pointerType === "mouse" ? "mouse" : "touch");
  };
  const keys = (e: KeyboardEvent) => {
    const here = index < 0 ? units.length - 1 : index;
    const next = { ArrowLeft: here - 1, ArrowRight: here + 1, ArrowUp: here + 1, ArrowDown: here - 1, Home: 0, End: units.length - 1 }[e.key];
    if (next !== undefined) {
      e.preventDefault();
      setAt(units[Math.min(units.length - 1, Math.max(0, next))]?.a ?? 0, "keys");
    }
  };
  const y = h - low[size];
  const found = lit === undefined ? undefined : units.find((u) => u.parts.some((p) => p.actions.some((a) => a.at === lit.at && a.kind === lit.kind && a.target === lit.target)));
  // A block takes a color while its graph is pointed at, and only then.
  const tint = (u: Unit) => {
    const tone = u === found && lit !== undefined ? toneOf(lit) : words === undefined && !colored ? undefined : toneIn(u);
    return tone === undefined ? "" : (styles[tone] ?? "");
  };
  const mark = words === undefined ? found : unit;
  return (
    <div className={`${styles.graph} ${styles[size]}`} {...(axis ? {} : { ref: under })}>
      <div {...(axis ? { ref: under } : {})}>
        <div
          aria-label={label}
          aria-valuemax={Math.max(0, units.length - 1)}
          aria-valuemin={0}
          aria-valuenow={index < 0 ? Math.max(0, units.length - 1) : index}
          aria-valuetext={words?.spoken ?? `${stateNames.acting} ${said.acting}, ${stateNames.thinking.toLowerCase()} ${said.thinking}, ${stateNames.idle.toLowerCase()} ${said.idle} since ${clock(from)}`}
          className={styles.field}
          onBlur={end}
          onFocus={(e) => {
            if (e.currentTarget.matches(":focus-visible")) {
              setAt(units.at(-1)?.a ?? 0, "keys");
            }
          }}
          onKeyDown={keys}
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse") {
              setHeld(true);
            }
            point(e);
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") {
              end();
            }
          }}
          onPointerMove={point}
          onTouchEnd={(e) => {
            // The page can scroll to make room for the detail, and the tap would then press the row that is under the finger.
            if (e.cancelable) {
              e.preventDefault();
            }
          }}
          ref={box}
          role="slider"
          tabIndex={0}
        >
          <svg aria-hidden="true" className={styles.drawing} height={h + 6} shapeRendering="crispEdges" width={width}>
            {size === "row" && marks.map((m) => <rect className={styles.grid} height={h} key={m.at} width="1" x={Math.round((place(m.at) / 100) * width)} y="0" />)}
            {units.map((u) => {
              const x = u.a * cell;
              const w = (u.b - u.a + 1) * cell;
              return (
                <g key={`${u.a} ${u.state}`}>
                  {(u.state === "acting" || u.state === "thinking") && <rect className={styles.thinking} height={h - y} width={w} x={x} y={y} />}
                  {u.state === "acting" && <rect className={`${styles.acting} ${tint(u)}`} height={h} width={w - 1} x={x} y="0" />}
                  {u.state === "idle" && <rect className={styles.idle} height="1" width={w} x={x} y={h - 1} />}
                  {/* It reaches below the line that the others stand on, because without color it looks like a call. */}
                  {u.state === "waiting" && <rect className={styles.waiting} height={h + 6} width="9" x={x} y="0" />}
                </g>
              );
            })}
            {size === "step" && marks.map((m) => <rect className={styles.acting} height="6" key={m.at} width="2" x={Math.floor((m.at - from) / seconds) * cell} y={h} />)}
            {mark !== undefined && <rect className={styles.here} height="3" width={Math.max(6, (mark.b - mark.a + 1) * cell - 1)} x={Math.max(0, mark.a * cell - (mark.b === mark.a ? 2 : 0))} y={h + 2} />}
          </svg>
        </div>
        {axis && (
          <div className={styles.axis}>
            <span>{clock(from)}</span>
            {marks.map((m) => (
              <span className={styles.mark} key={m.at} style={{ insetInlineStart: `${place(m.at)}%` }}>
                {m.label}
              </span>
            ))}
            <span className={styles.mark} style={place(Math.min(now, history.waiting ?? now)) > 88 ? { insetInlineEnd: 0 } : { insetInlineStart: `${place(Math.min(now, history.waiting ?? now))}%` }}>
              {history.waiting !== undefined ? clock(history.waiting) : over ? clock(now) : "Now"}
            </span>
          </div>
        )}
      </div>
      {sums && (
        <ul aria-label="Total times" className={styles.sums}>
          {(["acting", "thinking", "idle"] as const).map((s) =>
            s === "idle" && sum.idle < 1 ? null : (
              <li key={s}>
                <Swatch state={s} />
                {stateNames[s]} <b>{said[s]}</b>
              </li>
            ),
          )}
        </ul>
      )}
      <div className={styles.words}>{children}</div>
      {words !== undefined && unit !== undefined && (
        <Popover
          by={by}
          onClose={() => {
            setHeld(false);
            end();
          }}
          under={under}
        >
          <Detail unit={unit} units={units} />
        </Popover>
      )}
    </div>
  );
}
