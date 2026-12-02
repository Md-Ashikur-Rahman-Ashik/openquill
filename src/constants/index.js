/** Tools shown in the top tab bar. */
export const TOOLS = [
  { key: "paraphrase", label: "Paraphraser" },
  { key: "summarize", label: "Summarizer" },
  { key: "grammar", label: "Grammar" },
  { key: "translator", label: "Translator" },
];

/** Writing styles available to tools that support them. */
export const MODES = ["Simple", "Formal", "Creative", "Academic"];

/** Mode that lets the writer supply their own paraphrase/summary instruction. */
export const CUSTOM_MODE = "Custom";

/** Every mode offered by the mode selector: the presets plus Custom. */
export const MODE_OPTIONS = [...MODES, CUSTOM_MODE];

/** Hard cap on the custom instruction, to keep prompts small and cheap. */
export const MAX_CUSTOM_INSTRUCTION_LENGTH = 300;

/** Cap on how many instructions the prompt library keeps. */
export const MAX_SAVED_PROMPTS = 20;

/**
 * English dialects the writer can target. Each entry drives both the selector
 * label and the spelling/grammar instruction injected into the prompts.
 *
 * @typedef {{ code: string, label: string, name: string }} DialectOption
 * @type {DialectOption[]}
 */
export const DIALECTS = [
  { code: "us", label: "US", name: "American English" },
  { code: "uk", label: "UK", name: "British English" },
  { code: "ca", label: "CA", name: "Canadian English" },
  { code: "au", label: "AU", name: "Australian English" },
];

export const DEFAULT_DIALECT = "us";

/** Sentinel used by the translator for "detect the source language". */
export const AUTO_DETECT = "auto";

/** Code of English in LANGUAGES, used to decide when a dialect applies. */
export const ENGLISH_LANGUAGE = "en";

/**
 * @typedef {{ code: string, name: string, native: string }} LanguageOption
 * @type {LanguageOption[]}
 */
export const LANGUAGES = [
  { code: AUTO_DETECT, name: "Detect Language", native: "Detect Language" },
  { code: "en", name: "English", native: "English" },
  { code: "es", name: "Spanish", native: "Español" },
  { code: "fr", name: "French", native: "Français" },
  { code: "de", name: "German", native: "Deutsch" },
  { code: "ar", name: "Arabic", native: "العربية" },
  { code: "bn", name: "Bengali", native: "বাংলা" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "zh", name: "Chinese", native: "中文" },
  { code: "ja", name: "Japanese", native: "日本語" },
  { code: "pt", name: "Portuguese", native: "Português" },
  { code: "ru", name: "Russian", native: "Русский" },
];

export const DEFAULT_SOURCE_LANGUAGE = AUTO_DETECT;
export const DEFAULT_TARGET_LANGUAGE = "es";

/** Fallback model used when EXPO_PUBLIC_GEMINI_MODEL is not set. */
export const DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite";

/** Hard cap on user input, to protect latency and API cost. */
export const MAX_INPUT_LENGTH = 8000;

/**
 * Longest wait for a persisted preference before falling back to its default.
 * A native storage read that never settles must not leave the action disabled.
 */
export const PREFERENCE_HYDRATION_TIMEOUT_MS = 1500;

/**
 * Feature identifiers. These double as the `key` values in TOOLS and as the
 * `activeFeature` labels, so they must stay in sync with the tool tab keys.
 */
export const FEATURES = {
  PARAPHRASE: "paraphrase",
  SUMMARIZE: "summarize",
  GRAMMAR: "grammar",
  TRANSLATE: "translator",
};
