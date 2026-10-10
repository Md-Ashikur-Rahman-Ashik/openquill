import { useCallback, useEffect, useRef, useState } from "react";

import {
  clearHistory,
  deleteHistoryEntry,
  fetchHistory,
  saveHistoryEntry,
  sortEntriesNewestFirst,
} from "../services/history";

const GENERIC_LOAD_ERROR = "Could not load your history. Please try again.";

/**
 * Owns the signed-in user's history: loads it when the user changes, and
 * exposes add/remove/clear actions. Every action is failure-tolerant — a
 * history problem never blocks the AI result that triggered it.
 *
 * @param {string | null | undefined} userId Supabase user id, or falsy when
 *   signed out.
 */
export function useHistory(userId) {
  const [entries, setEntries] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) {
      setEntries([]);
      setError("");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError("");
    try {
      const rows = await fetchHistory();
      if (mountedRef.current) setEntries(rows);
    } catch (loadError) {
      if (mountedRef.current) {
        setError(loadError?.message || GENERIC_LOAD_ERROR);
      }
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, [userId]);

  // Load whenever the signed-in user changes, and clear on sign-out.
  useEffect(() => {
    refresh();
  }, [refresh]);

  /**
   * Save a generated result. Resolves to the stored entry, or `null` when
   * saving failed (the error is surfaced through `error`).
   */
  const addEntry = useCallback(
    async (entry) => {
      if (!userId) return null;
      try {
        const saved = await saveHistoryEntry({ ...entry, userId });
        if (mountedRef.current) setEntries((prev) => [saved, ...prev]);
        return saved;
      } catch (saveError) {
        if (mountedRef.current) {
          setError(
            saveError?.message || "Could not save this to your history.",
          );
        }
        return null;
      }
    },
    [userId],
  );

  /** Remove one entry, rolling the list back if the delete request fails. */
  const removeEntry = useCallback(async (id) => {
    let removed = null;
    setEntries((prev) => {
      removed = prev.find((entry) => entry.id === id) ?? null;
      return prev.filter((entry) => entry.id !== id);
    });

    try {
      await deleteHistoryEntry(id);
    } catch (deleteError) {
      if (!mountedRef.current) return;
      setError(deleteError?.message || "Could not delete that entry.");
      if (removed) {
        setEntries((prev) => sortEntriesNewestFirst([removed, ...prev]));
      }
    }
  }, []);

  /** Remove every entry for the user. */
  const clearAll = useCallback(async () => {
    if (!userId) return;
    try {
      await clearHistory(userId);
      if (mountedRef.current) setEntries([]);
    } catch (clearError) {
      if (mountedRef.current) {
        setError(clearError?.message || "Could not clear your history.");
      }
    }
  }, [userId]);

  const clearError = useCallback(() => setError(""), []);

  return {
    entries,
    isLoading,
    error,
    refresh,
    addEntry,
    removeEntry,
    clearAll,
    clearError,
  };
}

export default useHistory;
