import { MAX_INPUT_LENGTH } from "../constants";

/**
 * Validate user input before a request is sent.
 * @param {string} text
 * @returns {string} An empty string when valid, otherwise a user-facing message.
 */
export function getInputValidationError(text) {
  if (typeof text !== "string" || text.trim() === "") {
    return "Please type something first.";
  }
  if (text.length > MAX_INPUT_LENGTH) {
    return `That is too long. Please keep it under ${MAX_INPUT_LENGTH.toLocaleString()} characters.`;
  }
  return "";
}

/**
 * @param {string} text
 * @returns {boolean}
 */
export function isValidInput(text) {
  return getInputValidationError(text) === "";
}
