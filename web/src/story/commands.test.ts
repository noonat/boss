import { describe, expect, it } from "vitest";

import { refusal } from "./commands.js";

describe("a message that may be a command", () => {
  it.each(["/clear", " /clear", "\n/reset", "/model opus", "/effort high", "/login"])("refuses %j", (message) => {
    expect(refusal(message)).toBeDefined();
  });

  it.each(["/etc/hosts has the wrong address, why?", "/compact", "/context", "/release-notes", "please /clear the list", "/clearance of the dock", ""])("sends %j", (message) => {
    expect(refusal(message)).toBeUndefined();
  });

  it("names the control for the model", () => {
    expect(refusal("/model opus")).toContain("model control");
  });
});
