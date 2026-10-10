/**
 * Helpers for the redirect that Supabase Auth sends the app back with after a
 * Google sign-in. Kept pure (no native imports) so the parsing logic can be
 * unit tested without a device.
 */

/** Path appended to the app scheme, e.g. `openquill://auth-callback`. */
export const AUTH_REDIRECT_PATH = "auth-callback";

/** Error codes that mean the user chose not to sign in. */
const CANCELLED_ERROR_CODES = new Set(["access_denied", "user_cancelled"]);

const FRIENDLY_ERRORS = {
  invalid_request: "The sign-in request was rejected. Please try again.",
  unauthorized_client:
    "This app is not allowed to use Google sign-in. Check the Google provider settings in Supabase.",
  server_error:
    "The authentication service returned an error. Please try again shortly.",
  temporarily_unavailable:
    "The authentication service is temporarily unavailable. Please try again shortly.",
};

/**
 * Extract the PKCE `code` (or an OAuth error) from the URL the browser session
 * redirected to. Supabase can put parameters in the query string or, for some
 * flows, the fragment, so both are inspected.
 *
 * @param {string} url
 * @returns {{ code: string, error: string, errorDescription: string }}
 */
export function parseAuthRedirect(url) {
  if (typeof url !== "string" || url.trim() === "") {
    return { code: "", error: "", errorDescription: "" };
  }

  const [withoutFragment, fragment = ""] = url.split("#");
  const queryIndex = withoutFragment.indexOf("?");
  const query = queryIndex === -1 ? "" : withoutFragment.slice(queryIndex + 1);

  const queryParams = new URLSearchParams(query);
  const fragmentParams = new URLSearchParams(fragment);

  const read = (key) => queryParams.get(key) ?? fragmentParams.get(key) ?? "";

  return {
    code: read("code"),
    error: read("error"),
    errorDescription: read("error_description") || read("error_code"),
  };
}

/**
 * True when the error code represents a user cancelling the flow rather than a
 * failure worth surfacing.
 *
 * @param {string} error
 * @returns {boolean}
 */
export function isCancellationError(error) {
  return CANCELLED_ERROR_CODES.has(error);
}

/**
 * Turn an OAuth error code into a message safe to show a user.
 *
 * @param {string} error
 * @param {string} [errorDescription]
 * @returns {string}
 */
export function describeAuthError(error, errorDescription) {
  if (FRIENDLY_ERRORS[error]) return FRIENDLY_ERRORS[error];
  if (typeof errorDescription === "string" && errorDescription.trim() !== "") {
    return errorDescription.trim();
  }
  return "Sign-in failed. Please try again.";
}
