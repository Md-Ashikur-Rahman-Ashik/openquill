import { useCallback, useEffect, useRef, useState } from "react";

import { AUTO_DETECT, FEATURES } from "../constants";
import { callGemini } from "../services/geminiClient";
import {
  buildGrammarPrompt,
  buildParaphrasePrompt,
  buildSummarizePrompt,
  buildTranslatePrompt,
} from "../services/prompts";
import { getLanguageEnglishName, getLanguageName } from "../utils/languages";
import { parseTranslationOutput } from "../utils/parseTranslation";
import { getInputValidationError } from "../utils/validation";

/**
 * Owns the AI request lifecycle: loading/error/result state, cancelling a
 * superseded request, and updating state only while mounted.
 *
 * @param {object} [options]
 * @param {(result: { feature: string, result: string, detectedLanguage: string }) => void} [options.onResult]
 *   Called once per successful generation, after the result is applied. Used
 *   to persist history without coupling this hook to Supabase.
 */
export function useTextTools({ onResult } = {}) {
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [activeFeature, setActiveFeature] = useState("");
  const [detectedLanguage, setDetectedLanguage] = useState("");

  const abortRef = useRef(null);
  const mountedRef = useRef(true);
  // Keep the latest callback without making every request callback stale.
  const onResultRef = useRef(onResult);
  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setResult("");
    setError("");
    setDetectedLanguage("");
    setIsLoading(false);
  }, []);

  /**
   * @param {string} feature
   * @param {() => string} buildPrompt
   * @param {(output: string) => { result: string, detectedLanguage?: string }} [transform]
   */
  const run = useCallback(async (feature, buildPrompt, transform) => {
    // Cancel any request still in flight so the newest one always wins.
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setActiveFeature(feature);
    setDetectedLanguage("");
    setIsLoading(true);
    setError("");
    setResult("");

    try {
      const output = await callGemini(buildPrompt(), {
        signal: controller.signal,
      });

      if (!mountedRef.current || controller.signal.aborted) return;

      const next = transform ? transform(output) : { result: output };
      setResult(next.result);
      if (next.detectedLanguage !== undefined) {
        setDetectedLanguage(next.detectedLanguage);
      }
      onResultRef.current?.({
        feature,
        result: next.result,
        detectedLanguage: next.detectedLanguage ?? "",
      });
    } catch (err) {
      if (!mountedRef.current) return;
      // Aborted because it was superseded or cleared; no error to show.
      if (err?.code === "aborted") return;
      setError(err?.message ?? "Something went wrong. Please try again.");
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        if (mountedRef.current) setIsLoading(false);
      }
    }
  }, []);

  /**
   * Show a previously generated result (e.g. reopened from history) without
   * issuing a request, cancelling any request that is still in flight.
   */
  const restore = useCallback(
    ({ result: restoredResult, feature, detectedLanguage: detected }) => {
      abortRef.current?.abort();
      abortRef.current = null;
      setIsLoading(false);
      setError("");
      setActiveFeature(feature ?? "");
      setDetectedLanguage(detected ?? "");
      setResult(restoredResult ?? "");
    },
    [],
  );

  const guard = useCallback((text) => {
    const message = getInputValidationError(text);
    if (message) {
      setResult("");
      setError(message);
      return false;
    }
    return true;
  }, []);

  const paraphrase = useCallback(
    async (text, mode, dialect, customInstruction) => {
      if (!guard(text)) return;
      await run(FEATURES.PARAPHRASE, () =>
        buildParaphrasePrompt(text, mode, dialect, customInstruction),
      );
    },
    [guard, run],
  );

  const summarize = useCallback(
    async (text, mode, dialect, customInstruction) => {
      if (!guard(text)) return;
      await run(FEATURES.SUMMARIZE, () =>
        buildSummarizePrompt(text, mode, dialect, customInstruction),
      );
    },
    [guard, run],
  );

  const fixGrammar = useCallback(
    async (text, dialect) => {
      if (!guard(text)) return;
      await run(FEATURES.GRAMMAR, () => buildGrammarPrompt(text, dialect));
    },
    [guard, run],
  );

  const translate = useCallback(
    async ({ text, sourceLanguage, targetLanguage, dialect }) => {
      if (!guard(text)) return;

      const autoDetect = sourceLanguage === AUTO_DETECT;
      const targetName =
        getLanguageEnglishName(targetLanguage) ?? targetLanguage;
      const sourceName = getLanguageEnglishName(sourceLanguage);

      await run(
        FEATURES.TRANSLATE,
        () =>
          buildTranslatePrompt({
            text,
            sourceLanguage,
            sourceName,
            targetName,
            autoDetect,
            dialect,
          }),
        (output) => {
          if (autoDetect) {
            const parsed = parseTranslationOutput(output);
            return {
              result: parsed.translation,
              detectedLanguage: parsed.detectedLanguage,
            };
          }
          return {
            result: output,
            detectedLanguage: getLanguageName(sourceLanguage),
          };
        },
      );
    },
    [guard, run],
  );

  return {
    result,
    error,
    setError,
    isLoading,
    activeFeature,
    detectedLanguage,
    reset,
    restore,
    paraphrase,
    summarize,
    fixGrammar,
    translate,
  };
}

export default useTextTools;
