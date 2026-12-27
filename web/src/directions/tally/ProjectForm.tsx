import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import type { Project } from "../../story/index.js";
import { AnyOf, Bar, Facts, Form, Part, PickField, Problem, TextField } from "./Fields.js";
import { useForm } from "./form.js";
import type { FormOf } from "./form.js";
import { inherited, SaveBar } from "./General.js";
import { useBoss, useLink } from "./go.js";
import styles from "./Forms.module.css";
import text from "./text.module.css";

const blank: Project = { name: "", home: "", code: [], branch: "", ideas: [] };

const okBranch = (name: string) => name === "" || (/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(name) && !/\.\.|\/$/.test(name));

/** The code repositories that a project can use. A repository that has its plans and its code is always one of them (SET-3). */
function useCodeOptions(home: string) {
  const { world } = useBoss();
  return world.repositories
    .filter((r) => r.holds !== "plans")
    .map((r) => ({ value: r.name, label: r.name, ...(r.name === home && r.holds === "both" ? { fixed: true, why: "The plans are in this repository." } : r.about === "" ? {} : { why: r.about }) }));
}

/** The fields of a project that has no code repositories yet, in the place of its conversation. */
export function useCodeForm({ name }: { readonly name: string }): { readonly body: ReactNode; readonly bar: ReactNode } {
  const { world, acts } = useBoss();
  const project = world.projects.find((p) => p.name === name) ?? { ...blank, name };
  const form: FormOf<Project> = useForm<Project>(`code:${name}`, project);
  const options = useCodeOptions(project.home);
  const none = form.value.code.length === 0 ? "Choose at least one repository, so that the agents have code to read." : undefined;
  const body = (
    <Form
      about={`Boss doesn't know which code ${name} changes. Until you choose, the project has no assistant, and you choose the repositories of each draft when you start it.`}
      applies={`new drafts in ${name}, and its assistant`}
      id="code"
      onSubmit={() => {
        form.submit(none !== undefined, () => {
          acts.project(name, { ...project, ...form.patch });
        });
      }}
      title="Choose the code repositories"
    >
      <AnyOf
        hint="A draft's workspace contains all of these repositories. A build's workspace contains only the ones that its plan uses."
        label="Code repositories"
        onChange={(next) => {
          form.set({ code: [...next].sort() });
        }}
        options={options}
        problem={form.tried ? none : undefined}
        value={form.value.code}
      />
    </Form>
  );
  return { body, bar: <Bar action="Save the repositories" form="code" /> };
}

/** Asks before it removes a project from Boss, and says what stays. A project with an open task can't be removed. */
function RemoveProject({ project, asked }: { readonly project: Project; readonly asked: boolean }): ReactNode {
  const { world, acts, go } = useBoss();
  const link = useLink();
  const [open, setOpen] = useState(asked);
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (open) {
      top.current?.focus({ preventScroll: true });
      top.current?.closest("section")?.scrollIntoView({ block: "nearest" });
    }
  }, [open]);
  const { name } = project;
  if (!open) {
    return (
      <p className={styles.ways}>
        <button
          className={text.quietButton}
          onClick={() => {
            setOpen(true);
          }}
          type="button"
        >
          Remove {name} from Boss
        </button>
      </p>
    );
  }
  const tasks = world.tasks.filter((t) => t.project === name && t.state !== "done");
  const rows = world.still.filter((r) => r.project === name);
  const keep = () => {
    setOpen(false);
  };
  if (tasks.length > 0 || rows.length > 0) {
    return (
      <section className={styles.remove} data-here>
        <h3 ref={top} tabIndex={-1}>
          {name} can't be removed yet
        </h3>
        <Problem>These tasks of {name} are open. Land or remove each of them first.</Problem>
        <ul className={styles.reasons}>
          {tasks.map((t) => (
            <li key={t.id}>
              <a className={styles.way} {...link({ at: "task", id: t.id })}>
                {t.name}
              </a>
              <span>{t.title}</span>
            </li>
          ))}
          {rows.map((r) => (
            <li key={r.title}>
              <strong>{r.title}</strong>
              <span>{r.detail}</span>
            </li>
          ))}
        </ul>
        <p>
          <button className={text.quietButton} onClick={keep} type="button">
            Close
          </button>
        </p>
      </section>
    );
  }
  return (
    <section className={styles.remove} data-here>
      <h3 ref={top} tabIndex={-1}>
        Remove {name} from Boss?
      </h3>
      <Facts
        rows={[
          { name: "Removed", value: "The list of its code repositories, its project branch, and the workspace of its assistant" },
          { name: "Stays", value: `The folder ${name} in ${project.home}, with its plans and TODO.md` },
          { name: "Stays", value: "The conversation with the assistant, on this machine" },
          { name: "Stays", value: "The code repositories and their clones" },
        ]}
      />
      <p>Boss then lists {name} as a project that is not set up. You can choose its repositories again.</p>
      <p className={styles.ways}>
        <button className={text.button} onClick={keep} type="button">
          Keep {name}
        </button>
        <button
          className={text.quietButton}
          onClick={() => {
            acts.project(name, { ...project, code: [], branch: "" });
            go({ at: "project", name });
          }}
          type="button"
        >
          Remove {name}
        </button>
      </p>
    </section>
  );
}

/** The settings of one project, or a new one. */
export function ProjectForm({ name, removing = false }: { readonly name: string | undefined; readonly removing?: boolean }): ReactNode {
  const { world, acts, go } = useBoss();
  const link = useLink();
  const homes = world.repositories.filter((r) => r.holds === "plans" || r.holds === "both");
  const code = world.repositories.filter((r) => r.holds !== "plans");
  const known = world.projects.find((p) => p.name === name);
  const stored = known ?? { ...blank, home: homes[0]?.name ?? "" };
  const form = useForm<Project>(name === undefined ? "project:new" : `project:${name}`, stored);
  const [more, setMore] = useState(false);
  const { value, set, tried } = form;
  const options = useCodeOptions(value.home);
  // Plans and code in one repository make that repository one of the code repositories.
  const beside = world.repositories.some((r) => r.name === value.home && r.holds === "both");
  const chosen = beside && !value.code.includes(value.home) ? [...value.code, value.home].sort() : value.code;
  const taken = name === undefined && world.projects.some((p) => p.name === value.name);
  const wrong = {
    name: name !== undefined ? undefined : !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(value.name) ? "Enter a name without spaces, such as regatta-signup. Boss also uses this name for the project's folder." : taken ? `There is already a project named ${value.name}. Choose another name.` : undefined,
    code: chosen.length === 0 ? "Choose at least one repository, so that the agents have code to read." : undefined,
    branch: okBranch(value.branch) ? undefined : `Git doesn't accept ${value.branch} as a branch name. Use letters, numbers, and hyphens.`,
  };
  const show = (problem: string | undefined) => (tried ? problem : undefined);
  const save = () => {
    form.submit(Object.values(wrong).some((w) => w !== undefined), () => {
      acts.project(value.name, { ...value, code: chosen });
      if (name === undefined) {
        go({ at: "project", name: value.name });
      }
    });
  };
  if (name === undefined && homes.length === 0) {
    return (
      <Form about="A project is a folder of plans and the repositories that those plans change." id="settings" title="Create a project">
        <p>A project needs a repository for its plans, and Boss doesn't have one yet. Add that repository first.</p>
        <p>
          <a className={text.quietButton} {...link({ at: "settings", open: "repo:new" })}>
            Add a repository
          </a>
        </p>
      </Form>
    );
  }
  return (
    <>
      <Form
        about={name === undefined ? "A project is a folder of plans and the repositories that those plans change. A project whose plans are in a repository of their own also has an assistant." : `The project's folder in ${value.home} has the same name, so you can't change the name here.`}
        {...(name === undefined ? {} : { applies: `all tasks and plans in ${name}` })}
        id="settings"
        onSubmit={save}
        title={name ?? "Create a project"}
      >
        {name === undefined && (
          <>
            <TextField
              code
              label="Name"
              onChange={(next) => {
                set({ name: next });
              }}
              problem={show(wrong.name)}
              value={value.name}
            />
            {homes.length > 1 && (
              <PickField
                label="Repository for plans"
                onChange={(home) => {
                  set({ home });
                }}
                options={homes.map((h): [string, string] => [h.name, h.name])}
                value={value.home}
              />
            )}
          </>
        )}
        <AnyOf
          hint="A draft's workspace contains all of these repositories. A build's workspace contains only the ones that its plan uses."
          label="Code repositories"
          onChange={(next) => {
            set({ code: [...next].sort() });
          }}
          options={options}
          problem={show(wrong.code)}
          value={chosen}
        />
        {code.length === 0 && (
          <p>
            <a className={text.quietButton} {...link({ at: "settings", open: "repo:new" })}>
              Add a repository with code
            </a>
          </p>
        )}
        {(name !== undefined || more) && (
          <TextField
            code
            hint="All of this project's tasks land on this branch, and you land the branch when the project is finished. If you leave this field empty, each task lands on its repository's target branch."
            optional
            label="Project branch"
            onChange={(branch) => {
              set({ branch });
            }}
            problem={show(wrong.branch)}
            value={value.branch}
          />
        )}
        {name === undefined && !more && (
          <p>
            <button
              className={text.quietButton}
              onClick={() => {
                setMore(true);
              }}
              type="button"
            >
              Add a project branch
            </button>
          </p>
        )}
        {name !== undefined && (
          <Part about="These values come from the general settings, and a project can't override them. You can change a task's model, effort, and cost limit when you start the task." title="General settings">
            <Facts rows={inherited(world.settings)} />
            <p className={styles.ways}>
              <a className={styles.way} {...link({ at: "settings", open: "models" })}>
                Models and effort
              </a>
              <a className={styles.way} {...link({ at: "settings", open: "limits" })}>
                Limits
              </a>
              <a className={styles.way} {...link({ at: "settings", open: "runs" })}>
                Runs
              </a>
            </p>
          </Part>
        )}
        {known !== undefined && known.code.length > 0 && <RemoveProject asked={removing} key={known.name} project={known} />}
      </Form>
      {name === undefined ? (
        <Bar action={value.name === "" ? "Create the project" : `Create ${value.name}`} form="settings" note={value.name === "" ? undefined : `The folder ${value.name} is created in ${value.home} with the first plan.`} />
      ) : (
        <SaveBar after="New tasks in this project will use these settings." form={form} wrong={Object.values(wrong).some((w) => w !== undefined)} note="The change applies to new tasks in this project. The assistant can read an added repository from its next turn on." />
      )}
    </>
  );
}
