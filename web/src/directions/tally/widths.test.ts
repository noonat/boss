import { describe, expect, it } from "vitest";

import { fit, least, limits, parse, usualWidths } from "./columns.js";

describe("the widths of the columns", () => {
  it("always leaves the conversation its least width", () => {
    for (let window = 1024; window <= 2560; window += 32) {
      for (const chosen of [{}, { rail: 400, plan: 720, home: 960 }, { rail: 192, plan: 336, home: 480 }, { rail: 5000, plan: 5000, home: 5000 }]) {
        const { width, max } = fit(chosen, window);
        expect(window - width.rail - width.plan).toBeGreaterThanOrEqual(least);
        expect(window - width.home).toBeGreaterThanOrEqual(least);
        expect(window - width.rail - max.plan).toBeGreaterThanOrEqual(least);
        expect(window - max.rail - width.plan).toBeGreaterThanOrEqual(least);
        for (const c of ["rail", "plan", "home"] as const) {
          expect(width[c]).toBeGreaterThanOrEqual(limits[c].min);
          expect(max[c]).toBeLessThanOrEqual(limits[c].max);
        }
      }
    }
  });

  it("shows the usual widths where they fit, which is in each window that has columns", () => {
    for (const window of [1024, 1279, 1280, 1440, 1920]) {
      expect(fit({}, window).width).toEqual(usualWidths(window));
    }
  });

  it("makes the plan narrower before the list", () => {
    const { width } = fit({ rail: 240, plan: 700 }, 1100);
    expect(width.rail).toBe(240);
    expect(width.plan).toBe(1100 - least - 240);
  });

  it("leaves out what is not a width", () => {
    expect(parse('{"rail":300,"plan":"wide","home":null,"other":4}')).toEqual({ rail: 300 });
    for (const bad of [null, "", "{", "null", "[]", "7"]) {
      expect(parse(bad)).toEqual({});
    }
  });
});
