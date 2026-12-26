import type { ReactNode } from "react";

import { useBoss, useLink } from "./go.js";
import type { Place } from "./go.js";
import { GroupHead } from "./GroupHead.js";
import { Mark } from "./Marks.js";
import styles from "./Missing.module.css";

/** What Boss does not have yet, in the place of the tasks. Each row leads to the screen that is used for it later too. */
export function Missing(): ReactNode {
  const { world } = useBoss();
  const link = useLink();
  const plans = world.repositories.filter((r) => r.holds === "plans" || r.holds === "both");
  const code = world.repositories.filter((r) => r.holds === "code" || r.holds === "both");
  const steps: readonly { readonly title: string; readonly why: string; readonly done?: string; readonly to: Place; readonly ready: boolean }[] = [
    {
      title: "Add a repository for your plans",
      why: "If you don't have one yet, create a repository on GitHub with a README file. Boss needs a default branch, and an empty repository doesn't have one.",
      ...(plans[0] === undefined ? {} : { done: plans.map((r) => r.name).join(", ") }),
      to: { at: "settings", open: "repo:new" },
      ready: true,
    },
    {
      title: "Add a code repository",
      why: "Add each repository that your first task may change. You can add more repositories later.",
      ...(code[0] === undefined ? {} : { done: code.map((r) => r.name).join(", ") }),
      to: { at: "settings", open: "repo:new" },
      ready: true,
    },
    {
      title: "Create a project",
      why: "A project has a list of plans and an assistant that can read its code.",
      ...(world.projects[0] === undefined ? {} : { done: world.projects.map((p) => p.name).join(", ") }),
      to: { at: "settings", open: "project:new" },
      ready: plans.length > 0,
    },
    { title: "Draft the first plan", why: "Describe what you want in your own words. An agent reads the code and writes the plan with you.", to: { at: "home", start: true }, ready: world.projects.length > 0 },
  ];
  const next = steps.find((s) => s.done === undefined);
  return (
    <section>
      <GroupHead title="Set up Boss" wide />
      <ol>
        {steps.map((s) => {
          const inside = (
            <>
              <Mark label={s.done === undefined ? "Not done" : "Done"} state={s.done === undefined ? "open" : "done"} />
              <span className={styles.title}>{s.title}</span>
              <span className={styles.why}>{s.done ?? s.why}</span>
            </>
          );
          return (
            <li key={s.title}>
              {s.ready ? (
                <a className={`${styles.row} ${s === next ? styles.next : ""}`} {...link(s.to)}>
                  {inside}
                </a>
              ) : (
                <div className={styles.row}>{inside}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
