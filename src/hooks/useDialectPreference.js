import { useCallback, useEffect, useRef, useState } from "react";

import { DEFAULT_DIALECT } from "../constants";
import { loadDialect, saveDialect } from "../services/dialectPreference";
import { isDialect } from "../utils/dialects";

/**
 * Owns the English dialect preference: starts on the default, restores the
 * saved value on mount, and persists every change so the choice survives app
 * restarts.
 */
export function useDialectPreference() {
  const [dialect, setDialectState] = useState(DEFAULT_DIALECT);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    loadDialect().then((stored) => {
      if (mountedRef.current && isDialect(stored)) setDialectState(stored);
    });
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const setDialect = useCallback((code) => {
    // Ignore unknown codes so a bad value can never reach the prompts.
    if (!isDialect(code)) return;
    setDialectState(code);
    saveDialect(code);
  }, []);

  return { dialect, setDialect };
}

export default useDialectPreference;
