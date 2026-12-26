import { checkTearouts } from "@noonat/backpack/check";
import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { build } from "vite";

import { allNotes } from "./notes/notes.js";
import { stories } from "./stories.js";

it("every tearout is a component that renders", () => {
  expect(Object.keys(stories).length).toBeGreaterThan(0);
  expect(checkTearouts(stories)).toEqual([]);
});

it("every tearout has one note, and every note has a tearout", () => {
  const names = Object.entries(stories).flatMap(([path, exports]) =>
    Object.keys(exports).map((name) => `${path.slice(path.lastIndexOf("/") + 1).replace(".tearout.tsx", "")}--${name}`),
  );
  const screens = names.filter((name) => name !== "Start--AllMockups");
  expect(allNotes.map((note) => note.name).sort()).toEqual(screens.sort());
});

// A minifier drops the statement that declares the layer order, so the order in
// which the layers first appear is what the browser uses.
it("the built CSS ranks the layers reset, base, components", { timeout: 60_000 }, async () => {
  const root = new URL("..", import.meta.url).pathname;
  await build({ root, configFile: `${root}vite.tearout.config.ts`, logLevel: "silent" });
  const assets = `${root}dist-tearout/assets`;
  const css = readdirSync(assets)
    .filter((name) => name.endsWith(".css"))
    .map((name) => readFileSync(`${assets}/${name}`, "utf8"))
    .join("");
  const names = [...css.matchAll(/@layer ([a-z]+)\s*[{;,]/g)].map((m) => m[1]);
  expect([...new Set(names)]).toEqual(["reset", "base", "components"]);
});
