import { describe, expect, it } from "vitest";
import { isNew } from "./upcoming";

describe("isNew", () => {
  const now = new Date("2026-12-25T12:00:00Z");

  it("covers the last year and a half", () => {
    expect(isNew({ openedOn: "2025-11-10" }, now)).toBe(true);
    expect(isNew({ openedOn: "2025-06-24" }, now)).toBe(false);
  });

  it("needs an opening date", () => {
    expect(isNew({}, now)).toBe(false);
  });
});
