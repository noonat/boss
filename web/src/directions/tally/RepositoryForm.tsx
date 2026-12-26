import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { count } from "../../story/index.js";
import type { Holds, Repository, World } from "../../story/index.js";
import { Bar, Facts, Form, OneOf, Part, Problem, TextField } from "./Fields.js";
import { useForm } from "./form.js";
import { openTasks, SaveBar } from "./General.js";
import { useBoss, useLink } from "./go.js";
import { LostCommits } from "./Removing.js";
import styles from "./Forms.module.css";
import text from "./text.module.css";

/** The key that ssh offers on this machine. It is invented. */
const publicKey = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIExampleExampleExampleExampleExampleExample0 you@harbor-desk";

const hostOf = (remote: string) => /^(?:[a-z+]+:\/\/)?(?:[^@/]+@)?([^:/]+)[:/]/.exec(remote)?.[1] ?? "";
const nameOf = (remote: string) => /([^/:]+?)(?:\.git)?\/?$/.exec(remote)?.[1] ?? "";

/** A user name with a password, or a token alone, before the host of an HTTPS address. */
const withSecret = (remote: string) => /^https?:\/\/[^/@]+@/.test(remote);

function remoteProblem(remote: string): string | undefined {
  if (remote === "") {
    return "Enter the repository's address.";
  }
  // The message must not repeat the address, because it holds a credential.
  if (withSecret(remote)) {
    return "This address contains a password or a token, which Boss would store in its settings. Remove everything between https:// and the host name. Git gets your credentials from its credential helper.";
  }
  return /^(git@[^:\s]+:|https:\/\/|ssh:\/\/)\S+$/.test(remote) ? undefined : "Git can't clone this address. Enter an address such as https://github.com/owner/name.git.";
}

const problems = {
  remote: (r: Repository) => remoteProblem(r.remote.trim()),
  holds: (r: Repository) => (r.holds === undefined ? "Choose what the repository contains. Boss handles plans and code differently." : undefined),
  land: (r: Repository) => (r.holds !== "plans" && r.land === "pull_request" && r.remote !== "" && hostOf(r.remote) !== "github.com" ? `Boss can open pull requests only on GitHub, and this repository is on ${hostOf(r.remote)}. Choose Merge instead.` : undefined),
  target: (r: Repository) => (r.target === "" || /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(r.target) ? undefined : `Git doesn't accept ${r.target} as a branch name.`),
} as const;

interface PartProps {
  readonly value: Repository;
  readonly set: (patch: Partial<Repository>) => void;
  readonly tried: boolean;
}

/** What a repository holds and how its work lands, for a new one and for one that exists. */
function Choices({ value, set, tried }: PartProps): ReactNode {
  const show = (of: keyof typeof problems) => (tried ? problems[of](value) : undefined);
  const branch = value.clone.kind === "ready" ? value.clone.branch : undefined;
  return (
    <>
      <OneOf
        label="Contents"
        onChange={(holds) => {
          set({ holds: holds as Holds });
        }}
        options={[
          { value: "code", label: "Code" },
          { value: "plans", label: "Plans", why: "You approve a plan before its build starts. Agents push their edits to the plan files directly to the target branch." },
          { value: "both", label: "Plans and code", why: "Plans and code are reviewed and landed together." },
        ]}
        problem={show("holds")}
        value={value.holds}
      />
      {(value.holds === "plans" || value.holds === "both") && (
        <TextField
          code
          hint={value.holds === "plans" ? "Each folder inside the plans folder is a project. If you leave this field empty, Boss looks for projects at the top level of the repository." : "Enter the folder that contains the plans, such as specs. Each folder inside it is a project."}
          optional
          label="Plans folder"
          onChange={(folder) => {
            set({ folder });
          }}
          value={value.folder}
        />
      )}
      {value.holds !== "plans" && (
        <OneOf
          label="Landing"
          onChange={(land) => {
            set({ land: land === "merge" ? "merge" : "pull_request" });
          }}
          options={[
            { value: "pull_request", label: "Pull request", why: "After you approve the changes, Boss opens a draft pull request on GitHub, and you merge it there.", usual: true },
            { value: "merge", label: "Merge", why: "After you approve the changes, Boss merges them into the target branch and pushes it." },
          ]}
          problem={show("land")}
          value={value.land}
        />
      )}
      <TextField
        code
        hint={`Changes land on this branch. If you leave this field empty, they land on the repository's default branch${branch === undefined ? "" : `, which is currently ${branch}`}.`}
        optional
        label="Target branch"
        onChange={(target) => {
          set({ target });
        }}
        problem={show("target")}
        value={value.target}
      />
      <TextField
        wraps
        hint="Agents read the description when they choose which repositories a plan needs."
        optional
        label="Description"
        onChange={(about) => {
          set({ about });
        }}
        value={value.about}
      />
    </>
  );
}

const blank: Repository = { name: "", remote: "", about: "", folder: "", land: "pull_request", target: "", clone: { kind: "none" } };

/** Adds a repository to the list and starts its clone. */
export function NewRepositoryForm({ name: wanted }: { readonly name: string }): ReactNode {
  const { world, acts, go } = useBoss();
  const form = useForm<Repository>("repo:new", blank);
  const { value, set, tried } = form;
  const name = value.name !== "" ? value.name : nameOf(value.remote);
  const nameWrong =
    value.remote === "" || /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name) ? (world.repositories.some((r) => r.name === name) ? `Boss already has a repository named ${name}. Choose another name.` : undefined) : "Use only letters, numbers, and hyphens, because Boss also uses this name for a folder.";
  return (
    <>
      <Form
        about={wanted === "" ? "Boss creates its own clone and doesn't change your existing checkouts." : `The plan needs a repository named ${wanted}. After you add it, you can start the build.`}
        id="settings"
        onSubmit={() => {
          const wrong = [nameWrong, ...Object.values(problems).map((p) => p(value))].some((w) => w !== undefined);
          form.submit(wrong, () => {
            acts.repository(name, { ...value, name, remote: value.remote.trim(), clone: { kind: "cloning", percent: 0 } });
            go({ at: "settings", open: `repo:${name}` });
          });
        }}
        title="Add a repository"
      >
        <TextField
          code
          wraps
          hint="Use the HTTPS address, such as https://github.com/owner/name.git. An SSH address also works if this machine's SSH key is added to your GitHub account."
          label="Address"
          onChange={(remote) => {
            set({ remote });
          }}
          problem={tried ? problems.remote(value) : undefined}
          value={value.remote}
        />
        <TextField
          code
          hint={wanted !== "" && name !== "" && name !== wanted ? `The plan uses the name ${wanted} for this repository, so enter ${wanted} here.` : "Plans use this name to refer to the repository, so you can't change the name later."}
          label="Name"
          onChange={(next) => {
            set({ name: next });
          }}
          problem={tried ? nameWrong : undefined}
          value={name}
        />
        <Choices set={set} tried={tried} value={value} />
      </Form>
      <Bar action={name === "" ? "Add and clone" : `Add and clone ${name}`} form="settings" />
    </>
  );
}

/** Commands for the machine that runs Boss, with a button to copy them. */
function Copied({ what, value }: { readonly what: string; readonly value: string }): ReactNode {
  const [copied, setCopied] = useState<"yes" | "no">();
  return (
    <>
      <code className={styles.key}>
        {/* A browser may break a line after a hyphen, and a flag that is cut in two reads as two words. */}
        {value.split(/(\s)/).map((word, i) => (word.startsWith("--") ? <span key={i}>{word}</span> : word))}
      </code>
      <button
        className={text.quietButton}
        onClick={() => {
          // The clipboard is refused on an address without https, and the page has to say so.
          void Promise.resolve(navigator.clipboard?.writeText(value) ?? Promise.reject(new Error("no clipboard"))).then(
            () => {
              setCopied("yes");
            },
            () => {
              setCopied("no");
            },
          );
        }}
        type="button"
      >
        Copy the {what}
      </button>
      <span role="status">{copied === "yes" ? "Copied" : copied === "no" ? `The browser didn't allow Boss to copy the ${what}. Select the text and copy it yourself.` : ""}</span>
    </>
  );
}

const signIn = "gh auth login --hostname github.com --git-protocol https --web\ngh auth setup-git --hostname github.com";

/** Git over HTTPS has no sign-in for this host. */
function NoSignIn({ repo, host }: { readonly repo: Repository; readonly host: string }): ReactNode {
  const github = host === "github.com";
  return (
    <Part title={`Sign in to ${github ? "GitHub" : host}`}>
      {github ? (
        <ol className={styles.steps}>
          <li>
            <span>Open a terminal on the machine that runs Boss, and run these two commands. The first command signs you in to GitHub, and the second one lets git use that sign-in.</span>
            <Copied value={signIn} what="commands" />
          </li>
          <li>
            <span>Sign in with a GitHub account that can read {repo.name}.</span>
          </li>
          <li>
            <span>Return to this page and press Try again.</span>
          </li>
        </ol>
      ) : (
        <p>Set up a git credential helper for {host} on the machine that runs Boss. Then return to this page and press Try again.</p>
      )}
    </Part>
  );
}

/** The host did not accept this machine's SSH key. The HTTPS address needs none, so it comes first. */
function NoKey({ remote, host, address, onAddress }: { readonly remote: string; readonly host: string; readonly address: string; readonly onAddress: (remote: string) => void }): ReactNode {
  const github = host === "github.com";
  const https = remote.replace(/^git@([^:]+):/, "https://$1/").replace(/^ssh:\/\/(?:[^@/]+@)?/, "https://");
  return (
    <>
      <Part title="Use the HTTPS address instead">
        <p>{github ? "Over HTTPS, git can use your GitHub sign-in on this machine, so you don't need an SSH key." : "Over HTTPS, git gets your credentials from its credential helper, so you don't need an SSH key."}</p>
        {address === https ? (
          <p role="status">The address has been changed. Press Try again to clone the repository over HTTPS.</p>
        ) : (
          <p>
            <button
              className={text.quietButton}
              onClick={() => {
                onAddress(https);
              }}
              type="button"
            >
              Change to the HTTPS address
            </button>
          </p>
        )}
      </Part>
      <Part title={`Or add the SSH key to ${github ? "GitHub" : host}`}>
        <ol className={styles.steps}>
          <li>
            <span>Copy this machine's public key. A public key is safe to share.</span>
            <Copied value={publicKey} what="public key" />
          </li>
          {github ? (
            <>
              <li>
                <span>
                  Open{" "}
                  <a className={styles.out} href="https://github.com/settings/ssh/new" rel="noreferrer" target="_blank">
                    github.com/settings/ssh/new
                  </a>{" "}
                  with an account that can read this repository.
                </span>
              </li>
              <li>
                <span>Paste the key into the Key field, and then press Add SSH key.</span>
              </li>
            </>
          ) : (
            <li>
              <span>Add the key to your account's SSH keys on {host}.</span>
            </li>
          )}
          <li>
            <span>Return to this page and press Try again.</span>
          </li>
        </ol>
      </Part>
    </>
  );
}

/** What is wrong with a clone, in git's words, and what to do about it. */
function Failure({ repo, address, problem, onAddress }: { readonly repo: Repository; readonly address: string; readonly problem: string | undefined; readonly onAddress: (remote: string) => void }): ReactNode {
  if (repo.clone.kind !== "failed") {
    return null;
  }
  const host = hostOf(repo.remote);
  const site = host === "github.com" ? "GitHub" : host;
  const field = <TextField label="Address" code onChange={onAddress} problem={problem} wraps value={address} />;
  const git = (
    <pre className={styles.git} tabIndex={0}>
      {repo.clone.git}
    </pre>
  );
  if (repo.clone.why === "address") {
    return (
      <>
        <Problem>{host === "github.com" ? "GitHub didn't find this repository" : "Git didn't find this repository"}</Problem>
        {git}
        <p>{site} says that a repository isn't found if the address is wrong, and also if your account can't read it. Check the address first. If it is correct, sign in with an account that can read the repository.</p>
        {field}
      </>
    );
  }
  const https = repo.remote.startsWith("https://");
  return (
    <>
      <Problem>{https ? `Git isn't signed in to ${site} on this machine` : `${site} didn't accept this machine's SSH key`}</Problem>
      {git}
      {https && <p>Git shows the same error if the address is wrong, so check the address too.</p>}
      {field}
      {https ? <NoSignIn host={host} repo={repo} /> : <NoKey address={address} host={host} onAddress={onAddress} remote={repo.remote} />}
    </>
  );
}

/** Work of the open tasks that would lose their repository. */
function usersOf(world: World, name: string) {
  const inProject = (project: string) => {
    const p = world.projects.find((x) => x.name === project);
    return p?.code.includes(name) === true || p?.home === name;
  };
  return { tasks: world.tasks.filter((t) => t.hold === undefined && t.state !== "done" && inProject(t.project)), projects: world.projects.filter((p) => inProject(p.name)) };
}

/** Asks before it removes, or says what has to be done first. */
function Remove({ repo, onKeep }: { readonly repo: Repository; readonly onKeep: () => void }): ReactNode {
  const { world, acts, go } = useBoss();
  const link = useLink();
  const { tasks, projects } = usersOf(world, repo.name);
  const loose = repo.loose ?? [];
  const commits = loose.reduce((n, b) => n + b.commits.length, 0);
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    top.current?.focus({ preventScroll: true });
    top.current?.closest("section")?.scrollIntoView({ block: "nearest" });
  }, []);
  const lost = loose.map((b) => ({ key: b.branch, title: <>Branch {b.branch}</>, commits: b.commits }));
  if (tasks.length > 0 || projects.length > 0) {
    return (
      <section className={styles.remove} data-here>
        <h3 ref={top} tabIndex={-1}>
          {repo.name} can't be removed yet
        </h3>
        <Problem>The following tasks and projects still use {repo.name}.</Problem>
        <ul className={styles.reasons}>
          {tasks.map((t) => (
            <li key={t.id}>
              <a className={styles.way} {...link({ at: "task", id: t.id })}>
                {t.name}
              </a>
              <span>This task's workspace uses {repo.name}. Land or remove the task first.</span>
            </li>
          ))}
          {projects.map((p) => (
            <li key={p.name}>
              <a className={styles.way} {...link({ at: "settings", open: `project:${p.name}` })}>
                {p.name}
              </a>
              <span>Remove {repo.name} from this project's repositories first.</span>
            </li>
          ))}
        </ul>
        {commits > 0 && (
          <>
            <p>The clone also contains {count(commits, "commit")} that {commits === 1 ? "exists" : "exist"} nowhere else. Boss will ask you about {commits === 1 ? "this commit" : "these commits"} when nothing uses {repo.name} anymore.</p>
            <LostCommits groups={lost} />
          </>
        )}
        <p>
          <button className={text.quietButton} onClick={onKeep} type="button">
            Close
          </button>
        </p>
      </section>
    );
  }
  const ready = repo.clone.kind === "ready";
  return (
    <section className={styles.remove} data-here>
      <h3 ref={top} tabIndex={-1}>
        {commits > 0 ? `Remove ${repo.name} and delete ${count(commits, "commit")}?` : `Remove ${repo.name}?`}
      </h3>
      {commits > 0 && (
        <>
          <Problem>{commits === 1 ? "The clone contains 1 commit that exists nowhere else. Boss deletes this commit with the clone, and it cannot be recovered." : `The clone contains ${commits} commits that exist nowhere else. Boss deletes these commits with the clone, and they cannot be recovered.`}</Problem>
          <LostCommits groups={lost} />
          <p>To keep the commits, push {loose.length === 1 ? "the branch" : "the branches"} before you remove the repository.</p>
        </>
      )}
      <p>
        {repo.clone.kind === "ready" ? `Boss deletes the clone (${repo.clone.size}) and the settings for ${repo.name}.` : `Boss has no clone of ${repo.name}, so it deletes only the settings.`} The repository on {hostOf(repo.remote)} and your own checkouts don't change. {ready ? "You can add the repository again later." : ""}
      </p>
      <p className={styles.ways}>
        <button className={text.button} onClick={onKeep} type="button">
          Keep {repo.name}
        </button>
        <button
          className={text.quietButton}
          onClick={() => {
            acts.repository(repo.name, undefined);
            go({ at: "settings" });
          }}
          type="button"
        >
          {commits > 0 ? `Delete ${count(commits, "commit")} and remove ${repo.name}` : `Remove ${repo.name}`}
        </button>
      </p>
    </section>
  );
}

/** How far git is, from the lines that it prints. */
function Progress({ percent }: { readonly percent: number }): ReactNode {
  const words = percent < 6 ? "Git is connecting to the remote." : percent < 80 ? `Git is receiving objects (${Math.round(((percent - 6) / 74) * 100)}%).` : `Git is resolving deltas (${Math.round(((percent - 80) / 20) * 100)}%).`;
  return (
    <section aria-label="Clone" className={styles.clone}>
      <h3>Cloning, {percent}%</h3>
      <span aria-label="Clone" aria-valuemax={100} aria-valuemin={0} aria-valuenow={percent} className={styles.progress} role="progressbar">
        <span style={{ inlineSize: `${percent}%` }} />
      </span>
      <p>{words} Cloning continues if you leave this page. Tasks that need this repository wait until the clone is finished.</p>
    </section>
  );
}

/** The settings of one repository, with the state of its clone above them. */
export function RepositoryForm({ name, removing: asked }: { readonly name: string; readonly removing: boolean }): ReactNode {
  const { world, acts } = useBoss();
  const repo = world.repositories.find((r) => r.name === name);
  const form = useForm<Repository>(`repo:${name}`, repo ?? blank);
  const [removing, setRemoving] = useState(asked);
  if (repo === undefined) {
    return <Form about="Boss doesn't have this repository. It may have been removed." id="settings" title={name}>{null}</Form>;
  }
  const { value, set, tried } = form;
  const { clone } = repo;
  const moved = value.remote !== repo.remote;
  const save = () => {
    // The clone goes on while the form is open, so its state is never taken from the form.
    const { clone: _clone, ...patch } = form.patch;
    form.submit(Object.values(problems).some((p) => p(value) !== undefined), () => {
      acts.repository(name, { ...repo, ...patch, clone: clone.kind === "failed" ? { kind: "cloning", percent: 0 } : clone });
    });
  };
  const users = usersOf(world, name).tasks.length;
  return (
    <>
      <Form applies={`every task and project that uses ${name}`} id="settings" onSubmit={save} title={name}>
        {clone.kind === "cloning" && <Progress percent={clone.percent} />}
        {clone.kind === "failed" && (
          <Failure
            address={value.remote}
            onAddress={(remote) => {
              set({ remote });
            }}
            problem={tried ? problems.remote(value) : undefined}
            repo={repo}
          />
        )}
        {clone.kind === "ready" && (
          <Facts
            rows={[
              { name: "Clone", value: `${clone.size}, fetched ${clone.fetched}` },
              { name: "Default branch", value: clone.branch },
            ]}
          />
        )}
        <Choices set={set} tried={tried} value={value} />
        {clone.kind !== "failed" && (
          <TextField
            code
            wraps
            {...(moved ? { hint: "Change the address only if the repository has moved. The clone keeps its commits." } : {})}
            label="Address"
            onChange={(remote) => {
              set({ remote });
            }}
            problem={tried ? problems.remote(value) : undefined}
            value={value.remote}
          />
        )}
        {repo.own !== undefined && (
          <Part about={`These settings come from the file ratchet.json in ${name}. Edit that file to change them.`} title="Settings in the repository">
            <Facts rows={repo.own.map((o) => ({ name: o.name, value: o.name === "Setup command" ? <code className={text.code}>{o.value}</code> : o.value }))} />
          </Part>
        )}
        {removing ? (
          <Remove
            onKeep={() => {
              setRemoving(false);
            }}
            repo={repo}
          />
        ) : (
          <p className={styles.ways}>
            <button
              className={text.quietButton}
              onClick={() => {
                setRemoving(true);
              }}
              type="button"
            >
              Remove {name} from Boss
            </button>
          </p>
        )}
      </Form>
      {clone.kind === "failed" ? (
        <Bar action="Try again" form="settings" note={form.changes > 0 ? "Boss saves your changes before it tries again." : undefined} />
      ) : (
        <SaveBar
          after={moved ? "The next fetch will use the new address." : "New tasks will use these settings."}
          form={form}
          wrong={Object.values(problems).some((p) => p(value) !== undefined)}
          note={`The change applies to new tasks.${openTasks(users, "keeps its current settings", "keep their current settings")}`}
        />
      )}
    </>
  );
}
