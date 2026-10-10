import { useCallback, useEffect, useRef, useState } from "react";

import { MAX_CUSTOM_INSTRUCTION_LENGTH } from "../constants";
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

  const mountedRef = useRef(true);
  const timerRef = useRef(null);
  const latestRef = useRef("");

  useEffect(() => {
    mountedRef.current = true;
    loadCustomInstruction().then((stored) => {
      if (!mountedRef.current || !stored) return;
      latestRef.current = stored;
      setInstructionState(stored);
    });
    return () => {
      mountedRef.current = false;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
        // Don't lose a pending edit when the screen goes away.
        saveCustomInstruction(latestRef.current);
      }
    };
  }, []);

  const setInstruction = useCallback((text) => {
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

  return { instruction, setInstruction };
}

export default useCustomInstruction;
