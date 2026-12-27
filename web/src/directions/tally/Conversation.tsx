import { useId, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";

import { clock, count, setupLine, span, tallied } from "../../story/index.js";
import type { Item, Request, Time, Turn } from "../../story/index.js";
import { Grow } from "../../shared/Grow.js";
import { Rich } from "../../shared/Rich.js";
import styles from "./Conversation.module.css";
import fields from "./Fields.module.css";
import { Chevron, Mark } from "./Marks.js";
import { ActionLine } from "./Plan.js";
import { RequestCard } from "./Request.js";
import text from "./text.module.css";

/**
 * What a turn took, where nothing else says it. A line of work above the answer
 * has the time and the actions already. The model is named only when it is not
 * the one that the task uses. The cost is with the instruments, for the whole
 * conversation.
 */
function TurnLine({ turn, usual, told }: { readonly turn: Turn; readonly usual: string; readonly told: boolean }): ReactNode {
  const model = setupLine(turn);
  const parts = [told ? "" : `${span(turn.seconds)}, ${count(turn.actions, "action")}`, model === usual ? "" : model].filter(Boolean);
  return parts.length === 0 ? null : <p className={styles.turn}>{parts.join(". ")}</p>;
}

/** How the user changes or removes a message that is waiting. The desk keeps it from the agent meanwhile. */
export interface Waiting {
  readonly held: string | undefined;
  readonly hold: (id: string | undefined) => void;
  readonly rewrite: (id: string, text: string) => void;
  readonly remove: (id: string) => void;
}

/** A message that is waiting, in a field. */
function Rewrite({ text: before, onSave, onCancel }: { readonly text: string; readonly onSave: (text: string) => void; readonly onCancel: () => void }): ReactNode {
  const id = useId();
  const [words, setWords] = useState(before);
  return (
    <form
      className={styles.rewrite}
      onSubmit={(e) => {
        e.preventDefault();
        if (words.trim() !== "") {
          onSave(words.trim());
        }
      }}
    >
      <label className={styles.hidden} htmlFor={id}>
        Your waiting message
      </label>
      <Grow
        aria-describedby={`${id}-about`}
        autoFocus
        className={`${fields.box} ${styles.field}`}
        id={id}
        onChange={(e) => {
          setWords(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            onCancel();
          }
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
        }}
        rows={2}
        value={words}
      />
      <p className={styles.why} id={`${id}-about`}>
        The agent doesn't get this message until you save or cancel.
      </p>
      <div className={styles.acts}>
        <button className={text.button} disabled={words.trim() === ""} type="submit">
          Save
        </button>
        <button className={text.quietButton} onClick={onCancel} type="button">
          Cancel
        </button>
      </div>
    </form>
  );
}

/** A message of the user's. While it waits, it can be changed or removed (CONV-1). */
function Yours({ item, onStop, stops, until, waiting }: { readonly item: Extract<Item, { readonly kind: "you" }>; readonly onStop?: (() => void) | undefined; readonly stops: string; readonly until: string; readonly waiting?: Waiting | undefined }): ReactNode {
  const change = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLLIElement>(null);
  const { id } = item;
  const waits = item.delivered === "waiting";
  const editing = waits && id !== undefined && waiting?.held === id;
  // The focus goes back to the button that opened the field (SCR-8).
  const back = () => {
    window.requestAnimationFrame(() => {
      change.current?.focus({ preventScroll: true });
    });
  };
  return (
    <li className={`${styles.you} ${waits ? styles.waits : ""}`} data-at={item.at} ref={root}>
      <p className={styles.who}>
        You <time className={styles.time}>{clock(item.at)}</time>
      </p>
      <div className={styles.says}>
        {editing ? (
          <Rewrite
            onCancel={() => {
              waiting.hold(undefined);
              back();
            }}
            onSave={(words) => {
              waiting.rewrite(id, words);
              back();
            }}
            text={item.text}
          />
        ) : (
          <p className={styles.mine}>{item.text}</p>
        )}
        {waits ? (
          !editing && (
            <div className={styles.waiting}>
              <p>Not delivered yet. The agent gets this message when {until}.</p>
              <div className={styles.acts}>
                {waiting !== undefined && id !== undefined && (
                  <>
                    <button
                      className={text.quietButton}
                      onClick={() => {
                        waiting.hold(id);
                      }}
                      ref={change}
                      type="button"
                    >
                      Change
                    </button>
                    <button
                      className={text.quietButton}
                      onClick={() => {
                        const box = root.current?.closest('[data-column="talk"]')?.querySelector<HTMLElement>("textarea[placeholder]");
                        waiting.remove(id);
                        box?.focus({ preventScroll: true });
                      }}
                      type="button"
                    >
                      Remove
                    </button>
                  </>
                )}
                {onStop !== undefined && (
                  <button className={text.quietButton} onClick={onStop} type="button">
                    Stop {stops} and deliver the message now
                  </button>
                )}
              </div>
            </div>
          )
        ) : (
          item.delivered !== undefined && <p className={styles.why}>{item.delivered}</p>
        )}
      </div>
    </li>
  );
}

/** The files that Boss saved after a turn of an assistant, or put back, with their diff (ASST-3). */
function Changes({ item }: { readonly item: Extract<Item, { readonly kind: "changes" }> }): ReactNode {
  return (
    <li className={styles.session} data-at={item.at}>
      <p>
        <strong>{item.title}</strong> <time className={styles.time}>{clock(item.at)}</time>
      </p>
      <p className={styles.why}>{item.why}</p>
      {item.files.map((f) => (
        <details className={styles.activity} key={f.path} open={item.restored === true}>
          <summary>
            <Chevron />
            <span>
              <code className={text.code}>{f.path}</code>. {f.words}
            </span>
          </summary>
          <div className={styles.diff}>
            <Rich blocks={[{ code: f.diff, wraps: true }]} css={text} />
          </div>
        </details>
      ))}
    </li>
  );
}

interface EntryProps {
  readonly item: Item;
  readonly now: Time;
  readonly usual: string;
  /** The item before this one is the work that led to it. */
  readonly told: boolean;
  readonly onStop?: (() => void) | undefined;
  readonly stops: string;
  readonly until: string;
  readonly waiting?: Waiting | undefined;
}

function Entry({ item, now, usual, told, onStop, stops, until, waiting }: EntryProps): ReactNode {
  switch (item.kind) {
    case "session":
      return (
        <li className={styles.session} data-at={item.at}>
          <p>
            <strong>{item.title}</strong> <time className={styles.time}>{clock(item.at)}</time>
          </p>
          <p className={styles.why}>{item.why}</p>
        </li>
      );
    case "step":
      return (
        <li className={styles.closed} data-at={item.at}>
          <Mark state="done" />
          <p>
            <strong>
              Step {item.n} {item.text}
            </strong>{" "}
            <time className={styles.time}>{clock(item.at)}</time>
            <span className={styles.why}>{item.detail}</span>
          </p>
        </li>
      );
    case "activity":
      return (
        <li className={styles.activity} data-at={item.at}>
          <details>
            <summary>
              <Chevron />
              <span>
                {span(item.seconds)} of work: {tallied(item.actions)}
              </span>
            </summary>
            <ul className={styles.lines}>
              {item.actions.map((a, i) => (
                <ActionLine action={a} key={`${a.at} ${i}`} now={now} />
              ))}
            </ul>
          </details>
        </li>
      );
    case "you":
      return <Yours item={item} onStop={onStop} stops={stops} until={until} waiting={waiting} />;
    case "changes":
      return <Changes item={item} />;
    case "agent":
      return (
        <li className={styles.agent} data-at={item.at}>
          <p className={styles.who}>
            {item.who} <time className={styles.time}>{clock(item.at)}</time>
          </p>
          <div className={styles.says}>
            <Rich blocks={item.blocks} css={text} />
            {item.streaming === true && <p className={styles.writing}>Writing</p>}
            {item.turn !== undefined && <TurnLine told={told} turn={item.turn} usual={usual} />}
          </div>
        </li>
      );
  }
}

export interface ConversationProps {
  readonly items: readonly Item[];
  readonly now: Time;
  readonly request?: Request | undefined;
  readonly onAnswer: (text: string) => void;
  readonly onStop?: (() => void) | undefined;
  /** What a waiting message waits for, such as "step 4". */
  readonly stops?: string;
  /** Until when it waits, if that is not the end of what can be stopped. */
  readonly until?: string | undefined;
  /** The model and effort that need no mention. */
  readonly usual: string;
  /** Stands here until something has been said. */
  readonly empty?: string;
  readonly list: RefObject<HTMLDivElement | null>;
  readonly waiting?: Waiting | undefined;
  /** Stands after the last entry, such as why there is no message box. */
  readonly after?: ReactNode;
}

/** The messages of one task, with the agent's work folded into lines between them. It does not scroll by itself. */
export function Conversation({ items, now, request, onAnswer, onStop, stops = "this turn", until = `${stops} ends`, usual, empty, list, waiting, after }: ConversationProps): ReactNode {
  return (
    <div className={styles.conversation} ref={list}>
      {items.length === 0 && empty !== undefined && <p className={styles.nothing}>{empty}</p>}
      <ol className={styles.thread}>
        {items.map((item, i) => (
          // A waiting message moves down when work arrives above it, and keeps what is typed in it.
          <Entry item={item} key={item.kind === "you" && item.id !== undefined ? item.id : `${item.kind} ${item.at} ${i}`} now={now} onStop={onStop} stops={stops} until={until} told={items[i - 1]?.kind === "activity"} usual={usual} waiting={waiting} />
        ))}
      </ol>
      {request !== undefined && (
        <div className={styles.request} id="request">
          <RequestCard key={request.id} now={now} onAnswer={onAnswer} request={request} />
        </div>
      )}
      {after}
    </div>
  );
}
