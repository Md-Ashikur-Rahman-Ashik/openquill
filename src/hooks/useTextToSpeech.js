import { useCallback, useEffect, useRef, useState } from "react";
import * as Speech from "expo-speech";

/**
 * Name fragments that tend to identify a male system voice.
 *
 * These are matched as whole words. A substring match would misfire on names
 * like "Samantha" (contains "man") and select a female voice.
 */
const MALE_VOICE_HINTS = [
  "male",
  "man",
  "david",
  "daniel",
  "fred",
  "mark",
  "paul",
  "tom",
  "john",
  "james",
];

const MALE_VOICE_PATTERN = new RegExp(
  `\\b(${MALE_VOICE_HINTS.join("|")})\\b`,
  "i",
);

/**
 * Choose the best available English voice, preferring a male voice.
 * @param {import("expo-speech").Voice[]} voices
 * @returns {import("expo-speech").Voice | undefined}
 */
export function pickPreferredVoice(voices) {
  const englishVoices = (voices ?? []).filter(
    (voice) =>
      typeof voice?.language === "string" &&
      voice.language.toLowerCase().startsWith("en"),
  );

  if (englishVoices.length === 0) return undefined;

  const preferred = englishVoices.find((voice) =>
    MALE_VOICE_PATTERN.test(voice.name ?? ""),
  );

  return preferred ?? englishVoices[englishVoices.length - 1];
}

/**
 * Text-to-speech controller. Always stops playback when the component using
 * it unmounts, so no audio is left running in the background.
 */
export function useTextToSpeech() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voice, setVoice] = useState(undefined);
  // Native speech callbacks arrive asynchronously. Only the latest utterance
  // may change the speaking state; stopped/old utterances are ignored.
  const utteranceIdRef = useRef(0);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const voices = await Speech.getAvailableVoicesAsync();
        if (cancelled) return;
        setVoice(pickPreferredVoice(voices));
      } catch (error) {
        // Voice enumeration is optional; speech still works without it.
        console.warn("Unable to enumerate TTS voices:", error);
      }
    })();

    return () => {
      cancelled = true;
      utteranceIdRef.current += 1;
      Speech.stop();
    };
  }, []);

  const stop = useCallback(() => {
    utteranceIdRef.current += 1;
    setIsSpeaking(false);
    Speech.stop();
  }, []);

  const speak = useCallback(
    (text) => {
      if (typeof text !== "string" || text.trim() === "") return;

      const utteranceId = utteranceIdRef.current + 1;
      utteranceIdRef.current = utteranceId;
      const finish = () => {
        if (utteranceIdRef.current === utteranceId) {
          setIsSpeaking(false);
        }
      };

      Speech.stop();
      setIsSpeaking(true);

      Speech.speak(text, {
        language: "en",
        pitch: 0.95,
        rate: 0.88,
        // `identifier` is the value Android expects; fall back for platforms
        // that only populate `name`.
        voice: voice?.identifier ?? voice?.name,
        onDone: finish,
        onStopped: finish,
        onError: finish,
      });
    },
    [voice],
  );

  return { isSpeaking, speak, stop };
}

export default useTextToSpeech;
