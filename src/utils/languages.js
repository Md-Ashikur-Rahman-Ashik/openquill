import { LANGUAGES } from "../constants";

/**
 * Find a language option by its code.
 * @param {string} code
 * @returns {{ code: string, name: string, native: string } | undefined}
 */
export function findLanguage(code) {
  return LANGUAGES.find((language) => language.code === code);
}

/**
 * Human-readable (native) label for a language code, falling back to the raw
 * code when it is unknown.
 * @param {string} code
 * @returns {string}
 */
export function getLanguageName(code) {
  return findLanguage(code)?.native ?? code;
}

/**
 * English name for a language code (used in prompts).
 * @param {string} code
 * @returns {string | undefined}
 */
export function getLanguageEnglishName(code) {
  return findLanguage(code)?.name;
}
