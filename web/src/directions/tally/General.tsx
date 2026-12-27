import { useState } from "react";
import type { ReactNode } from "react";

import { defaults, effortsOf, hostProblem, localSteps, setupLine } from "../../story/index.js";
import type { LocalSteps, Role, Settings } from "../../story/index.js";
import { AnyOf, Bar, Facts, Form, OneOf, Part, Problem, RoleField, Select, TextField } from "./Fields.js";
import type { FormOf } from "./form.js";
import { useForm } from "./form.js";
import { useBoss } from "./go.js";
import { Rich } from "../../shared/Rich.js";
import styles from "./Forms.module.css";
import text from "./text.module.css";

/** Save and Undo, only while there is something to save. A form at rest has no bar. */
export function SaveBar<T extends object>({ form, wrong = false, note, after }: { readonly form: FormOf<T>; /** A value was refused. */ readonly wrong?: boolean; /** When it takes effect. */ readonly note: string; readonly after: string }): ReactNode {
  if (form.changes === 0) {
    return form.saved ? <Bar note={`Saved. ${after}`} /> : null;
  }
  return <Bar action={form.changes === 1 ? "Save the change" : `Save ${form.changes} changes`} form="settings" note={wrong && form.tried ? "Nothing has been saved. Correct the marked fields first." : note} other={{ label: "Undo", act: form.undo }} />;
}

/** A form over the settings that apply everywhere. */
function useSettings(key: string, pressed = false): FormOf<Settings> & { readonly save: (wrong: boolean) => void } {
  const { world, acts } = useBoss();
  const form = useForm<Settings>(key, world.settings, pressed);
  return {
    ...form,
    save: (wrong) => {
      form.submit(wrong, () => {
        // Another form can have changes too, so only those of this one are written.
        acts.settings({ ...world.settings, ...form.patch });
      });
    },
  };
}

/** " The 4 open tasks keep their current settings." The words for one and for many are given in full, because they differ in more than an ending. */
export function openTasks(open: number, one: string, many: string): string {
  return open === 0 ? "" : open === 1 ? ` The open task ${one}.` : ` The ${open} open tasks ${many}.`;
}

function useKeep(): string {
  const { world } = useBoss();
  return openTasks(world.tasks.filter((t) => t.hold === undefined).length, "keeps its current settings", "keep their current settings");
}

/** The step agents: the executor, and then what it needs. */
function StepsField({ value, build, onChange, tried }: { readonly value: Role | LocalSteps | undefined; readonly build: Role; readonly onChange: (value: Role | LocalSteps | undefined) => void; readonly tried: boolean }): ReactNode {
  const local = value !== undefined && "executor" in value ? value : undefined;
  return (
    <RoleField
      before={
        <Select
          label="Step agents, executor"
          onChange={(executor) => {
            onChange(executor === "local" ? { ...localSteps, model: "", host: "" } : undefined);
          }}
          options={[
            ["claude", "Claude Code"],
            ["local", "A local model"],
          ]}
          value={local === undefined ? "claude" : "local"}
        />
      }
      hint={
        local === undefined
          ? `Ratchet starts a new agent for each attempt at a step. ${value !== undefined && !("executor" in value) && effortsOf(value.model).length === 0 ? `Boss gives Ratchet the model for these agents. The chosen model has no effort levels.` : "Boss gives Ratchet the model and the effort for these agents."}`
          : "A model on your own machine works the steps of a build. The build agent and the review agent still use Claude Code."
      }
      {...(local === undefined
        ? {}
        : {
            instead: (
              <div className={styles.local}>
                <TextField
                  code
                  label="Model"
                  onChange={(model) => {
                    onChange({ ...local, model });
                  }}
                  problem={tried && local.model.trim() === "" ? "Enter the name of the model, as the host knows it." : undefined}
                  value={local.model}
                />
                <TextField
                  code
                  wraps
                  hint="Enter the address of the server that runs the model."
                  label="Host"
                  onChange={(host) => {
                    onChange({ ...local, host });
                  }}
                  problem={tried ? hostProblem(local.host) : undefined}
                  value={local.host}
                />
              </div>
            ),
          })}
      label="Step agents"
      onChange={onChange}
      same={{ words: "Same as the build agent", role: build }}
      value={local === undefined ? (value as Role | undefined) : undefined}
    />
  );
}

export function ModelsForm(): ReactNode {
  const form = useSettings("models");
  const { value, set, tried } = form;
  const keep = useKeep();
  const { steps } = value;
  const localWrong = steps !== undefined && "executor" in steps && (steps.model.trim() === "" || hostProblem(steps.host) !== undefined);
  return (
    <>
      <Form
        about="A new task starts with these models and effort levels. You can change them when you start the task."
        applies="all projects"
        id="settings"
        onSubmit={() => {
          form.save(localWrong);
        }}
        title="Models and effort"
      >
        <Part title="Tasks">
          <RoleField
            hint="The draft agent reads the code and writes the plan with you."
            label="Draft agent"
            onChange={(draft) => {
              set(draft === undefined ? {} : { draft });
            }}
            usual={defaults.draft}
            value={value.draft}
          />
          <RoleField
            hint="The build agent starts the run for an approved plan and answers your messages."
            label="Build agent"
            onChange={(build) => {
              set(build === undefined ? {} : { build });
            }}
            usual={defaults.build}
            value={value.build}
          />
          <StepsField
            build={value.build}
            onChange={(next) => {
              set({ steps: next });
            }}
            tried={tried}
            value={value.steps}
          />
          <RoleField
            hint="A review agent checks every change before it's handed to you."
            label="Review agent"
            onChange={(review) => {
              set(review === undefined ? {} : { review });
            }}
            usual={defaults.review}
            value={value.review}
          />
        </Part>
        <Part about="Assistants have no cost limit. Their cost is shown at the bottom of each conversation." title="Assistants">
          <RoleField
            hint="Boss answers your questions about all projects and starts tasks for you."
            label="Boss"
            onChange={(boss) => {
              set(boss === undefined ? {} : { boss });
            }}
            usual={defaults.boss}
            value={value.boss}
          />
          <RoleField
            hint="A project whose plans are in a repository of their own has an assistant that can read its code and its plans."
            label="Project assistants"
            onChange={(assistants) => {
              set(assistants === undefined ? {} : { assistants });
            }}
            usual={defaults.assistants}
            value={value.assistants}
          />
        </Part>
      </Form>
      <SaveBar after={`New tasks will use these settings.${keep}`} form={form} wrong={localWrong} note={`The change applies to new tasks, the next review, and your next message to an assistant.${keep}`} />
    </>
  );
}

const whole = (text: string) => /^\d+$/.test(text.trim()) && Number(text) >= 1;
const dollars = (text: string) => Number(text) > 0;

export function LimitsForm(): ReactNode {
  const form = useSettings("limits");
  const { world } = useBoss();
  const { value, set, tried } = form;
  const keep = useKeep().replace("settings", "limits");
  const working = world.tasks.filter((t) => t.state === "working" && t.request === undefined).length;
  const wrong = {
    agents: whole(value.agents) ? undefined : "Enter a whole number of 1 or more. To stop all work, stop the tasks instead.",
    draftLimit: dollars(value.draftLimit) ? undefined : "Enter the limit as a number of dollars, such as 15.",
    buildLimit: dollars(value.buildLimit) ? undefined : "Enter the limit as a number of dollars, such as 10.",
    fresh: Number(value.fresh) >= 20 && Number(value.fresh) <= 95 ? undefined : "Enter a number from 20 to 95. A session needs enough context to do useful work and to write down its progress at the end.",
  };
  const refused = Object.values(wrong).some((w) => w !== undefined);
  const show = (problem: string | undefined) => (tried ? problem : undefined);
  const lower = whole(value.agents) && Number(value.agents) < working;
  return (
    <>
      <Form
        applies="all projects"
        id="settings"
        onSubmit={() => {
          form.save(refused);
        }}
        title="Limits"
      >
        <Part title="Agents">
          <TextField
            hint={
              lower
                ? `There ${working === 1 ? "is currently 1 agent" : `are currently ${working} agents`} working. Agents that are already working won't be stopped, and no new task starts until fewer than ${value.agents} are working.`
                : "Each working agent uses one slot. A task that is over the limit starts once a slot is available. Assistants and tasks that are waiting for you don't use a slot."
            }
            label="Agents working at once"
            onChange={(agents) => {
              set({ agents });
            }}
            problem={show(wrong.agents)}
            unit="agents"
            usual={defaults.agents}
            value={value.agents}
          />
        </Part>
        <Part about="A task that reaches its cost limit stops and asks you what to do. The task can exceed the limit slightly, because an agent stops only after its current request. During a run, it stops after the current attempt." title="Cost limits">
          <TextField
            before="$"
            label="Cost limit for a draft"
            onChange={(draftLimit) => {
              set({ draftLimit });
            }}
            problem={show(wrong.draftLimit)}
            unit=""
            usual={defaults.draftLimit}
            value={value.draftLimit}
          />
          <TextField
            before="$"
            label="Cost limit for a build"
            onChange={(buildLimit) => {
              set({ buildLimit });
            }}
            problem={show(wrong.buildLimit)}
            unit=""
            usual={defaults.buildLimit}
            value={value.buildLimit}
          />
        </Part>
        <Part title="Sessions">
          <TextField
            hint="When an agent's context reaches this level, the agent writes down its progress and continues in a new session. A mark on the context bar shows this level."
            label="Start a new session at"
            onChange={(fresh) => {
              set({ fresh });
            }}
            problem={show(wrong.fresh)}
            unit="% of the context"
            usual={defaults.fresh}
            value={value.fresh}
          />
        </Part>
      </Form>
      <SaveBar
        after="The agent limit and the session limit now apply to all tasks. New tasks will use the cost limits."
        wrong={refused}
        form={form}
        note={"agents" in form.patch || "fresh" in form.patch ? "The agent limit and the session limit apply to all tasks as soon as you save them. The cost limits apply only to new tasks." : `The change applies to new tasks.${keep}`}
      />
    </>
  );
}

export function RunsForm(): ReactNode {
  const form = useSettings("runs");
  const { value, set, tried } = form;
  const wrong = { attempts: whole(value.attempts), operations: whole(value.operations), silence: whole(value.silence) };
  const problem = (ok: boolean) => (tried && !ok ? "Enter a whole number of 1 or more." : undefined);
  return (
    <>
      <Form
        about="In a run, Ratchet works through the steps of an approved plan. Ratchet uses these settings for every run."
        applies="all projects"
        id="settings"
        onSubmit={() => {
          form.save(Object.values(wrong).includes(false));
        }}
        title="Runs"
      >
        <OneOf
          hint="Boss saves this choice in each new workspace, so it doesn't change how Ratchet commits in runs that you start outside Boss."
          label="Commits"
          onChange={(commits) => {
            set({ commits: commits === "user" ? "user" : "agent" });
          }}
          options={[
            { value: "agent", label: "The agents commit each step", why: "The agent commits a step after its gates pass, so you can revert a single step later.", usual: true },
            { value: "user", label: "You decide at the end", why: "Nothing is committed during the run. The build agent asks you about the commits when the plan is finished." },
          ]}
          value={value.commits}
        />
        <Part about="Ratchet starts a new attempt when an attempt fails. After the last attempt, the task fails and asks you what to do." title="Attempts">
          <TextField
            label="Attempts per step"
            onChange={(attempts) => {
              set({ attempts });
            }}
            problem={problem(wrong.attempts)}
            unit="attempts"
            usual={defaults.attempts}
            value={value.attempts}
          />
          <TextField
            hint="An attempt ends after this many actions. Each read, search, edit, and command counts as one action."
            label="Actions per attempt"
            onChange={(operations) => {
              set({ operations });
            }}
            problem={problem(wrong.operations)}
            unit="actions"
            usual={defaults.operations}
            value={value.operations}
          />
          <TextField
            hint="An attempt ends if the model sends no output for this long. Time spent running a command doesn't count."
            label="Idle timeout"
            onChange={(silence) => {
              set({ silence });
            }}
            problem={problem(wrong.silence)}
            unit="minutes"
            usual={defaults.silence}
            value={value.silence}
          />
        </Part>
      </Form>
      <SaveBar after="The next run will use these settings." form={form} wrong={Object.values(wrong).includes(false)} note="The change applies to the next run. A run that has already started keeps its current settings." />
    </>
  );
}

/** The browsers that get notifications (SET-6). A test or a removal happens at once, and is not part of the form. */
function Devices(): ReactNode {
  const { world, acts } = useBoss();
  const [sent, setSent] = useState<readonly string[]>([]);
  const list = world.devices ?? [];
  if (list.length === 0) {
    return null;
  }
  return (
    <Part about="Each of these browsers gets a notification. A removed device can be added again from that device." title="Devices">
      <ul className={styles.devices}>
        {list.map((device) => (
          <li key={device.name}>
            <strong>{device.name}</strong>
            <span>{device.accepted === undefined ? "No notification was accepted yet" : `Last notification accepted: ${device.accepted}`}</span>
            {device.error !== undefined && <Problem>{device.error}</Problem>}
            <div className={styles.ways}>
              {device.gone !== true && (
                <button
                  className={text.quietButton}
                  onClick={() => {
                    setSent((all) => [...all, device.name]);
                  }}
                  type="button"
                >
                  Send a test
                </button>
              )}
              <button
                className={text.quietButton}
                onClick={() => {
                  acts.devices(list.filter((d) => d !== device));
                }}
                type="button"
              >
                Remove
              </button>
              <span role="status">{sent.includes(device.name) ? "Test sent" : ""}</span>
            </div>
          </li>
        ))}
      </ul>
    </Part>
  );
}

/** Why this device can't have notifications, and what to do about it (SET-6). There is no button in these cases. */
const missing = {
  "home-screen": {
    what: "This iPhone can get notifications only from Boss on its home screen.",
    how: "Tap the Share button in Safari, choose Add to Home Screen, and open Boss from its new icon. Then allow notifications there.",
  },
  https: {
    what: "Notifications need an HTTPS address, and this page was opened over HTTP.",
    how: "Run `boss server install --tailnet` on the machine that runs Boss. Then open Boss at its https address on the tailnet, which `boss server status` shows.",
  },
  refused: {
    what: "Notifications from Boss were refused on this device, so the page can't ask again.",
    how: "Allow them for Boss in the settings of the browser or of the device, and then load this page again.",
  },
} as const;

export function NoticesForm(): ReactNode {
  const { world } = useBoss();
  const form = useSettings("notices");
  const [asked, setAsked] = useState(false);
  const { value, set } = form;
  return (
    <>
      <Form
        about="Boss sends one message each time one of these events happens. Boss doesn't send a message when work is going well."
        applies="all projects"
        id="settings"
        onSubmit={() => {
          form.save(false);
        }}
        title="Notifications"
      >
        <AnyOf
          hint="Eyeball sends its own message when a review is ready, so Boss doesn't send a second one."
          label="Events"
          onChange={(tell) => {
            set({ tell });
          }}
          options={[
            { value: "asks", label: "An agent asks you a question", why: "This includes requests to confirm something that only you can check." },
            { value: "failure", label: "A task fails", why: "A task fails when a step has used all of its attempts, or when Boss can't create the workspace." },
            { value: "limit", label: "A task reaches its cost limit" },
            { value: "files", label: "A task would lose files when it ends" },
            { value: "pull-request", label: "A pull request needs you", why: "This includes a pull request that is ready to merge, one that is still a draft, and one that was closed." },
          ]}
          value={value.tell}
        />
        <Part title="This device">
          {world.push !== undefined ? (
            <>
              <Problem>{missing[world.push].what}</Problem>
              <Rich blocks={[missing[world.push].how]} css={text} />
            </>
          ) : (
            <>
          <p>{asked ? "Your browser is asking you for permission. This device gets notifications after you allow them in the browser." : "This device doesn't get notifications from Boss yet."}</p>
          {!asked && (
            <p>
              <button
                className={text.quietButton}
                onClick={() => {
                  setAsked(true);
                }}
                type="button"
              >
                Allow notifications
              </button>
            </p>
          )}
            </>
          )}
        </Part>
        <Devices />
      </Form>
      <SaveBar after="This choice now applies to all tasks." form={form} note="The change applies to all tasks as soon as you save it." />
    </>
  );
}

export function MachineForm({ tried: pressed = false }: { readonly tried?: boolean }): ReactNode {
  const form = useSettings("machine", pressed);
  const { value, set, tried } = form;
  const { world } = useBoss();
  const inside = /^~\/src\/([^/]+)/.exec(value.folder);
  const folder =
    inside !== null
      ? `The folder ~/src/${inside[1] ?? ""} is a git repository, and git would treat every workspace in it as part of that repository. Choose a folder outside it, such as ~/workspaces.`
      : /^(~|)\/.+/.test(value.folder)
        ? undefined
        : "Enter the folder's full path, starting with / or ~/.";
  const prefix = /^[A-Za-z0-9._/-]*$/.test(value.prefix) && !/^\/|\/\/|\.\./.test(value.prefix) ? undefined : `Git doesn't accept ${value.prefix} at the start of a branch name. Use letters, numbers, and hyphens, and end the prefix with a slash.`;
  const open = world.tasks.filter((t) => t.hold === undefined).length;
  return (
    <>
      <Form
        about="All paths on this page are on the machine that runs Boss."
        applies="all projects"
        id="settings"
        onSubmit={() => {
          form.save(folder !== undefined || prefix !== undefined);
        }}
        title="This machine"
      >
        <TextField
          code
          wraps
          hint="Each task gets its own folder here, with a subfolder for each repository."
          label="Workspace folder"
          onChange={(next) => {
            set({ folder: next });
          }}
          problem={tried ? folder : undefined}
          usual={defaults.folder}
          value={value.folder}
        />
        <TextField
          code
          hint={`Boss puts this prefix in front of the workspace name to form the branch name. For example, the workspace berth-list uses the branch ${value.prefix}berth-list.`}
          label="Branch prefix"
          onChange={(next) => {
            set({ prefix: next });
          }}
          problem={tried ? prefix : undefined}
          optional
          value={value.prefix}
        />
        <Part about="Boss chooses these folders, and you can't change them here." title="Other folders">
          <Facts
            rows={[
              { name: "Clones", value: <code className={text.code}>~/.local/share/boss/clones</code> },
              { name: "Settings", value: <code className={text.code}>~/.config/boss</code> },
            ]}
          />
        </Part>
        <Part about="Boss checked for these programs when it started. Git can use your GitHub sign-in from gh to read repositories." title="Programs">
          <Facts
            rows={[
              { name: "Git", value: "Installed, version 2.56.1" },
              { name: "Claude Code", value: "Installed and signed in" },
              { name: "Ratchet", value: "Installed" },
              { name: "Eyeball", value: "Installed" },
              { name: "gh", value: "Installed and signed in to GitHub" },
            ]}
          />
        </Part>
      </Form>
      <SaveBar after="New workspaces will use these settings." form={form} wrong={folder !== undefined || prefix !== undefined} note={`The change applies to new workspaces.${openTasks(open, "keeps its current folder and branch", "keep their current folders and branches")}`} />
    </>
  );
}

/** "Draft agent, opus-5-5, high effort", for a place where a value is only read. */
export function inherited(settings: Settings): readonly { readonly name: string; readonly value: string }[] {
  return [
    { name: "Draft agent", value: setupLine(settings.draft) },
    { name: "Build agent", value: setupLine(settings.build) },
    { name: "Assistant", value: setupLine(settings.assistants) },
    { name: "Commits", value: settings.commits === "agent" ? "The agents commit each step" : "You decide at the end" },
    { name: "Cost limits", value: `$${settings.draftLimit} for a draft, $${settings.buildLimit} for a build` },
  ];
}
