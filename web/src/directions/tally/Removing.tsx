import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { count, lostWith } from "../../story/index.js";
import type { Commit, Task } from "../../story/index.js";
import { OneOf, Problem } from "./Fields.js";
import styles from "./Forms.module.css";
import { useBoss } from "./go.js";
import own from "./Removing.module.css";
import text from "./text.module.css";

/** Commits that exist in one place only, under the repository or the branch that has them. */
export function LostCommits({ groups }: { readonly groups: readonly { readonly key: string; readonly title: ReactNode; readonly commits: readonly Commit[] }[] }): ReactNode {
  return (
    <div className={own.lost}>
      {groups.map((g) => (
        <section key={g.key}>
          <h4>
            {g.title} <span>{g.commits.length}</span>
          </h4>
          <ul>
            {g.commits.map((c) => (
              <li key={c.id}>
                <code className={text.code}>{c.id}</code> {c.subject}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/**
 * Removes a task that will not land. Boss lists the work that is only in the
 * workspace. Commits can stay in the clones, and that is the choice that is made
 * already. Files that nobody committed have no place to stay in.
 */
export function RemoveTask({ task, asked }: { readonly task: Task; /** Opens at the question. */ readonly asked: boolean }): ReactNode {
  const { world, acts, go } = useBoss();
  const [open, setOpen] = useState(asked);
  const [commits, setCommits] = useState<"keep" | "delete">("keep");
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (open) {
      top.current?.focus({ preventScroll: true });
      top.current?.closest("section")?.scrollIntoView({ block: "nearest" });
    }
  }, [open]);
  if (!world.tasks.some((t) => t.id === task.id)) {
    return null;
  }
  if (!open) {
    return (
      <p className={own.ask}>
        <button
          className={text.quietButton}
          onClick={() => {
            setOpen(true);
          }}
          type="button"
        >
          Remove this task
        </button>
      </p>
    );
  }
  const lost = lostWith(world, task);
  const held = task.hold !== undefined || task.making !== undefined;
  const n = lost.commits.reduce((sum, r) => sum + r.commits.length, 0);
  const files = lost.files.reduce((sum, r) => sum + r.paths.length, 0);
  const home = world.projects.find((p) => p.name === task.project)?.home ?? "";
  const gone = [commits === "delete" && n > 0 ? count(n, "commit") : "", files > 0 ? count(files, "file") : ""].filter(Boolean).join(" and ");
  return (
    <section className={`${styles.remove} ${own.question}`} data-here={asked ? true : undefined}>
      <h2 ref={top} tabIndex={-1}>
        Remove {task.name}?
      </h2>
      <p>
        Boss stops the task and deletes its workspace.{task.kind === "build" ? ` The plan stays in ${home}, and you can build it again.` : ""}
        {held || (n === 0 && files === 0) ? " The workspace doesn't contain any work yet." : ""}
      </p>
      {n > 0 && (
        <>
          <p>The workspace contains {count(n, "commit")} that {n === 1 ? "exists" : "exist"} nowhere else:</p>
          <LostCommits groups={lost.commits.map((r) => ({ key: r.repo, title: r.repo, commits: r.commits }))} />
          <OneOf
            label="Commits"
            onChange={(next) => {
              setCommits(next === "delete" ? "delete" : "keep");
            }}
            options={[
              { value: "keep", label: "Keep the commits", why: "Boss keeps the commits on a branch in each repository's clone.", usual: true },
              { value: "delete", label: "Delete the commits", why: "Deleted commits cannot be recovered, because they exist nowhere else." },
            ]}
            value={commits}
          />
        </>
      )}
      {files > 0 && (
        <>
          <Problem>{files === 1 ? "1 file has uncommitted changes. Boss deletes the changes together with the workspace, and they cannot be recovered." : `${files} files have uncommitted changes. Boss deletes the changes together with the workspace, and they cannot be recovered.`}</Problem>
          <div className={own.lost}>
            {lost.files.map((r) => (
              <section key={r.repo}>
                <h4>{r.repo}</h4>
                <ul>
                  {r.paths.map((p) => (
                    <li key={p}>
                      <code className={text.code}>{p}</code>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
      <p className={styles.ways}>
        <button
          className={text.button}
          onClick={() => {
            setOpen(false);
          }}
          type="button"
        >
          Keep the task
        </button>
        <button
          className={text.quietButton}
          onClick={() => {
            acts.remove(task, commits);
            go({ at: "home" });
          }}
          type="button"
        >
          {gone === "" ? "Remove the task" : `Delete ${gone} and remove the task`}
        </button>
      </p>
    </section>
  );
}
