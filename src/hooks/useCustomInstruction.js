import { useCallback, useEffect, useRef, useState } from "react";

import {
  MAX_CUSTOM_INSTRUCTION_LENGTH,
  PREFERENCE_HYDRATION_TIMEOUT_MS,
} from "../constants";
import {
  loadCustomInstruction,
  saveCustomInstruction,
} from "../services/customInstructionPreference";

// Writing on every keystroke would hammer AsyncStorage from the JS thread, so
// the value is persisted shortly after typing pauses and flushed on unmount.
const SAVE_DEBOUNCE_MS = 300;

/**
 * Owns the custom paraphrase/summarize instruction: restores the saved value on
 * mount and persists edits so the instruction survives app restarts.
 */
export function useCustomInstruction() {
  const [instruction, setInstructionState] = useState("");
  const [isHydrated, setIsHydrated] = useState(false);

  const mountedRef = useRef(true);
  const timerRef = useRef(null);
  const latestRef = useRef("");
  // A restore must never overwrite something the writer already typed.
  const interactedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    let settled = false;

    // Release the gate even if the native read never settles, so a stuck
    // storage call cannot disable the action forever.
    const hydrationTimeoutId = setTimeout(() => {
      settled = true;
      if (mountedRef.current) setIsHydrated(true);
    }, PREFERENCE_HYDRATION_TIMEOUT_MS);

    loadCustomInstruction()
      .then((stored) => {
        if (!mountedRef.current || interactedRef.current || !stored) return;
        latestRef.current = stored;
        setInstructionState(stored);
      })
      .catch(() => undefined)
      .finally(() => {
        clearTimeout(hydrationTimeoutId);
        if (!settled && mountedRef.current) setIsHydrated(true);
      });

    return () => {
      mountedRef.current = false;
      clearTimeout(hydrationTimeoutId);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
        // Don't lose a pending edit when the screen goes away.
        saveCustomInstruction(latestRef.current);
      }
    };
  }, []);

  const setInstruction = useCallback((text) => {
    interactedRef.current = true;
    const value =
      typeof text === "string"
        ? text.slice(0, MAX_CUSTOM_INSTRUCTION_LENGTH)
        : "";
    latestRef.current = value;
    setInstructionState(value);

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      saveCustomInstruction(latestRef.current);
    }, SAVE_DEBOUNCE_MS);
  }, []);

  return { instruction, setInstruction, isHydrated };
}

export default useCustomInstruction;
