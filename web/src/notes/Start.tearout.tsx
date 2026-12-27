import { changes, earlier, groups, latest } from "./notes.js";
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
      <h1>Boss mockups, round eight</h1>
      <p>
        This round adds the parts of the page that had no mockup. They are in the first four groups below, which start with New. The other
        mockups are the ones from before.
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
      <h2>What this round added</h2>
      <Changes of={latest} />
      <h2>What round seven changed</h2>
      <Changes of={changes} />
      <h2>What round six added</h2>
      <Changes of={earlier} />
    </main>
  );
}
