import type { ReactNode } from "react";

import { count } from "../../story/index.js";
import { waitingForYou, workingNow } from "../../shared/desk.js";
import { useBoss, useLink } from "./go.js";
import { GroupHead } from "./GroupHead.js";
import styles from "./Project.module.css";
import text from "./text.module.css";

/** The name of a project, wherever a screen has it. It leads to the project. */
export function ProjectLink({ name, className = "" }: { readonly name: string; readonly className?: string | undefined }): ReactNode {
  const link = useLink();
  return (
    <a className={`${text.project} ${className}`} {...link({ at: "project", name })}>
      {name}
    </a>
  );
}

/** Every project with what goes on in it, in one line. A project with nothing under way has no other row on Home. */
export function Projects(): ReactNode {
  const { world } = useBoss();
  const link = useLink();
  return world.projects.length === 0 ? null : (
    <section>
      <GroupHead count={world.projects.length} title="Projects" wide />
      <ul>
        {world.projects.map((p) => {
          const tasks = world.tasks.filter((t) => t.project === p.name);
          const held = waitingForYou(tasks).length;
          const works = workingNow(tasks).length;
          const plans = world.plans.filter((x) => x.project === p.name && x.state === "approved").length;
          const parts = [held > 0 ? `${held} waiting for you` : "", works > 0 ? `${works} working` : "", plans > 0 ? count(plans, "approved plan") : "", p.ideas.length > 0 ? count(p.ideas.length, "idea") : ""].filter(Boolean);
          return (
            <li key={p.name}>
              <a className={styles.row} {...link({ at: "project", name: p.name })}>
                <span className={styles.name}>{p.name}</span>
                <span className={styles.line}>{parts.length === 0 ? "No tasks or plans yet" : parts.join(", ")}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
