import AsyncStorage from "@react-native-async-storage/async-storage";

import { MAX_CUSTOM_INSTRUCTION_LENGTH } from "../constants";

/** Where the last custom instruction is persisted between app launches. */
export const CUSTOM_INSTRUCTION_STORAGE_KEY = "openquill.customInstruction";

/**
 * Read the saved custom instruction. Returns "" when nothing usable is stored.
 * Never throws: a storage failure must not stop the app from starting.
 *
 * @returns {Promise<string>}
 */
export async function loadCustomInstruction() {
  try {
    const stored = await AsyncStorage.getItem(CUSTOM_INSTRUCTION_STORAGE_KEY);
    if (typeof stored !== "string") return "";
    return stored.slice(0, MAX_CUSTOM_INSTRUCTION_LENGTH);
  } catch (error) {
    console.warn("Could not read the saved custom instruction:", error);
    return "";
  }
}

/**
 * Persist the custom instruction. A blank instruction clears the stored value
 * instead of saving whitespace. Failures are swallowed because the preference
 * is a convenience, not something worth interrupting the user for.
 *
 * @param {unknown} text
 * @returns {Promise<void>}
 */
export async function saveCustomInstruction(text) {
  try {
    const value =
      typeof text === "string"
        ? text.slice(0, MAX_CUSTOM_INSTRUCTION_LENGTH)
        : "";

    if (value.trim() === "") {
      await AsyncStorage.removeItem(CUSTOM_INSTRUCTION_STORAGE_KEY);
      return;
    }

    await AsyncStorage.setItem(CUSTOM_INSTRUCTION_STORAGE_KEY, value);
  } catch (error) {
    console.warn("Could not save the custom instruction:", error);
  }
}
