import { finished, paused, queued, waiting } from "../../story/index.js";

/** Tasks that can still run are worth more rows than finished ones. */
export const busyFirst = 5;

/** The tasks that no agent works on, on a busy afternoon. */
export const busyLists = [
  { title: "Not running", rows: [...waiting, ...queued, ...paused], first: busyFirst },
  { title: "Finished", rows: finished },
] as const;
