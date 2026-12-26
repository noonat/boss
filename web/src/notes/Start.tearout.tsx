import { changes, earlier, groups } from "./notes.js";
import type { Change } from "./notes.js";
import styles from "./Notes.module.css";

function Changes({ of }: { readonly of: readonly Change[] }) {
  return of.map((change) => (
    <section key={change.on}>
      <h3>{change.on}</h3>
      {change.did.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </section>
  ));
}

/** Every tearout with its description, in the order to read them. */
export function AllMockups() {
  return (
    <main className={styles.start}>
      <h1>Boss mockups, round seven</h1>
      <p>
        In this round, all interface text was rewritten, the columns became resizable, and several decisions were built in. Three mockups are
        new: removing a task, deleting commits together with a repository, and an SSH key that GitHub refuses.
      </p>
      <p>
        All projects, tasks, and numbers are invented, and no button has an effect outside this page. The bar above each mockup has a note about
        it and is not part of the design. When one note is closed, all notes are closed.
      </p>
      {groups.map((group) => (
        <section key={group.title}>
          <h2>{group.title}</h2>
          <ul className={styles.list}>
            {group.notes.map((note) => (
              <li key={note.name}>
                <a className={styles.entry} href={`#/${note.name}`}>
                  {note.title}
                </a>
                {note.decide !== undefined && <span className={styles.flag}>Decision needed</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <h2>What this round changed</h2>
      <Changes of={changes} />
      <h2>What round six added</h2>
      <Changes of={earlier} />
    </main>
  );
}
