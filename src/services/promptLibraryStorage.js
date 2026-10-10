import AsyncStorage from "@react-native-async-storage/async-storage";

import { sanitizePromptLibrary } from "../utils/promptLibrary";

/** Where the prompt library is persisted between app launches. */
export const PROMPT_LIBRARY_STORAGE_KEY = "openquill.promptLibrary";

/**
 * Read the saved prompts. Corrupt or unreadable data degrades to an empty
 * library rather than throwing, so a bad value can never stop the app booting.
 *
 * @returns {Promise<string[]>}
 */
export async function loadPromptLibrary() {
  try {
    const raw = await AsyncStorage.getItem(PROMPT_LIBRARY_STORAGE_KEY);
    if (typeof raw !== "string" || raw === "") return [];

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }

    return sanitizePromptLibrary(parsed);
  } catch (error) {
    console.warn("Could not read the prompt library:", error);
    return [];
  }
}

/**
 * Persist the prompt library. An empty library removes the key instead of
 * storing "[]". Failures are swallowed because the library is a convenience,
 * not something worth interrupting the user for.
 *
 * @param {unknown} prompts
 * @returns {Promise<void>}
 */
export async function savePromptLibrary(prompts) {
  try {
    const cleaned = sanitizePromptLibrary(prompts);

    if (cleaned.length === 0) {
      await AsyncStorage.removeItem(PROMPT_LIBRARY_STORAGE_KEY);
      return;
    }

    await AsyncStorage.setItem(
      PROMPT_LIBRARY_STORAGE_KEY,
      JSON.stringify(cleaned),
    );
  } catch (error) {
    console.warn("Could not save the prompt library:", error);
  }
}
