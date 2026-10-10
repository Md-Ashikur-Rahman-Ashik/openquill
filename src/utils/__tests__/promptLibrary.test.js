import { MAX_SAVED_PROMPTS } from "../../constants";
import {
  addPrompt,
  hasPrompt,
  removePrompt,
  sanitizePromptLibrary,
} from "../promptLibrary";

describe("promptLibrary helpers", () => {
  it("normalises entries and drops blanks, keeping order", () => {
    expect(sanitizePromptLibrary(["  A  ", "", "B", "   ", "C"])).toEqual([
      "A",
      "B",
      "C",
    ]);
  });

  it("de-duplicates after normalising", () => {
    expect(sanitizePromptLibrary(["A", "A", " A "])).toEqual(["A"]);
  });

  it("ignores non-strings", () => {
    expect(sanitizePromptLibrary([null, 42, {}, "kept"])).toEqual(["kept"]);
  });

  it("handles non-array input", () => {
    expect(sanitizePromptLibrary(null)).toEqual([]);
    expect(sanitizePromptLibrary(undefined)).toEqual([]);
    expect(sanitizePromptLibrary("A")).toEqual([]);
  });

  it("caps the list", () => {
    const many = Array.from(
      { length: MAX_SAVED_PROMPTS + 5 },
      (_, index) => `p${index}`,
    );
    const sanitized = sanitizePromptLibrary(many);
    expect(sanitized).toHaveLength(MAX_SAVED_PROMPTS);
    expect(sanitized[0]).toBe("p0");
  });

  it("prepends new prompts most-recent-first", () => {
    expect(addPrompt(["Old"], "New")).toEqual(["New", "Old"]);
    expect(addPrompt([], "New")).toEqual(["New"]);
  });

  it("ignores blank and duplicate adds", () => {
    expect(addPrompt(["Old"], "   ")).toEqual(["Old"]);
    expect(addPrompt(["Old"], "Old")).toEqual(["Old"]);
    expect(addPrompt([], 42)).toEqual([]);
  });

  it("removes a prompt by text and tolerates unknown text", () => {
    expect(removePrompt(["A", "B"], "A")).toEqual(["B"]);
    expect(removePrompt(["A"], "zzz")).toEqual(["A"]);
    expect(removePrompt(["A"], "   ")).toEqual(["A"]);
  });

  it("detects already-saved prompts", () => {
    expect(hasPrompt(["A"], "A")).toBe(true);
    expect(hasPrompt(["A"], "  A  ")).toBe(true);
    expect(hasPrompt(["A"], "B")).toBe(false);
    expect(hasPrompt(["A"], "  ")).toBe(false);
    expect(hasPrompt([], "A")).toBe(false);
  });
});
