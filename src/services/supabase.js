import "react-native-url-polyfill/auto";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { AppState } from "react-native";

import {
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  isSupabaseConfigured,
} from "./config";
import { installWebCryptoPolyfill } from "./webCryptoPolyfill";

// supabase-js derives its PKCE proof with the Web Crypto API, which React
// Native does not provide. Install the native-backed shim first.
installWebCryptoPolyfill();

/**
 * The Supabase client, or `null` when the project is not configured yet.
 *
 * Returning `null` instead of throwing keeps the app bootable while the
 * environment variables are still missing: the UI can explain what to set
 * rather than crashing at import time.
 *
 * @type {import("@supabase/supabase-js").SupabaseClient | null}
 */
export const supabase = isSupabaseConfigured()
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        // Persist the session across app launches.
        storage: AsyncStorage,
        storageKey: "openquill-auth",
        autoRefreshToken: true,
        persistSession: true,
        // Native apps never read the session from a URL; the OAuth code is
        // exchanged explicitly in src/services/auth.js.
        detectSessionInUrl: false,
        // PKCE is the recommended flow for mobile: the token exchange happens
        // with a one-time code instead of tokens in a redirect fragment.
        flowType: "pkce",
      },
    })
  : null;

// Only refresh tokens while the app is in the foreground. Without this the
// refresh timer keeps running in the background on Android.
if (supabase) {
  AppState.addEventListener("change", (state) => {
    if (state === "active") {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}

export default supabase;
