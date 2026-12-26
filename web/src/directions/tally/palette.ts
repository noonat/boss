/** One color of the design with the value that each theme has for it. `colors.test.ts` compares the values with `tally.css`. */
export interface Swatch {
  readonly token: string;
  readonly name: string;
  readonly use: string;
  readonly light: string;
  readonly dark: string;
}

export const palette: readonly Swatch[] = [
  { token: "hold", name: "Attention", use: "Marks a task that is waiting for the user now.", light: "#694bb4", dark: "#ab8ffb" },
  { token: "color-focus", name: "Focus ring", use: "Surrounds the element that has the keyboard focus.", light: "#0084a8", dark: "#9cc4ff" },
  { token: "low", name: "Thinking", use: "Fills the lower part of a graph while the model is thinking.", light: "#838b90", dark: "#8d979c" },
  { token: "read", name: "Read", use: "Marks an action that reads a file, while the graph is pointed at.", light: "#2b8fe6", dark: "#6bc3f4" },
  { token: "search", name: "Search", use: "Marks an action that searches the code, while the graph is pointed at.", light: "#008272", dark: "#2096a6" },
  { token: "edit", name: "Edit", use: "Marks an action that changes a file, while the graph is pointed at.", light: "#bb8c00", dark: "#ab9840" },
  { token: "run", name: "Run", use: "Marks a command, while the graph is pointed at.", light: "#c8410b", dark: "#f7bd8f" },
  { token: "added", name: "Added lines", use: "Colors the number of lines that a change adds.", light: "#1a7534", dark: "#8fd39b" },
  { token: "removed", name: "Removed lines", use: "Colors the number of lines that a change removes.", light: "#b3261e", dark: "#ffb1a3" },
];
