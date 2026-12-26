import { useState } from "react";

import { useBoss } from "./go.js";

export interface FormOf<T extends object> {
  readonly value: T;
  readonly set: (patch: Partial<T>) => void;
  /** How many fields differ from what is saved. */
  readonly changes: number;
  /** What the user changed, to save only that. */
  readonly patch: Partial<T>;
  readonly undo: () => void;
  /** Save was pressed, so what is wrong can be shown. */
  readonly tried: boolean;
  /** Pressed Save. It runs `save` if nothing is wrong. */
  readonly submit: (wrong: boolean, save: () => void) => void;
  /** What is on the screen was saved a moment ago. */
  readonly saved: boolean;
}

/**
 * The fields of a form over what is saved. What was typed stays when another
 * screen is opened, and the list of settings then says that it is not saved.
 * Nothing is checked before Save, because a half-typed number is not an error.
 */
export function useForm<T extends object>(key: string, stored: T, pressed = false): FormOf<T> {
  const { edits, edit } = useBoss();
  const [tried, setTried] = useState(pressed);
  const [saved, setSaved] = useState(false);
  const patch = (edits[key] ?? {}) as Partial<T>;
  return {
    value: { ...stored, ...patch },
    patch,
    changes: Object.keys(patch).length,
    set: (next) => {
      const all: Partial<T> = { ...patch, ...next };
      const real = Object.fromEntries(Object.entries(all).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(stored[k as keyof T])));
      edit(key, Object.keys(real).length === 0 ? undefined : real);
      setSaved(false);
    },
    undo: () => {
      edit(key, undefined);
      setTried(false);
    },
    tried,
    submit: (wrong, save) => {
      setTried(true);
      if (!wrong) {
        save();
        edit(key, undefined);
        setTried(false);
        setSaved(true);
      }
    },
    saved,
  };
}
