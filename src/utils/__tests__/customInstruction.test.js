import { MAX_CUSTOM_INSTRUCTION_LENGTH } from "../../constants";
import {
  isCustomInstructionMissing,
  normalizeCustomInstruction,
} from "../customInstruction";

describe("custom instruction helpers", () => {
  it("trims surrounding whitespace", () => {
    expect(
      normalizeCustomInstruction("  Rewrite this for a 10-year-old  "),
    ).toBe("Rewrite this for a 10-year-old");
  });

  it("enforces the length cap", () => {
    const tooLong = "a".repeat(MAX_CUSTOM_INSTRUCTION_LENGTH + 50);
    expect(normalizeCustomInstruction(tooLong)).toHaveLength(
      MAX_CUSTOM_INSTRUCTION_LENGTH,
    );
  });

  it("treats non-strings and blank input as unusable", () => {
    expect(normalizeCustomInstruction(undefined)).toBe("");
    expect(normalizeCustomInstruction(null)).toBe("");
    expect(normalizeCustomInstruction(42)).toBe("");
    expect(normalizeCustomInstruction("   \n ")).toBe("");
  });

  it("reports when an instruction is missing", () => {
    expect(isCustomInstructionMissing("")).toBe(true);
    expect(isCustomInstructionMissing("   ")).toBe(true);
    expect(isCustomInstructionMissing(undefined)).toBe(true);
    expect(isCustomInstructionMissing("Make it a headline")).toBe(false);
  });
});
