import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";

import {
  AUTH_REDIRECT_PATH,
  describeAuthError,
  isCancellationError,
  parseAuthRedirect,
} from "../utils/authRedirect";
import { supabase } from "./supabase";

/** URL scheme registered in app.json; the OAuth redirect is built from it. */
export const AUTH_SCHEME = "openquill";

/** Shown when the Supabase environment variables have not been set yet. */
export const NOT_CONFIGURED_MESSAGE =
  "Supabase is not configured yet. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to your .env file, then restart Expo.";

/** Error type carrying a stable machine-readable code. */
export class AuthError extends Error {
  /**
   * @param {string} message
   * @param {{ code?: string }} [options]
   */
  constructor(message, { code = "unknown" } = {}) {
    super(message);
    this.name = "AuthError";
    this.code = code;
  }
}

/**
 * The exact URL Supabase must redirect back to. In a standalone or development
 * build this is `openquill://auth-callback`; in Expo Go it is the Expo Go URL
 * for the running dev server. Both must be listed in the Supabase dashboard's
 * Redirect URLs.
 *
 * @returns {string}
 */
export function getAuthRedirectUri() {
  return AuthSession.makeRedirectUri({
    scheme: AUTH_SCHEME,
    path: AUTH_REDIRECT_PATH,
  });
}

/**
 * Run the Google sign-in flow:
 *  1. ask Supabase for the Google authorize URL (PKCE, browser redirect off),
 *  2. open it in a secure in-app browser session,
 *  3. exchange the returned authorization code for a session.
 *
 * @returns {Promise<import("@supabase/supabase-js").Session>}
 */
export async function signInWithGoogle() {
  if (!supabase) {
    throw new AuthError(NOT_CONFIGURED_MESSAGE, { code: "not_configured" });
  }

  const redirectTo = getAuthRedirectUri();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo, skipBrowserRedirect: true },
  });

  if (error) {
    throw new AuthError(error.message || "Could not start Google sign-in.", {
      code: "oauth_start",
    });
  }
  if (!data?.url) {
    throw new AuthError("Could not start Google sign-in.", {
      code: "oauth_start",
    });
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

  if (result.type === "cancel" || result.type === "dismiss") {
    throw new AuthError("Sign-in was cancelled.", { code: "cancelled" });
  }
  if (result.type !== "success" || !result.url) {
    throw new AuthError("Sign-in did not complete. Please try again.", {
      code: "incomplete",
    });
  }

  const {
    code,
    error: redirectError,
    errorDescription,
  } = parseAuthRedirect(result.url);

  if (redirectError) {
    if (isCancellationError(redirectError)) {
      throw new AuthError("Sign-in was cancelled.", { code: "cancelled" });
    }
    throw new AuthError(describeAuthError(redirectError, errorDescription), {
      code: redirectError,
    });
  }

  if (!code) {
    throw new AuthError(
      "Sign-in finished without an authorization code. Please try again.",
      { code: "missing_code" },
    );
  }

  const { data: exchanged, error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    throw new AuthError(
      exchangeError.message || "Could not complete sign-in.",
      { code: "exchange_failed" },
    );
  }

  return exchanged?.session ?? null;
}

/**
 * Sign the current user out and clear the persisted session.
 *
 * @returns {Promise<void>}
 */
export async function signOut() {
  if (!supabase) return;

  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new AuthError(error.message || "Could not sign out.", {
      code: "sign_out_failed",
    });
  }
}
