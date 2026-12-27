import { useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { clock, cost, effortNames, efforts, effortsOf, money, runnerModels, refusal, span, waited } from "../../story/index.js";
import type { Effort, Model, Task, Time } from "../../story/index.js";
import { Grow } from "../../shared/Grow.js";
import { Problem } from "./Fields.js";
import styles from "./Composer.module.css";
import { Chevron } from "./Marks.js";
import text from "./text.module.css";

/** What is known about the agent that a message goes to. */
export interface Meter {
  readonly model: Model;
  readonly effort: Effort;
  /** Tokens in thousands. A backend that reports none leaves this out. */
  readonly context: { readonly used: number; readonly of: number; readonly fresh: number };
  readonly cost: number;
  readonly limit?: number;
  /** A conversation with no limit counts what it cost today. */
  readonly turnSince?: Time | undefined;
  readonly started?: Time;
  readonly waited?: number;
  /** The model that works now keeps its own until this is over. */
  readonly running?: string | undefined;
}

export function meterOf(task: Task, now: Time, running?: string): Meter {
  return {
    model: task.model,
    effort: task.effort,
    context: task.context,
    cost: cost(task),
    limit: task.limit,
    turnSince: task.request === undefined ? task.turnSince : undefined,
    started: task.started,
    waited: waited(task, now),
    running,
  };
}

interface SetupProps {
  readonly setup: Pick<Meter, "model" | "effort">;
  readonly onSetup: (next: Pick<Meter, "model" | "effort">) => void;
}

/** Model and effort are about the next message, so they can be changed where it is written. */
function Setup({ setup, onSetup }: SetupProps): ReactNode {
  return (
    <>
      <span className={styles.pick}>
        <select
          aria-label="Model for the next message"
          onChange={(e) => {
            onSetup({ ...setup, model: runnerModels.find((m) => m === e.target.value) ?? setup.model });
          }}
          value={setup.model}
        >
          {runnerModels.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <Chevron />
      </span>
      <span className={styles.pick}>
        <span aria-hidden="true">Effort</span>
        <select
          aria-label="Effort for the next message"
          onChange={(e) => {
            onSetup({ ...setup, effort: efforts.find((m) => m === e.target.value) ?? setup.effort });
          }}
          value={setup.effort}
        >
          {effortsOf(setup.model).map((m) => (
            <option key={m} value={m}>
              {effortNames[m]}
            </option>
          ))}
        </select>
        <Chevron />
      </span>
    </>
  );
}

const percent = (part: number, whole: number) => Math.round((part / whole) * 100);

/** Every number with all of its words. */
function Full({ meter, now }: { readonly meter: Meter; readonly now: Time }): ReactNode {
  const used = percent(meter.context.used, meter.context.of);
  const fresh = percent(meter.context.fresh, meter.context.of);
  return (
    <dl className={styles.full}>
      <div>
        <dt>{used}% of the context is used</dt>
        <dd>
          <span aria-hidden="true" className={styles.gauge}>
            <span style={{ inlineSize: `${used}%` }} />
            <i style={{ insetInlineStart: `${fresh}%` }} />
          </span>
          The session has used {meter.context.used},000 of {meter.context.of},000 tokens. Boss starts a new session at {fresh}%.
        </dd>
      </div>
      <div>
        <dt>
          {money(meter.cost)} {meter.limit === undefined ? "today" : `of the $${meter.limit} limit`}
        </dt>
        <dd>{meter.turnSince === undefined ? "This cost includes every turn." : "The current turn's cost is added when the turn ends."}</dd>
      </div>
      {meter.turnSince !== undefined && (
        <div>
          <dt>{span(now - meter.turnSince)} in this turn</dt>
          <dd>The turn began at {clock(meter.turnSince)}.</dd>
        </div>
      )}
      {meter.started !== undefined && (
        <div>
          <dt>{span(now - meter.started)} for the whole task</dt>
          <dd>{(meter.waited ?? 0) >= 60 ? `For ${span(meter.waited ?? 0)} of this time, the task was waiting for you.` : "The task hasn't had to wait for you."}</dd>
        </div>
      )}
      {meter.running !== undefined && (
        <div>
          <dt>Model and effort</dt>
          <dd>
            A change applies to your next message. {meter.running} continues with <span className={styles.whole}>{meter.model}</span> at {effortNames[meter.effort]} effort.
          </dd>
        </div>
      )}
    </dl>
  );
}

interface ComposerProps {
  readonly to: string;
  readonly value: string;
  readonly onChange: (text: string) => void;
  readonly onSend: () => void;
  /** When the message arrives, if that is not at once. */
  readonly note?: string | undefined;
  readonly meter: Meter;
  readonly now: Time;
  /** Stands above the box, such as *Continue* for a task that is paused. */
  readonly above?: ReactNode;
  /** Send was pressed already, for a mockup of a message that Boss refuses. */
  readonly tried?: boolean;
  /** The message was sent, and Boss has not answered. */
  readonly unsent?: boolean;
  /** Stops the task (TASK-13). Set while there is something to stop. */
  readonly onStopTask?: (() => void) | undefined;
  /** The details are open from the start. */
  readonly details?: boolean;
}

/**
 * The message box at the end of the conversation. It stays at the bottom of the
 * column, and it is part of what scrolls there. A message that has grown past
 * half of the column stops staying, because its start could not be reached
 * otherwise.
 */
export function Composer({ to, value, onChange, onSend, note, meter, now, above, tried = false, unsent = false, onStopTask, details = false }: ComposerProps): ReactNode {
  const id = useId();
  const box = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(details);
  const [tall, setTall] = useState(false);
  const [setup, setSetup] = useState({ model: meter.model, effort: meter.effort });
  const [refused, setRefused] = useState(() => (tried ? refusal(value) : undefined));
  const [lost, setLost] = useState(unsent);
  const send = () => {
    const why = refusal(value);
    setRefused(why);
    setLost(false);
    if (why === undefined) {
      onSend();
    }
  };
  const write = (next: string) => {
    setRefused(undefined);
    setLost(false);
    onChange(next);
  };
  useLayoutEffect(() => {
    const el = box.current;
    if (el === null) {
      return;
    }
    const read = () => {
      const column = el.closest<HTMLElement>("[data-column]");
      const room = column !== null && getComputedStyle(column).overflowY !== "visible" ? column.clientHeight : window.innerHeight;
      setTall(el.offsetHeight > room * 0.6);
    };
    read();
    const seen = new ResizeObserver(read);
    seen.observe(el);
    return () => {
      seen.disconnect();
    };
  }, []);
  const written = value.trim() !== "";
  const toggle = () => {
    setOpen(!open);
  };
  const stopTask =
    onStopTask === undefined
      ? undefined
      : () => {
          setOpen(false);
          onStopTask();
        };
  return (
    <form
      className={`${styles.composer} ${tall ? styles.tall : ""}`}
      data-stays="bottom"
      data-written={written}
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
      ref={box}
    >
      <div className={styles.inner}>
        {open && (
          <div className={styles.panel} id={`${id}-full`}>
            <Full meter={meter} now={now} />
            <div className={styles.setup}>
              <Setup onSetup={setSetup} setup={setup} />
            </div>
            {stopTask !== undefined && (
              <div className={styles.stopRow}>
                <button className={text.quietButton} onClick={stopTask} type="button">
                  Stop the task
                </button>
              </div>
            )}
          </div>
        )}
        {above}
        {refused !== undefined && (
          <div className={styles.refused}>
            <Problem id={`${id}-refused`}>{refused}</Problem>
          </div>
        )}
        {lost && (
          <div className={styles.lost}>
            <p role="alert">Boss has not answered.</p>
            <button className={text.quietButton} onClick={send} type="button">
              Try again
            </button>
          </div>
        )}
        <div className={styles.write}>
          <label className={styles.hidden} htmlFor={id}>
            {to}
          </label>
          <Grow
            aria-describedby={refused !== undefined ? `${id}-refused` : note === undefined || lost || !written ? undefined : `${id}-note`}
            aria-invalid={refused !== undefined}
            className={styles.field}
            id={id}
            onChange={(e) => {
              write(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={to}
            rows={1}
            value={value}
          />
          <button aria-controls={`${id}-full`} aria-expanded={open} aria-label={open ? "Hide context, cost, time and model" : "Show context, cost, time and model"} className={styles.more} onClick={toggle} type="button">
            <span>{percent(meter.context.used, meter.context.of)}% context</span>
            <Chevron open={open} up />
          </button>
          <button className={`${text.button} ${styles.send}`} disabled={!written} type="submit">
            Send
          </button>
        </div>
        {note !== undefined && written && refused === undefined && !lost && (
          <p className={styles.note} id={`${id}-note`}>
            {note}
          </p>
        )}
        <div className={styles.line}>
          <Setup onSetup={setSetup} setup={setup} />
          <button aria-controls={`${id}-full`} aria-expanded={open} className={styles.numbers} onClick={toggle} type="button">
            <span>
              <b>{percent(meter.context.used, meter.context.of)}%</b> context
            </span>
            <span>
              <b>{money(meter.cost)}</b> {meter.limit === undefined ? "today" : `of $${meter.limit}`}
            </span>
            {meter.turnSince !== undefined && (
              <span className={styles.roomy}>
                <b>{span(now - meter.turnSince)}</b> this turn
              </span>
            )}
            <Chevron open={open} up />
          </button>
          {stopTask !== undefined && (
            <button className={styles.stopTask} onClick={stopTask} type="button">
              Stop the task
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
