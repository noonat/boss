import { useState } from "react";
import type { ReactNode } from "react";

import type { Project } from "../../story/index.js";
import { AnyOf, Bar, Facts, Form, Part, PickField, TextField } from "./Fields.js";
import { useForm } from "./form.js";
import { inherited, SaveBar } from "./General.js";
import { useBoss, useLink } from "./go.js";
import styles from "./Forms.module.css";
import text from "./text.module.css";

const blank: Project = { name: "", home: "", code: [], branch: "", ideas: [] };

const okBranch = (name: string) => name === "" || (/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(name) && !/\.\.|\/$/.test(name));

/** The settings of one project, or a new one. */
export function ProjectForm({ name }: { readonly name: string | undefined }): ReactNode {
  const { world, acts, go } = useBoss();
  const link = useLink();
  const homes = world.repositories.filter((r) => r.holds === "plans" || r.holds === "both");
  const code = world.repositories.filter((r) => r.holds !== "plans");
  const known = world.projects.find((p) => p.name === name);
  const stored = known ?? { ...blank, home: homes[0]?.name ?? "" };
  const form = useForm<Project>(name === undefined ? "project:new" : `project:${name}`, stored);
  const [more, setMore] = useState(false);
  const { value, set, tried } = form;
  const taken = name === undefined && world.projects.some((p) => p.name === value.name);
  const wrong = {
    name: name !== undefined ? undefined : !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(value.name) ? "Enter a name without spaces, such as regatta-signup. Boss also uses this name for the project's folder." : taken ? `There is already a project named ${value.name}. Choose another name.` : undefined,
    code: value.code.length === 0 ? "Choose at least one repository, so that the agents have code to read." : undefined,
    branch: okBranch(value.branch) ? undefined : `Git doesn't accept ${value.branch} as a branch name. Use letters, numbers, and hyphens.`,
  };
  const show = (problem: string | undefined) => (tried ? problem : undefined);
  const save = () => {
    form.submit(Object.values(wrong).some((w) => w !== undefined), () => {
      acts.project(value.name, value);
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
          options={code.map((r) => ({ value: r.name, label: r.name, ...(r.about === "" ? {} : { why: r.about }) }))}
          problem={show(wrong.code)}
          value={value.code}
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
      </Form>
      {name === undefined ? (
        <Bar action={value.name === "" ? "Create the project" : `Create ${value.name}`} form="settings" note={value.name === "" ? undefined : `The folder ${value.name} is created in ${value.home} with the first plan.`} />
      ) : (
        <SaveBar after="New tasks in this project will use these settings." form={form} wrong={Object.values(wrong).some((w) => w !== undefined)} note="The change applies to new tasks in this project. The assistant can read an added repository from its next turn on." />
      )}
    </>
  );
}
