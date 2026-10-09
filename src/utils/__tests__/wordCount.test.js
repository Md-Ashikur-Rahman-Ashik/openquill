import { countWords } from "../wordCount";

describe("countWords", () => {
  it("returns 0 for empty and whitespace-only input", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   \n\t ")).toBe(0);
  });

  it("returns 0 for non-string input", () => {
    expect(countWords(undefined)).toBe(0);
    expect(countWords(null)).toBe(0);
    expect(countWords(42)).toBe(0);
  });

  it("counts words separated by any whitespace", () => {
    expect(countWords("hello world")).toBe(2);
    expect(countWords("  hello   world  ")).toBe(2);
    expect(countWords("one\ntwo\tthree")).toBe(3);
  });

  it("counts a single word", () => {
    expect(countWords("hello")).toBe(1);
  });
});
