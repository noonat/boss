import type { Stories, Story } from "@noonat/backpack/viewer";

import { allNotes } from "./notes/notes.js";
import { WithNote } from "./notes/WithNote.js";

// The glob is here and not in tearout.tsx. Vite hoists an eager glob above the
// entry's other imports, which would put the CSS Modules before tokens.css and
// rank the `components` layer below `reset`.
const modules = import.meta.glob<Stories>("./**/*.tearout.tsx", { eager: true });

function withNote(name: string, Screen: Story): Story {
  const note = allNotes.find((candidate) => candidate.name === name);
  if (note === undefined) {
    return Screen;
  }
  return () => (
    <WithNote note={note}>
      <Screen />
    </WithNote>
  );
}

/** Every tearout, with its note above it where it has one. */
export const stories: Readonly<Record<string, Stories>> = Object.fromEntries(
  Object.entries(modules).map(([path, exports]) => {
    const file = path.slice(path.lastIndexOf("/") + 1).replace(".tearout.tsx", "");
    return [path, Object.fromEntries(Object.entries(exports).map(([name, story]) => [name, withNote(`${file}--${name}`, story)]))];
  }),
);
