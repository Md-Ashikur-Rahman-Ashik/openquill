import { DEFAULT_DIALECT, DIALECTS } from "../constants";

/**
 * Find a dialect option by its code.
 * @param {string} code
 * @returns {{ code: string, label: string, name: string } | undefined}
 */
export function findDialect(code) {
  return DIALECTS.find((dialect) => dialect.code === code);
}

/**
 * @param {unknown} code
 * @returns {boolean} True when the value is a configured dialect code.
 */
export function isDialect(code) {
  return Boolean(findDialect(code));
}

/**
 * Human-readable name for a dialect code, falling back to the raw code when it
 * is unknown.
 * @param {string} code
 * @returns {string}
 */
export function getDialectName(code) {
  return findDialect(code)?.name ?? code;
}

/**
 * Short label (US/UK/CA/AU) for a dialect code, falling back to the code.
 * @param {string} code
 * @returns {string}
 */
export function getDialectLabel(code) {
  return findDialect(code)?.label ?? code;
}

/**
 * Coerce any value to a supported dialect, defaulting when it is missing or
 * unknown. Used when reading persisted preferences.
 * @param {unknown} code
 * @returns {string}
 */
export function resolveDialect(code) {
  return isDialect(code) ? code : DEFAULT_DIALECT;
}
