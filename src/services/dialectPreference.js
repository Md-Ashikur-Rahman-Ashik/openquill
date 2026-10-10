import AsyncStorage from "@react-native-async-storage/async-storage";

import { isDialect } from "../utils/dialects";

/** Where the chosen dialect is persisted between app launches. */
export const DIALECT_STORAGE_KEY = "openquill.dialect";

/**
 * Read the saved dialect. Returns `null` when nothing valid is stored, so the
 * caller keeps its default. Never throws: a storage failure must not stop the
 * app from starting.
 *
 * @returns {Promise<string | null>}
 */
export async function loadDialect() {
  try {
    const stored = await AsyncStorage.getItem(DIALECT_STORAGE_KEY);
    return isDialect(stored) ? stored : null;
  } catch (error) {
    console.warn("Could not read the saved English dialect:", error);
    return null;
  }
}

/**
 * Persist the chosen dialect. Failures are swallowed because the preference is
 * a convenience, not something worth interrupting the user for.
 *
 * @param {string} code
 * @returns {Promise<void>}
 */
export async function saveDialect(code) {
  if (!isDialect(code)) return;
  try {
    await AsyncStorage.setItem(DIALECT_STORAGE_KEY, code);
  } catch (error) {
    console.warn("Could not save the English dialect:", error);
  }
}
