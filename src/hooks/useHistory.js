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
 * Async work is guarded by monotonic counters and a write queue:
 * - `refreshIdRef` makes the newest load the only one allowed to apply.
 * - `epochRef` is bumped whenever a mutation starts or finishes, so a load
 *   that was already in flight cannot overwrite newer optimistic state.
 * - `clearTokenRef` invalidates delete rollbacks once a clear has succeeded.
 * - `pendingWritesRef` stops a load that resolves during a write from
 *   reintroducing optimistically removed rows.
 * - `writeQueueRef` runs mutations in call order, so a clear and a save cannot
 *   reorder on the server relative to what the user did.
 *
 * A captured user id is checked before every state update so a response from a
 * previous session can never be applied to the next one.
 *
 * @param {string | null | undefined} userId Supabase user id, or falsy when
 *   signed out.
 */
export function useHistory(userId) {
  const [entries, setEntries] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const mountedRef = useRef(true);
  const userIdRef = useRef(userId);
  const entriesRef = useRef([]);
  const epochRef = useRef(0);
  const refreshIdRef = useRef(0);
  const clearTokenRef = useRef(0);
  const pendingWritesRef = useRef(0);
  const writeQueueRef = useRef(Promise.resolve());

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Keep the id available to async callbacks without restarting their work.
  // Declared before the loading effect so it is up to date when that runs.
  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  /** Keep the rendered list and the latest-value mirror in sync. */
  const applyEntries = useCallback((next) => {
    entriesRef.current = next;
    if (mountedRef.current) setEntries(next);
  }, []);

  /** Run history writes one at a time, in the order they were requested. */
  const enqueueWrite = useCallback((work) => {
    const queued = writeQueueRef.current.then(work, work);
    // Keep the chain usable after a failed write.
    writeQueueRef.current = queued.then(
      () => undefined,
      () => undefined,
    );
    return queued;
  }, []);

  const refresh = useCallback(async () => {
    const requestUserId = userId;
    const requestId = ++refreshIdRef.current;

    if (!requestUserId) {
      applyEntries([]);
      setError("");
      setIsLoading(false);
      return;
    }

    const requestEpoch = epochRef.current;
    const isCurrent = () =>
      mountedRef.current &&
      userIdRef.current === requestUserId &&
      refreshIdRef.current === requestId &&
      epochRef.current === requestEpoch &&
      pendingWritesRef.current === 0;

    setIsLoading(true);
    setError("");

    try {
      const rows = await fetchHistory();
      if (!isCurrent()) return;
      applyEntries(rows);
    } catch (loadError) {
      if (!isCurrent()) return;
      setError(loadError?.message || GENERIC_LOAD_ERROR);
    } finally {
      // A newer refresh owns the loading flag if one replaced this request.
      if (requestId === refreshIdRef.current && mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [applyEntries, userId]);

  // Load whenever the signed-in user changes. Clearing first prevents the
  // previous account's rows from being shown while the new load is pending.
  useEffect(() => {
    epochRef.current += 1;
    applyEntries([]);
    refresh();
  }, [applyEntries, refresh]);

  /**
   * Save a generated result. Resolves to the stored entry, or `null` when
   * saving failed (the error is surfaced through `error`).
   */
  const addEntry = useCallback(
    async (entry) => {
      if (!userId) return null;

      const requestUserId = userId;
      // Invalidate any load started before this write.
      epochRef.current += 1;
      pendingWritesRef.current += 1;

      try {
        return await enqueueWrite(async () => {
          const saved = await saveHistoryEntry({ ...entry, userId });
          if (
            saved &&
            mountedRef.current &&
            userIdRef.current === requestUserId
          ) {
            const current = entriesRef.current;
            if (!current.some((existing) => existing.id === saved.id)) {
              applyEntries([saved, ...current]);
            }
          }
          return saved;
        });
      } catch (saveError) {
        if (mountedRef.current && userIdRef.current === requestUserId) {
          setError(
            saveError?.message || "Could not save this to your history.",
          );
        }
        return null;
      } finally {
        // Also invalidate loads that started while this write was pending.
        epochRef.current += 1;
        pendingWritesRef.current -= 1;
      }
    },
    [applyEntries, enqueueWrite, userId],
  );

  /** Remove one entry, rolling the list back if the delete request fails. */
  const removeEntry = useCallback(
    async (id) => {
      const requestUserId = userId;
      const clearToken = clearTokenRef.current;
      // Invalidate any load started before this write.
      epochRef.current += 1;
      pendingWritesRef.current += 1;

      const removed =
        entriesRef.current.find((entry) => entry.id === id) ?? null;
      if (removed) {
        applyEntries(entriesRef.current.filter((entry) => entry.id !== id));
      }

      try {
        await enqueueWrite(() => deleteHistoryEntry(id));
      } catch (deleteError) {
        if (!mountedRef.current || userIdRef.current !== requestUserId) return;
        // A successful clear supersedes a rollback, even if it finished while
        // this delete was still in flight.
        if (clearToken !== clearTokenRef.current) return;

        setError(deleteError?.message || "Could not delete that entry.");
        if (
          removed &&
          !entriesRef.current.some((entry) => entry.id === removed.id)
        ) {
          applyEntries(
            sortEntriesNewestFirst([removed, ...entriesRef.current]),
          );
        }
      } finally {
        // Also invalidate loads that started while this write was pending.
        epochRef.current += 1;
        pendingWritesRef.current -= 1;
      }
    },
    [applyEntries, enqueueWrite, userId],
  );

  /** Remove every entry for the user. */
  const clearAll = useCallback(async () => {
    if (!userId) return;

    const requestUserId = userId;
    // Invalidate any load started before this write.
    epochRef.current += 1;
    pendingWritesRef.current += 1;

    try {
      await enqueueWrite(() => clearHistory(userId));
      if (mountedRef.current && userIdRef.current === requestUserId) {
        // Only successful clears invalidate pending delete rollbacks; a
        // failed clear must still allow a failed delete to restore its row.
        clearTokenRef.current += 1;
        applyEntries([]);
      }
    } catch (clearError) {
      if (mountedRef.current && userIdRef.current === requestUserId) {
        setError(clearError?.message || "Could not clear your history.");
      }
    } finally {
      // Also invalidate loads that started while this write was pending.
      epochRef.current += 1;
      pendingWritesRef.current -= 1;
    }
  }, [applyEntries, enqueueWrite, userId]);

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
