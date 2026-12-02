import { useCallback, useEffect, useRef, useState } from "react";

import {
  loadPromptLibrary,
  savePromptLibrary,
} from "../services/promptLibraryStorage";
import { addPrompt, removePrompt } from "../utils/promptLibrary";

/**
 * Owns the user's saved instructions: loads them once on mount and exposes
 * save/remove, persisting every change so the library survives app restarts.
 *
 * The current list is mirrored in a ref so `save`/`remove` stay correct even
 * when called several times before the next render.
 */
export function usePromptLibrary() {
  const [prompts, setPrompts] = useState([]);

  const mountedRef = useRef(true);
  const promptsRef = useRef([]);
  // A restore must never overwrite prompts saved or removed before it lands.
  const interactedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    loadPromptLibrary().then((loaded) => {
      if (!mountedRef.current || interactedRef.current) return;
      promptsRef.current = loaded;
      setPrompts(loaded);
    });
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const commit = useCallback((next) => {
    const previous = promptsRef.current;
    const changed =
      next.length !== previous.length ||
      next.some((prompt, index) => prompt !== previous[index]);

    promptsRef.current = next;
    if (mountedRef.current) setPrompts(next);

    // A blank or duplicate save is not an edit, so it must not block the
    // stored library from hydrating.
    if (changed) {
      interactedRef.current = true;
      savePromptLibrary(next);
    }
  }, []);

  /** Add a prompt (blank input is a no-op, duplicates are ignored). */
  const save = useCallback(
    (text) => {
      commit(addPrompt(promptsRef.current, text));
    },
    [commit],
  );

  /** Remove a prompt by its text. */
  const remove = useCallback(
    (text) => {
      commit(removePrompt(promptsRef.current, text));
    },
    [commit],
  );

  return { prompts, save, remove };
}

export default usePromptLibrary;
