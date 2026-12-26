import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { palette } from "./palette.js";

const css = readFileSync(new URL("tally.css", import.meta.url), "utf8");
const [light = "", dark = ""] = css.split("@media (prefers-color-scheme: dark)");

/** The tokens of the rule that starts with a selector. */
const tokens = (part: string, selector: string): Readonly<Record<string, string>> => {
  const rule = part.slice(part.indexOf(`${selector} {`)).split("}")[0] ?? "";
  return Object.fromEntries([...rule.matchAll(/--([a-z-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1] ?? "", m[2] ?? ""]));
};

type Three = readonly [number, number, number];

const linear = (hex: string): Three => {
  const part = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [part(1), part(3), part(5)];
};

const times = (rows: readonly [Three, Three, Three], v: Three): Three => {
  const row = (r: Three) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2];
  return [row(rows[0]), row(rows[1]), row(rows[2])];
};

/** What a reader sees of a color. The three kinds of color blindness are the full ones of Machado, Oliveira and Fernandes (2009). */
const eyes = {
  "every color": [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  "no red": [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  "no green": [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  "no blue": [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
} as const satisfies Readonly<Record<string, readonly [Three, Three, Three]>>;

const oklab = (v: Three): Three => {
  const [l, m, s] = times([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]], v);
  return times([[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]], [Math.cbrt(l), Math.cbrt(m), Math.cbrt(s)]);
};

/** How far two colors are apart in OKLab, times 100. About 2 can just be seen when they touch. */
const apart = (a = "", b = "", eye: keyof typeof eyes = "every color") => {
  const seen = (hex: string) => {
    const [r, g, bl] = times(eyes[eye], linear(hex));
    const fit = (c: number) => Math.min(1, Math.max(0, c));
    return oklab([fit(r), fit(g), fit(bl)]);
  };
  const [x, y] = [seen(a), seen(b)];
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};

const luminance = (hex: string) => {
  const [r, g, b] = linear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a = "", b = "") => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

describe.each([
  ["light", light],
  ["dark", dark],
])("in the %s theme", (name, part) => {
  const base = tokens(part, '[data-direction="tally"]');

  it.each(["hold", "color-focus"])("%s can be seen on the list, the plan, and the conversation", (color) => {
    expect(contrast(base[color], base["paper"])).toBeGreaterThanOrEqual(3);
    expect(contrast(base[color], base["concrete"])).toBeGreaterThanOrEqual(3);
    expect(contrast(base[color], base["band"])).toBeGreaterThanOrEqual(3);
  });

  // The kinds of action are left out for color-blind readers: they are seen only
  // while a graph is pointed at, and the place and shape of the block tell then.
  it("keeps the attention color apart from thinking, the focus ring, and the kinds of action", () => {
    for (const other of ["low", "read", "search", "edit", "run", "color-focus"]) {
      expect(apart(base["hold"], base[other]), other).toBeGreaterThanOrEqual(10);
    }
  });

  it("keeps the attention color apart from the focus ring for color-blind readers", () => {
    for (const eye of ["no red", "no green", "no blue"] as const) {
      expect(apart(base["hold"], base["color-focus"], eye), eye).toBeGreaterThanOrEqual(10);
    }
  });

  it("keeps the attention color apart from thinking for color-blind readers", () => {
    for (const eye of ["no red", "no green"] as const) {
      expect(apart(base["hold"], base["low"], eye), eye).toBeGreaterThanOrEqual(12);
    }
    expect(apart(base["hold"], base["low"], "no blue")).toBeGreaterThanOrEqual(5.5);
  });

  // A little under 3:1 for the lightest one: a darker gold is the orange of a
  // command to a reader who cannot see green.
  it.each(["read", "search", "edit", "run"])("a block of the kind %s can be seen on the plan", (kind) => {
    expect(contrast(base[kind], base["concrete"])).toBeGreaterThanOrEqual(2.75);
  });

  it("keeps the kinds of action apart for color-blind readers", () => {
    const kinds = ["read", "search", "edit", "run", "ink"];
    for (const eye of ["no red", "no green", "no blue"] as const) {
      for (const [i, one] of kinds.entries()) {
        for (const other of kinds.slice(i + 1)) {
          expect(apart(base[one], base[other], eye), `${eye}: ${one} and ${other}`).toBeGreaterThanOrEqual(9);
        }
      }
    }
  });

  it("shows the kinds of action, a failed one, and thinking in different colors", () => {
    const names = ["read", "search", "edit", "run", "ink", "low"];
    for (const [i, one] of names.entries()) {
      for (const other of names.slice(i + 1)) {
        expect(apart(base[one], base[other]), `${one} and ${other}`).toBeGreaterThanOrEqual(10);
      }
    }
  });

  it.each(["added", "removed"])("the count of %s lines can be read on the plan", (kind) => {
    expect(contrast(base[kind], base["concrete"])).toBeGreaterThanOrEqual(4.5);
  });

  it("has the values that the reference of the colors shows", () => {
    for (const color of palette) {
      expect(base[color.token], color.token).toBe(name === "light" ? color.light : color.dark);
    }
  });
});

describe("in the light theme only", () => {
  const base = tokens(light, '[data-direction="tally"]');

  it.each(["concrete", "concrete-press", "paper", "paper-press"])("the quiet text can be read with ease on %s", (ground) => {
    expect(contrast(base["slate"], base[ground])).toBeGreaterThanOrEqual(7);
  });

  // A block is 2 px wide, and a darker color looks black there.
  it.each(["read", "search", "edit", "run"])("a thin block of the kind %s has a color and does not look black", (kind) => {
    expect(contrast(base[kind], base["concrete"])).toBeLessThanOrEqual(4.6);
  });
});
