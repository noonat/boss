import type { ReactNode } from "react";

import type { World } from "../../story/index.js";
import { Form, Problem } from "./Fields.js";
import styles from "./Forms.module.css";

/** A file of settings with an error, in the place of a form that is filled from it (SET-1). */
export function FileError({ broken, title }: { readonly broken: NonNullable<World["broken"]>; readonly title: string }): ReactNode {
  return (
    <Form id="settings" title={title}>
      <Problem>Boss can't read {broken.path}</Problem>
      <pre className={styles.git} tabIndex={0}>
        {broken.error}
      </pre>
      <p>Correct the file on the machine that runs Boss. This page reads it again after you save it.</p>
      <p>Until then, Boss uses the settings that it read last, starts no new task, and saves no change from this page.</p>
    </Form>
  );
}
