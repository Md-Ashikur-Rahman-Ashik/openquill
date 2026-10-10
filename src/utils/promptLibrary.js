import { MAX_SAVED_PROMPTS } from "../constants";
import { normalizeCustomInstruction } from "./customInstruction";

/**
 * Prompt-library helpers. Pure and dependency-free so they can be unit tested
 * directly.
 */

/**
 * Normalise a stored list of prompts: drop blanks and duplicates, enforce the
 * per-prompt length cap (via `normalizeCustomInstruction`) and the list cap.
 *
 * @param {unknown} prompts
 * @returns {string[]}
 */
export function sanitizePromptLibrary(prompts) {
  if (!Array.isArray(prompts)) return [];

  const seen = new Set();
  const cleaned = [];

  for (const item of prompts) {
    const text = normalizeCustomInstruction(item);
    if (text === "" || seen.has(text)) continue;
    seen.add(text);
    cleaned.push(text);
    if (cleaned.length >= MAX_SAVED_PROMPTS) break;
  }

  return cleaned;
}

/**
 * Prepend a prompt (most-recent-first), ignoring blanks and duplicates.
 *
 * @param {unknown} prompts
 * @param {unknown} text
 * @returns {string[]}
 */
export function addPrompt(prompts, text) {
  const value = normalizeCustomInstruction(text);
  if (value === "") return sanitizePromptLibrary(prompts);
  return sanitizePromptLibrary([value, ...sanitizePromptLibrary(prompts)]);
}

/**
 * @param {unknown} prompts
 * @param {unknown} text
 * @returns {string[]} The library without `text` (matched after normalising).
 */
export function removePrompt(prompts, text) {
  const target = normalizeCustomInstruction(text);
  const list = sanitizePromptLibrary(prompts);
  if (target === "") return list;
  return list.filter((prompt) => prompt !== target);
}

/**
 * @param {unknown} prompts
 * @param {unknown} text
 * @returns {boolean} True when `text` is already saved.
 */
export function hasPrompt(prompts, text) {
  const target = normalizeCustomInstruction(text);
  return target !== "" && sanitizePromptLibrary(prompts).includes(target);
}
