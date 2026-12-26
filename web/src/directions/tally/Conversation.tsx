import type { ReactNode, RefObject } from "react";

import { clock, count, setupLine, span, tallied } from "../../story/index.js";
import type { Item, Request, Time, Turn } from "../../story/index.js";
import { Rich } from "../../shared/Rich.js";
import styles from "./Conversation.module.css";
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

interface EntryProps {
  readonly item: Item;
  readonly now: Time;
  readonly usual: string;
  /** The item before this one is the work that led to it. */
  readonly told: boolean;
  readonly onStop?: (() => void) | undefined;
  readonly stops: string;
  readonly until: string;
}

function Entry({ item, now, usual, told, onStop, stops, until }: EntryProps): ReactNode {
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
      return (
        <li className={`${styles.you} ${item.delivered === "waiting" ? styles.waits : ""}`} data-at={item.at}>
          <p className={styles.who}>
            You <time className={styles.time}>{clock(item.at)}</time>
          </p>
          <div className={styles.says}>
            <p className={styles.mine}>{item.text}</p>
            {item.delivered === "waiting" ? (
              <div className={styles.waiting}>
                <p>Not delivered yet. The agent gets this message when {until}.</p>
                {onStop !== undefined && (
                  <button className={text.quietButton} onClick={onStop} type="button">
                    Stop {stops} and deliver the message now
                  </button>
                )}
              </div>
            ) : (
              item.delivered !== undefined && <p className={styles.why}>{item.delivered}</p>
            )}
          </div>
        </li>
      );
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
}

/** The messages of one task, with the agent's work folded into lines between them. It does not scroll by itself. */
export function Conversation({ items, now, request, onAnswer, onStop, stops = "this turn", until = `${stops} ends`, usual, empty, list }: ConversationProps): ReactNode {
  return (
    <div className={styles.conversation} ref={list}>
      {items.length === 0 && empty !== undefined && <p className={styles.nothing}>{empty}</p>}
      <ol className={styles.thread}>
        {items.map((item, i) => (
          <Entry item={item} key={`${item.kind} ${item.at} ${i}`} now={now} onStop={onStop} stops={stops} until={until} told={items[i - 1]?.kind === "activity"} usual={usual} />
        ))}
      </ol>
      {request !== undefined && (
        <div className={styles.request} id="request">
          <RequestCard key={request.id} now={now} onAnswer={onAnswer} request={request} />
        </div>
      )}
    </div>
  );
}
