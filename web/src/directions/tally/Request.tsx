import { useId } from "react";
import type { ReactNode } from "react";

import { clock, money, setupLine, span } from "../../story/index.js";
import type { Request, Time } from "../../story/index.js";
import { useAnswer } from "../../shared/answer.js";
import { Grow } from "../../shared/Grow.js";
import { Rich } from "../../shared/Rich.js";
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
  const ready = form.text !== undefined;
  return (
    <form
      className={styles.card}
      aria-labelledby={`${id}-ask`}
      onSubmit={(e) => {
        e.preventDefault();
        if (form.text !== undefined) {
          onAnswer(form.text);
        }
      }}
    >
      <p className={styles.from}>
        {request.from} asked at {clock(request.since)}, {span(now - request.since)} ago
      </p>
      <h2 className={styles.ask} id={`${id}-ask`} tabIndex={-1}>
        {request.ask}
      </h2>
      {request.why !== undefined && <Rich blocks={request.why} css={text} />}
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
        <p className={styles.then}>{request.then}</p>
      </div>
    </form>
  );
}
