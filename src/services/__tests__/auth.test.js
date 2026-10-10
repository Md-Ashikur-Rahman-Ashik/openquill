jest.mock("expo-auth-session", () => ({
  makeRedirectUri: jest.fn(() => "openquill://auth-callback"),
}));

jest.mock("expo-web-browser", () => ({
  openAuthSessionAsync: jest.fn(),
}));

// A live getter lets each test install a fresh client (or `null` to exercise
// the "not configured" path) without resetting the module registry.
const mockSupabaseHolder = { value: null };

jest.mock("../supabase", () => ({
  __esModule: true,
  get supabase() {
    return mockSupabaseHolder.value;
  },
}));

import * as WebBrowser from "expo-web-browser";

import { AuthError, signInWithGoogle, signOut } from "../auth";
import { supabase } from "../supabase";

const AUTHORIZE_URL =
  "https://project.supabase.co/auth/v1/authorize?provider=google";
const SESSION = { access_token: "token", user: { id: "user-1" } };

function installSupabaseClient() {
  mockSupabaseHolder.value = {
    auth: {
      signInWithOAuth: jest.fn(),
      exchangeCodeForSession: jest.fn(),
      signOut: jest.fn(),
    },
  };
  return mockSupabaseHolder.value;
}

/** Arrange a full happy-path browser round trip. */
function mockSuccessfulBrowserReturn(redirectUrl) {
  supabase.auth.signInWithOAuth.mockResolvedValue({
    data: { url: AUTHORIZE_URL },
    error: null,
  });
  WebBrowser.openAuthSessionAsync.mockResolvedValue({
    type: "success",
    url: redirectUrl,
  });
  supabase.auth.exchangeCodeForSession.mockResolvedValue({
    data: { session: SESSION },
    error: null,
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  installSupabaseClient();
});

describe("signInWithGoogle", () => {
  it("starts OAuth with PKCE in a secure browser and exchanges the code", async () => {
    mockSuccessfulBrowserReturn("openquill://auth-callback?code=abc-123");

    await expect(signInWithGoogle()).resolves.toBe(SESSION);

    expect(supabase.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: {
        redirectTo: "openquill://auth-callback",
        skipBrowserRedirect: true,
      },
    });
    expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledWith(
      AUTHORIZE_URL,
      "openquill://auth-callback",
    );
    expect(supabase.auth.exchangeCodeForSession).toHaveBeenCalledWith(
      "abc-123",
    );
  });

  it("finds the code even when returned in the fragment", async () => {
    mockSuccessfulBrowserReturn("openquill://auth-callback#code=frag-code");

    await signInWithGoogle();

    expect(supabase.auth.exchangeCodeForSession).toHaveBeenCalledWith(
      "frag-code",
    );
  });

  it("reports a cancelled browser session without treating it as an error", async () => {
    supabase.auth.signInWithOAuth.mockResolvedValue({
      data: { url: AUTHORIZE_URL },
      error: null,
    });
    WebBrowser.openAuthSessionAsync.mockResolvedValue({ type: "cancel" });

    await expect(signInWithGoogle()).rejects.toMatchObject({
      code: "cancelled",
    });
    expect(supabase.auth.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("treats an access_denied redirect as a cancellation", async () => {
    mockSuccessfulBrowserReturn(
      "openquill://auth-callback?error=access_denied&error_description=Denied",
    );

    await expect(signInWithGoogle()).rejects.toMatchObject({
      code: "cancelled",
    });
  });

  it("surfaces provider errors with a friendly message", async () => {
    mockSuccessfulBrowserReturn(
      "openquill://auth-callback?error=server_error&error_description=Boom",
    );

    await expect(signInWithGoogle()).rejects.toMatchObject({
      code: "server_error",
    });
  });

  it("fails clearly when the redirect carries no code", async () => {
    mockSuccessfulBrowserReturn("openquill://auth-callback");

    await expect(signInWithGoogle()).rejects.toMatchObject({
      code: "missing_code",
    });
  });

  it("reports an error starting the OAuth flow", async () => {
    supabase.auth.signInWithOAuth.mockResolvedValue({
      data: { url: null },
      error: { message: "provider disabled" },
    });

    await expect(signInWithGoogle()).rejects.toMatchObject({
      code: "oauth_start",
    });
    expect(WebBrowser.openAuthSessionAsync).not.toHaveBeenCalled();
  });

  it("reports a failed code exchange", async () => {
    supabase.auth.signInWithOAuth.mockResolvedValue({
      data: { url: AUTHORIZE_URL },
      error: null,
    });
    WebBrowser.openAuthSessionAsync.mockResolvedValue({
      type: "success",
      url: "openquill://auth-callback?code=stale",
    });
    supabase.auth.exchangeCodeForSession.mockResolvedValue({
      data: { session: null },
      error: { message: "invalid flow state" },
    });

    await expect(signInWithGoogle()).rejects.toMatchObject({
      code: "exchange_failed",
    });
  });

  it("explains that Supabase must be configured first", async () => {
    mockSupabaseHolder.value = null;

    await expect(signInWithGoogle()).rejects.toMatchObject({
      code: "not_configured",
    });
  });
});

describe("signOut", () => {
  it("clears the Supabase session", async () => {
    supabase.auth.signOut.mockResolvedValue({ error: null });

    await expect(signOut()).resolves.toBeUndefined();
    expect(supabase.auth.signOut).toHaveBeenCalled();
  });

  it("surfaces a sign-out failure", async () => {
    supabase.auth.signOut.mockResolvedValue({
      error: { message: "network down" },
    });

    const error = await signOut().catch((thrown) => thrown);

    expect(error).toBeInstanceOf(AuthError);
    expect(error).toMatchObject({ code: "sign_out_failed" });
  });
});
