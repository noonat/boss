import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

import { allNotes } from "./notes.js";
import type { Note } from "./notes.js";
import styles from "./Notes.module.css";

const key = "boss-tearout-notes";

// Storage throws when the browser blocks it. The note is then open on each page.
function readClosed(): boolean {
  try {
    return window.localStorage.getItem(key) === "closed";
  } catch {
    return false;
  }
}

function writeClosed(closed: boolean): void {
  try {
    window.localStorage.setItem(key, closed ? "closed" : "open");
  } catch {
    // The choice lasts for this page only.
  }
}

/**
 * A tearout with its note above it. `--note` is the height that the note takes
 * from the screen, so that a laptop's columns end at the bottom edge and the
 * page around them does not scroll. On a phone the page scrolls, the closed bar
 * stays at the top of it, and an open note is the first part of the page.
 * Closing the note on one page closes it on all of them.
 */
export function WithNote({ note, children }: { readonly note: Note; readonly children: ReactNode }): ReactNode {
  const [open, setOpen] = useState(() => typeof window === "undefined" || !readClosed());
  const bar = useRef<HTMLElement>(null);
  const [height, setHeight] = useState(44);
  useLayoutEffect(() => {
    const el = bar.current;
    if (el === null) {
      return;
    }
    const seen = new ResizeObserver(() => {
      setHeight(el.offsetHeight);
    });
    seen.observe(el);
    return () => {
      seen.disconnect();
    };
  }, []);
  // A conversation opens at its end, which would hide an open note on a phone. It waits for this.
  useEffect(() => {
    if (!open) {
      window.dispatchEvent(new Event("boss-note"));
    }
  }, [open]);
  const at = allNotes.indexOf(note);
  const before = allNotes[at - 1];
  const after = allNotes[at + 1];
  return (
    <div className={open ? styles.withOpen : styles.withClosed} data-note={open ? "open" : "closed"} style={{ "--tall": `${height}px` } as CSSProperties}>
      <aside className={styles.note} ref={bar} aria-label="About this mockup">
        <div className={styles.barRow}>
          <button
            aria-expanded={open}
            className={styles.toggle}
            onClick={() => {
              setOpen(!open);
              writeClosed(open);
            }}
            type="button"
          >
            {open ? "Close" : "Note"}
          </button>
          <span className={styles.name}>
            {at + 1}/{allNotes.length} {note.title}
          </span>
          <nav className={styles.links} aria-label="Mockups">
            {before !== undefined && (
              <a aria-label={`Previous: ${before.title}`} href={`#/${before.name}`}>
                Back
              </a>
            )}
            {after !== undefined && (
              <a aria-label={`Next: ${after.title}`} href={`#/${after.name}`}>
                Next
              </a>
            )}
            <a href="#/Start--AllMockups">All</a>
          </nav>
        </div>
        {open && (
          <div className={styles.body}>
            <p className={styles.title}>{note.title}</p>
            <p>{note.about}</p>
            {note.tryIt !== undefined && (
              <p>
                <strong>Try:</strong> {note.tryIt}
              </p>
            )}
            {note.decide !== undefined && (
              <p>
                <strong>To decide:</strong> {note.decide}
              </p>
            )}
          </div>
        )}
      </aside>
      {children}
    </div>
  );
}
