import { MAX_CUSTOM_INSTRUCTION_LENGTH } from "../constants";

/**
 * Clean up a user-typed custom instruction: trim surrounding whitespace and
 * enforce the length cap. Non-strings and blank input collapse to "".
 *
 * @param {unknown} text
 * @returns {string}
 */
export function normalizeCustomInstruction(text) {
  if (typeof text !== "string") return "";
  return text.trim().slice(0, MAX_CUSTOM_INSTRUCTION_LENGTH);
}

/**
 * @param {unknown} text
 * @returns {boolean} True when there is no usable instruction.
 */
export function isCustomInstructionMissing(text) {
  return normalizeCustomInstruction(text) === "";
}
