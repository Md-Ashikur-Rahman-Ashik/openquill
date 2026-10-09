import { MAX_INPUT_LENGTH } from "../../constants";
import { getInputValidationError, isValidInput } from "../validation";

describe("getInputValidationError", () => {
  it("rejects empty and whitespace-only input", () => {
    expect(getInputValidationError("")).toMatch(/type something/i);
    expect(getInputValidationError("   ")).toMatch(/type something/i);
    expect(getInputValidationError(undefined)).toMatch(/type something/i);
  });

  it("accepts normal input", () => {
    expect(getInputValidationError("Hello there.")).toBe("");
    expect(isValidInput("Hello there.")).toBe(true);
  });

  it("rejects input beyond the maximum length", () => {
    const tooLong = "a".repeat(MAX_INPUT_LENGTH + 1);
    expect(getInputValidationError(tooLong)).toMatch(/too long/i);
    expect(isValidInput(tooLong)).toBe(false);
  });

  it("accepts input exactly at the maximum length", () => {
    const atLimit = "a".repeat(MAX_INPUT_LENGTH);
    expect(getInputValidationError(atLimit)).toBe("");
  });
});
