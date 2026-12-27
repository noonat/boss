import { useId, useState } from "react";
import type { ReactNode } from "react";

import { clock, money, setupLine, span } from "../../story/index.js";
import type { Request, Time } from "../../story/index.js";
import { useAnswer } from "../../shared/answer.js";
import { Grow } from "../../shared/Grow.js";
import { Rich } from "../../shared/Rich.js";
import { Facts, TextField } from "./Fields.js";
import { ProjectLink } from "./Project.js";
import styles from "./Request.module.css";
import text from "./text.module.css";

interface RequestCardProps {
  readonly request: Request;
  readonly now: Time;
  readonly onAnswer: (text: string) => void;
}

/** One request to the user, in the conversation it belongs to. The only card there is. */
export function RequestCard({ request, now, onAnswer }: RequestCardProps): ReactNode {
  const form = useAnswer(request);
  const id = useId();
  const { amount } = request;
  const [sum, setSum] = useState(amount?.start ?? "");
  const low = amount !== undefined && !(Number(sum) > amount.above);
  // An amount is the answer of a card that has a field for one.
  const given = amount === undefined ? form.text : low ? undefined : `Raised the limit to $${Number(sum).toFixed(2)}`;
  const ready = given !== undefined;
  return (
    <form
      className={styles.card}
      aria-labelledby={`${id}-ask`}
      onSubmit={(e) => {
        e.preventDefault();
        if (given !== undefined) {
          onAnswer(given);
        }
      }}
    >
      <p className={styles.from}>
        {request.from} asked at {clock(request.since)}, {span(now - request.since)} ago
      </p>
      <h2 className={styles.ask} id={`${id}-ask`} tabIndex={-1}>
        {request.ask}
      </h2>
      {request.changed !== undefined && (
        <p className={styles.changed} role="alert">
          {request.changed}
        </p>
      )}
      {request.why !== undefined && <Rich blocks={request.why} css={text} />}
      {request.facts !== undefined && <Facts rows={request.facts} />}
      {amount !== undefined && (
        <TextField
          before="$"
          label={amount.label}
          onChange={setSum}
          problem={low ? `Enter an amount above ${money(amount.above)}, which the task has cost already.` : undefined}
          unit=""
          value={sum}
        />
      )}
      {request.reviews !== undefined && (
        <ul className={styles.facts}>
          {request.reviews.map((r) => (
            <li key={r.repo}>
              <strong>{r.repo}</strong>
              <span>
                {r.files} files, +{r.added.toLocaleString("en-US")} −{r.removed}
              </span>
              <span className={styles.lands}>{r.lands}</span>
            </li>
          ))}
        </ul>
      )}
      {request.tasks !== undefined && (
        <ul className={styles.facts}>
          {request.tasks.map((t) => (
            <li key={t.title}>
              <strong>{t.title}</strong>
              <span>
                <ProjectLink name={t.project} />. {t.kind}
              </span>
              <span className={styles.lands}>
                {setupLine(t)}. Cost limit: {money(t.limit)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {request.choices !== undefined && (
        <fieldset className={styles.choices}>
          <legend className={styles.hidden}>{request.ask}</legend>
          {request.choices.map((choice, i) => (
            <label className={styles.choice} key={choice.label}>
              <input
                checked={form.choice === i}
                name={id}
                onChange={() => {
                  form.choose(i);
                }}
                type="radio"
              />
              <span>
                <span className={styles.label}>{choice.label}</span>
                {choice.recommended === true && <span className={styles.recommended}> Recommended by the agent</span>}
                {choice.why !== undefined && <span className={styles.why}>{choice.why}</span>}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {request.write !== undefined && (
        <label className={styles.own}>
          {request.write}
          <Grow
            onChange={(e) => {
              form.write(e.target.value);
            }}
            rows={2}
            value={form.own}
          />
        </label>
      )}
      <div className={styles.send}>
        <button className={text.button} disabled={!ready} type="submit">
          {request.kind === "ack" && form.own.trim() !== "" ? "Send this answer" : request.action}
        </button>
        {request.unanswered === true && given !== undefined && (
          <button
            className={text.quietButton}
            onClick={() => {
              onAnswer(given);
            }}
            type="button"
          >
            Try again
          </button>
        )}
        {request.other !== undefined && (
          <button
            className={text.quietButton}
            onClick={() => {
              onAnswer(request.other ?? "");
            }}
            type="button"
          >
            {request.other}
          </button>
        )}
        {request.unanswered === true ? (
          <p className={styles.lost} role="alert">
            Boss has not answered. Trying again can't send your answer twice.
          </p>
        ) : (
          <p className={styles.then}>{request.kind === "ack" && request.sends !== undefined && form.own.trim() !== "" ? request.sends : request.then}</p>
        )}
      </div>
    </form>
  );
}
