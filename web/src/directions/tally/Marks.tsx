import type { ReactNode } from "react";

import type { TodoState } from "../../story/index.js";
import styles from "./Marks.module.css";

/** A block that fills up: empty, half full, and full with a check. */
export function Mark({ state, label }: { readonly state: TodoState; readonly label?: string }): ReactNode {
  return (
    <svg className={styles.mark} height="14" viewBox="0 0 14 14" width="14" {...(label === undefined ? { "aria-hidden": true } : { role: "img", "aria-label": label })}>
      {state === "done" ? <rect className={styles.full} height="14" width="14" /> : <rect className={styles.edge} height="12.5" width="12.5" x="0.75" y="0.75" />}
      {state === "doing" && <rect className={styles.full} height="7" width="14" y="7" />}
      {state === "done" && <path className={styles.check} d="M3 7.2 5.9 10 11 4.2" />}
    </svg>
  );
}

/** Something waits for the user now. */
export function Hold(): ReactNode {
  return <span aria-hidden="true" className={styles.hold} />;
}

/**
 * What the user will have to do later in a plan, such as "You will confirm:". The
 * words are bold, so the steps that need the user can be found while scanning. It
 * has no mark beside it: an empty outline looks like a missing glyph, and a gray
 * block looks like the one of something that waits now to readers who see no color.
 */
export function Yours({ children }: { readonly children: ReactNode }): ReactNode {
  return <strong className={styles.yours}>{children}</strong>;
}

/** Something opens below, or closes again. */
export function Chevron({ open = false, up = false }: { readonly open?: boolean; readonly up?: boolean }): ReactNode {
  return (
    <svg aria-hidden="true" className={`${styles.chevron} ${open === up ? "" : styles.turned}`} height="12" viewBox="0 0 12 12" width="12">
      <path d="M2 4l4 4 4-4" />
    </svg>
  );
}

/** Something is wrong here. A full block like that of what is done, with a cross in the place of the check. */
export function Cross(): ReactNode {
  return (
    <svg aria-hidden="true" className={styles.mark} height="14" viewBox="0 0 14 14" width="14">
      <rect className={styles.full} height="14" width="14" />
      <path className={styles.check} d="M3.5 3.5l7 7M10.5 3.5l-7 7" />
    </svg>
  );
}
