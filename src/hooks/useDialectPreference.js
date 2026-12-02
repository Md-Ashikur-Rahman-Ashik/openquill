import { useCallback, useEffect, useRef, useState } from "react";

import { DEFAULT_DIALECT, PREFERENCE_HYDRATION_TIMEOUT_MS } from "../constants";
import { loadDialect, saveDialect } from "../services/dialectPreference";
import { isDialect } from "../utils/dialects";

/**
 * Owns the English dialect preference: starts on the default, restores the
 * saved value on mount, and persists every change so the choice survives app
 * restarts.
 */
export function useDialectPreference() {
  const [dialect, setDialectState] = useState(DEFAULT_DIALECT);
  const [isHydrated, setIsHydrated] = useState(false);

  const mountedRef = useRef(true);
  // A restore must never overwrite a dialect the writer already chose.
  const interactedRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    let settled = false;

    // Release the gate even if the native read never settles, so a stuck
    // storage call cannot disable the action forever.
    const timeoutId = setTimeout(() => {
      settled = true;
      if (mountedRef.current) setIsHydrated(true);
    }, PREFERENCE_HYDRATION_TIMEOUT_MS);

    loadDialect()
      .then((stored) => {
        if (mountedRef.current && !interactedRef.current && isDialect(stored)) {
          setDialectState(stored);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        clearTimeout(timeoutId);
        if (!settled && mountedRef.current) setIsHydrated(true);
      });

    return () => {
      mountedRef.current = false;
      clearTimeout(timeoutId);
    };
  }, []);

  const setDialect = useCallback((code) => {
    // Ignore unknown codes so a bad value can never reach the prompts.
    if (!isDialect(code)) return;
    interactedRef.current = true;
    setDialectState(code);
    saveDialect(code);
  }, []);

  return { dialect, setDialect, isHydrated };
}

export default useDialectPreference;
