import { useId } from "react";
import type { ReactNode } from "react";

import { effortNames, efforts, effortsOf, models, runnerModels, setupLine } from "../../story/index.js";
import type { Model, Role } from "../../story/index.js";
import { Grow } from "../../shared/Grow.js";
import composer from "./Composer.module.css";
import styles from "./Fields.module.css";
import { GroupHead } from "./GroupHead.js";
import { Chevron, Cross } from "./Marks.js";
import text from "./text.module.css";

/** What is wrong and what to do about it, beside the field that it is about. */
export function Problem({ id, children }: { readonly id?: string; readonly children: ReactNode }): ReactNode {
  return (
    <p className={styles.problem} id={id} role="alert">
      <Cross />
      <span>{children}</span>
    </p>
  );
}

/** What stands at the end of a label: that the value is the default, what the default is, or that the field is optional. */
export function Usual({ of, value }: { readonly of: string | undefined; readonly value?: string }): ReactNode {
  return of === undefined ? null : <span className={styles.usual}>{value === undefined ? of : of === value ? "Default" : `Default: ${of}`}</span>;
}

interface FieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly hint?: ReactNode;
  readonly problem?: string | undefined;
  /** The value that Boss starts with. */
  readonly usual?: string;
}

interface TextFieldProps extends FieldProps {
  /** A name, a path or an address, which has no spelling to correct. */
  readonly code?: boolean;
  readonly long?: boolean;
  /** One line of text that can be longer than the field, such as an address. It wraps, so that all of it can be read. */
  readonly wraps?: boolean;
  /** Set for a number, with the word that follows it. */
  readonly unit?: string;
  readonly before?: string;
  readonly focus?: boolean;
  /** It can stay empty. */
  readonly optional?: boolean;
}

export function TextField({ label, value, onChange, hint, problem, code = false, long = false, wraps = false, unit, before, focus = false, usual, optional = false }: TextFieldProps): ReactNode {
  const id = useId();
  const about = [hint === undefined ? "" : `${id}-hint`, problem === undefined ? "" : `${id}-problem`].filter(Boolean).join(" ");
  const shared = {
    id,
    value,
    autoFocus: focus,
    "aria-invalid": problem !== undefined,
    ...(about === "" ? {} : { "aria-describedby": about }),
    onChange: (e: { readonly target: { readonly value: string } }) => {
      onChange(e.target.value);
    },
  };
  const plain = code || unit !== undefined ? ({ autoCapitalize: "none", autoComplete: "off", autoCorrect: "off", spellCheck: false } as const) : {};
  return (
    <div className={styles.field}>
      <div className={styles.top}>
        <label className={styles.label} htmlFor={id}>
          {label}
        </label>
        {optional && value === "" ? <Usual of="Optional" /> : <Usual of={usual} value={value} />}
      </div>
      {long ? (
        <Grow className={styles.box} rows={3} {...shared} />
      ) : wraps ? (
        <Grow
          className={`${styles.box} ${styles.line} ${code ? styles.code : ""}`}
          rows={1}
          {...plain}
          {...shared}
          onChange={(e) => {
            onChange(e.target.value.replaceAll(/\s*\n\s*/g, ""));
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
      ) : unit !== undefined ? (
        <span className={styles.unit}>
          {before}
          <input className={`${styles.box} ${styles.short}`} inputMode="decimal" {...plain} {...shared} />
          {unit}
        </span>
      ) : (
        <input className={`${styles.box} ${code ? styles.code : ""}`} type="text" {...plain} {...shared} />
      )}
      {problem !== undefined && <Problem id={`${id}-problem`}>{problem}</Problem>}
      {hint !== undefined && (
        <p className={styles.hint} id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}

type Option = readonly [value: string, label: string];

export function Select({ label, value, options, onChange }: { readonly label: string; readonly value: string; readonly options: readonly Option[]; readonly onChange: (value: string) => void }): ReactNode {
  return (
    <span className={styles.pick}>
      <select
        aria-label={label}
        className={styles.box}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        value={value}
      >
        {options.map(([v, words]) => (
          <option key={v} value={v}>
            {words}
          </option>
        ))}
      </select>
      <Chevron />
    </span>
  );
}

export function PickField({ label, hint, ...rest }: FieldProps & { readonly options: readonly Option[] }): ReactNode {
  return (
    <div className={styles.field}>
      <span aria-hidden="true" className={styles.label}>
        {label}
      </span>
      <Select label={label} {...rest} />
      {hint !== undefined && <p className={styles.hint}>{hint}</p>}
    </div>
  );
}

const modelOption = (model: Model): Option => [model, model];

/** The default as a choice of its own, with the name that it has now (SET-2). Its value is empty. */
const usualOption = (model: Model): Option => ["", `Default: ${model}`];

interface RoleProps {
  readonly label: string;
  readonly value: Role | undefined;
  readonly onChange: (value: Role | undefined) => void;
  readonly hint?: string;
  readonly usual?: Role;
  readonly same?: { readonly words: string; readonly role: Role };
  /** Stands between the label and the pickers. */
  readonly before?: ReactNode;
  /** Takes the place of the pickers, and of what the label says about the default. */
  readonly instead?: ReactNode;
}

/** The model and the effort of one kind of agent. */
export function RoleField({ label, value, onChange, hint, usual, same, before, instead }: RoleProps): ReactNode {
  const role = value ?? same?.role;
  // Only the steps have a choice to follow another agent, and they can use every model.
  const offered = (same === undefined ? runnerModels : models).map(modelOption);
  const levels = value === undefined ? [] : effortsOf(value.model);
  // A full name that was chosen differs from the default, also while the default has that name.
  const line = value === undefined ? undefined : `${setupLine(value)}${value.named === true ? " " : ""}`;
  return (
    <fieldset className={styles.field}>
      <legend className={styles.label}>
        {label}{" "}
        {instead !== undefined ? (
          <Usual of={same === undefined ? undefined : `Default: ${same.words}`} />
        ) : same === undefined ? (
          <Usual of={usual === undefined ? undefined : setupLine(usual)} {...(line === undefined ? {} : { value: line })} />
        ) : (
          <Usual of={value === undefined ? "Default" : `Default: ${same.words}`} />
        )}
      </legend>
      {before}
      {instead ?? <div className={`${styles.pair} ${levels.length === 0 ? styles.alone : ""}`}>
        <Select
          label={`${label}, model`}
          onChange={(m) => {
            const named = models.find((x) => x === m);
            const effort = role?.effort ?? "medium";
            onChange(named !== undefined ? { model: named, effort, named: true } : usual === undefined ? undefined : { model: usual.model, effort });
          }}
          options={same !== undefined ? [["", same.words], ...offered] : usual !== undefined ? [usualOption(usual.model), ...offered] : offered}
          value={value === undefined || (usual !== undefined && value.named !== true) ? "" : value.model}
        />
        {value !== undefined && levels.length > 0 && (
          <Select
            label={`${label}, effort`}
            onChange={(e) => {
              onChange({ ...value, effort: efforts.find((x) => x === e) ?? value.effort });
            }}
            options={levels.map((e): Option => [e, `${effortNames[e]} effort`])}
            value={value.effort}
          />
        )}
      </div>}
      {hint !== undefined && <p className={styles.hint}>{hint}</p>}
    </fieldset>
  );
}

interface Choice {
  readonly value: string;
  readonly label: string;
  readonly why?: string;
  /** Checked, and not to be changed here. */
  readonly fixed?: boolean;
  /** What Boss starts with. */
  readonly usual?: boolean;
}

interface ChoicesProps {
  readonly label: string;
  readonly hint?: string;
  readonly problem?: string | undefined;
  readonly options: readonly Choice[];
}

/** One of several. Nothing is chosen while `value` is absent. */
export function OneOf({ label, hint, problem, options, value, onChange }: ChoicesProps & { readonly value: string | undefined; readonly onChange: (value: string) => void }): ReactNode {
  const id = useId();
  return (
    <fieldset className={`${styles.field} ${styles.choices}`}>
      <legend className={styles.label}>{label}</legend>
      {options.map((o) => (
        <label className={styles.choice} key={o.value}>
          <input
            checked={value === o.value}
            name={id}
            onChange={() => {
              onChange(o.value);
            }}
            type="radio"
          />
          <span>
            {o.label}
            {o.usual === true && <span className={styles.usual}>Default</span>}
            {o.why !== undefined && <span className={styles.why}>{o.why}</span>}
          </span>
        </label>
      ))}
      {problem !== undefined && <Problem>{problem}</Problem>}
      {hint !== undefined && <p className={styles.hint}>{hint}</p>}
    </fieldset>
  );
}

/** Any number of several. */
export function AnyOf({ label, hint, problem, options, value, onChange }: ChoicesProps & { readonly value: readonly string[]; readonly onChange: (value: readonly string[]) => void }): ReactNode {
  return (
    <fieldset className={`${styles.field} ${styles.choices}`}>
      <legend className={styles.label}>{label}</legend>
      {options.map((o) => (
        <label className={styles.choice} key={o.value}>
          <input
            checked={o.fixed === true || value.includes(o.value)}
            disabled={o.fixed === true}
            onChange={(e) => {
              onChange(e.target.checked ? [...value, o.value] : value.filter((v) => v !== o.value));
            }}
            type="checkbox"
          />
          <span>
            {o.label}
            {o.usual === true && <span className={styles.usual}>Default</span>}
            {o.why !== undefined && <span className={styles.why}>{o.why}</span>}
          </span>
        </label>
      ))}
      {problem !== undefined && <Problem>{problem}</Problem>}
      {hint !== undefined && <p className={styles.hint}>{hint}</p>}
    </fieldset>
  );
}

/** What can be read here and is changed somewhere else. */
export function Facts({ rows }: { readonly rows: readonly { readonly name: string; readonly value: ReactNode }[] }): ReactNode {
  return (
    <dl className={styles.facts}>
      {rows.map((r) => (
        <div key={r.name}>
          <dt>{r.name}</dt>
          <dd>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

interface FormProps {
  readonly id: string;
  readonly title: string;
  readonly about?: ReactNode;
  /** Where the settings of this form count. Every page of the settings says it in this form. */
  readonly applies?: string;
  readonly onCancel?: () => void;
  readonly onSubmit?: () => void;
  readonly children: ReactNode;
}

/** A form in the place of a conversation. Its button is in the bar below it. */
export function Form({ id, title, about, applies, onCancel, onSubmit, children }: FormProps): ReactNode {
  return (
    <form
      aria-labelledby={`${id}-title`}
      className={styles.body}
      id={id}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
        // What was refused can be out of view, or behind the bar.
        const form = e.currentTarget;
        window.requestAnimationFrame(() => {
          const refused = form.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]');
          refused?.scrollIntoView({ block: "center" });
          refused?.closest("fieldset, div")?.querySelector<HTMLElement>("input, textarea")?.focus({ preventScroll: true });
        });
      }}
    >
      <div className={styles.inner}>
        <div className={styles.head}>
          <h2 id={`${id}-title`} tabIndex={-1}>
            {title}
          </h2>
          {onCancel !== undefined && (
            <button className={styles.quiet} onClick={onCancel} type="button">
              Cancel
            </button>
          )}
          {applies !== undefined && (
            <p>
              <strong>Applies to:</strong> {applies}
            </p>
          )}
          {about !== undefined && <p>{about}</p>}
        </div>
        {children}
      </div>
    </form>
  );
}

export function Part({ title, about, children }: { readonly title: string; readonly about?: ReactNode; readonly children: ReactNode }): ReactNode {
  return (
    <section className={styles.part}>
      <GroupHead className={styles.band} sub title={title} />
      {about !== undefined && <p className={styles.hint}>{about}</p>}
      {children}
    </section>
  );
}

/** What is filled in already, and opens to be changed. */
export function More({ words, open = false, children }: { readonly words: ReactNode; readonly open?: boolean; readonly children: ReactNode }): ReactNode {
  return (
    <details className={styles.more} open={open}>
      <summary>
        <Chevron />
        <span>{words}</span>
      </summary>
      <div className={styles.inside}>{children}</div>
    </details>
  );
}

interface BarProps {
  /** The form that the button belongs to. */
  readonly form?: string;
  readonly action?: string | undefined;
  readonly onAction?: () => void;
  readonly disabled?: boolean;
  readonly note?: ReactNode;
  readonly other?: { readonly label: string; readonly act: () => void } | undefined;
  readonly children?: ReactNode;
}

/** The act of a form, where a conversation has its message box. */
export function Bar({ form, action, onAction, disabled = false, note, other, children }: BarProps): ReactNode {
  return (
    <div className={styles.bar} data-stays="bottom">
      <div className={styles.inner}>
        <div className={styles.acts}>
          {action !== undefined && (
            <button className={text.button} disabled={disabled} onClick={onAction} type={form === undefined ? "button" : "submit"} {...(form === undefined ? {} : { form })}>
              {action}
            </button>
          )}
          {other !== undefined && (
            <button className={text.quietButton} onClick={other.act} type="button">
              {other.label}
            </button>
          )}
          {note !== undefined && note !== "" && (
            <p className={typeof note === "string" && note.length < (other === undefined ? 48 : 20) ? styles.brief : undefined} role="status">
              {note}
            </p>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

/** Model, effort and limit of a new task, in the place and the form that they have in a conversation. */
export function Setup({ role, usual, onRole, limit, onLimit, problem }: { readonly role: Role; /** The model that the default has now. */ readonly usual: Model; readonly onRole: (role: Role) => void; readonly limit: string; readonly onLimit: (limit: string) => void; readonly problem?: string | undefined }): ReactNode {
  return (
    <>
      {problem !== undefined && <Problem id="limit-problem">{problem}</Problem>}
      <div className={styles.setup}>
        <span className={composer.pick}>
          <select
            aria-label="Model"
            onChange={(e) => {
              const named = models.find((m) => m === e.target.value);
              onRole(named === undefined ? { model: usual, effort: role.effort } : { model: named, effort: role.effort, named: true });
            }}
            value={role.named === true ? role.model : ""}
          >
            <option value="">{usualOption(usual)[1]}</option>
            {runnerModels.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <Chevron />
        </span>
        <span className={composer.pick}>
          <span aria-hidden="true">Effort</span>
          <select
            aria-label="Effort"
            onChange={(e) => {
              onRole({ ...role, effort: efforts.find((m) => m === e.target.value) ?? role.effort });
            }}
            value={role.effort}
          >
            {effortsOf(role.model).map((m) => (
              <option key={m} value={m}>
                {effortNames[m]}
              </option>
            ))}
          </select>
          <Chevron />
        </span>
        <label className={styles.stops}>
          Cost limit $
          <input
            aria-describedby={problem === undefined ? undefined : "limit-problem"}
            aria-invalid={problem !== undefined}
            autoComplete="off"
            inputMode="decimal"
            onChange={(e) => {
              onLimit(e.target.value);
            }}
            value={limit}
          />
        </label>
      </div>
    </>
  );
}
