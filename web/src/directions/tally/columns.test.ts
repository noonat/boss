import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// A scroll area inside a column takes the wheel away from it. The columns are
// the only elements that may scroll up and down. Whether they do so at every
// point of a screen needs a browser, and is checked outside of this package.
it("only the columns scroll up and down", () => {
  const here = new URL(".", import.meta.url).pathname;
  const found = readdirSync(here)
    .filter((name) => name.endsWith(".css"))
    .flatMap((name) => [...readFileSync(`${here}${name}`, "utf8").matchAll(/^\s*(overflow(?:-[xy]|-block|-inline)?|max-height|max-block-size):\s*([^;]+);/gm)].map((m) => `${name} ${m[1]}: ${m[2]}`))
    .filter((line) => !/overflow: (hidden|auto hidden)$/.test(line));
  expect(found).toEqual(["Frame.module.css overflow: hidden auto"]);
});
