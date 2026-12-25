import { describe, expect, it } from "vitest";
import { cuisineLabel } from "../lib/cuisines";
import { createI18n } from "./index";
import en from "./locales/en.json";
import sv from "./locales/sv.json";
import { preferredLanguage } from "./preferred";

/** Every text as "path: placeholders" */
function texts(node: unknown, path = ""): string[] {
  if (typeof node === "string") {
    return [`${path}: ${(node.match(/{{\w+}}/g) ?? []).sort().join()}`];
  }
  return Object.entries(node as object).flatMap(([key, value]) => texts(value, `${path}.${key}`));
}

describe("translations", () => {
  it("has every text in both languages, with the same placeholders", () => {
    // The data has Swedish cuisine names, so only English translates them
    const { cuisines, ...english } = en;
    expect(Object.keys(cuisines).length).toBeGreaterThan(0);
    expect(texts(english).sort()).toEqual(texts(sv).sort());
  });

  it("translates cuisines to English and keeps unknown ones", () => {
    const { t } = createI18n("en");
    expect(cuisineLabel("Italienskt, Pizza, Nytt kök", t)).toBe("Italian, Pizza, Nytt kök");
    expect(cuisineLabel(undefined, t)).toBe("");
  });

  it("shows cuisines as they are in Swedish", () => {
    expect(cuisineLabel("Italienskt, Pizza", createI18n("sv").t)).toBe("Italienskt, Pizza");
  });
});

describe("preferredLanguage", () => {
  it.each([
    ["sv-SE,sv;q=0.9,en;q=0.8", "sv"],
    ["en-GB,en;q=0.9,sv;q=0.8", "en"],
    ["en;q=0.5, sv;q=0.8", "sv"],
    ["de-DE,de;q=0.9", "en"],
    ["de,sv;q=0.8,en;q=0.5", "sv"],
    ["sv;q=0,de", "en"],
    ["*", "en"],
    ["", "sv"],
    [undefined, "sv"],
  ])("%s gives %s", (header, language) => {
    expect(preferredLanguage(header)).toBe(language);
  });
});
