import Constants from "expo-constants";

import { DEFAULT_GEMINI_MODEL } from "../constants";

const extra = Constants.expoConfig?.extra ?? {};

/**
 * Gemini API key.
 *
 * NOTE: `EXPO_PUBLIC_*` variables are inlined into the client bundle at build
 * time. That keeps the secret out of git, but it is still recoverable from a
 * shipped binary. Set EXPO_PUBLIC_API_PROXY_URL to keep the key off-device
 * entirely.
 */
export const GEMINI_API_KEY =
  process.env.EXPO_PUBLIC_GEMINI_API_KEY || extra.geminiApiKey || "";

/** Optional backend that proxies AI requests so the key never ships. */
export const API_PROXY_URL =
  process.env.EXPO_PUBLIC_API_PROXY_URL || extra.apiProxyUrl || "";

export const GEMINI_MODEL =
  process.env.EXPO_PUBLIC_GEMINI_MODEL ||
  extra.geminiModel ||
  DEFAULT_GEMINI_MODEL;

export const REQUEST_TIMEOUT_MS = 30000;

/** @returns {boolean} */
export function isProxyConfigured() {
  return typeof API_PROXY_URL === "string" && API_PROXY_URL.trim() !== "";
}

/** @returns {boolean} */
export function hasApiKey() {
  return typeof GEMINI_API_KEY === "string" && GEMINI_API_KEY.trim() !== "";
}
