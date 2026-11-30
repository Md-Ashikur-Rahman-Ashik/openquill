import { useCallback, useEffect, useState } from "react";

import { isSupabaseConfigured } from "../services/config";
import {
  signInWithGoogle,
  signOut as signOutOfSupabase,
} from "../services/auth";
import { supabase } from "../services/supabase";

const GENERIC_SIGN_IN_ERROR =
  "Could not sign in. Please check your connection and try again.";
const GENERIC_SIGN_OUT_ERROR = "Could not sign out. Please try again.";

/**
 * Owns the Supabase auth session: restores it on mount, subscribes to changes,
 * and exposes sign-in/sign-out with loading and error state.
 *
 * Kept dependency-light so it can be driven from a mocked Supabase client in
 * tests.
 */
export function useAuth() {
  const [session, setSession] = useState(null);
  // Nothing to restore when Supabase is not configured, so start settled.
  const [isLoading, setIsLoading] = useState(Boolean(supabase));
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    if (!supabase) {
      return () => {
        cancelled = true;
      };
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (cancelled) return;
        setSession(data?.session ?? null);
        setIsLoading(false);
      })
      .catch((sessionError) => {
        if (cancelled) return;
        console.warn("Unable to restore the Supabase session:", sessionError);
        setSession(null);
        setIsLoading(false);
      });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (cancelled) return;
      setSession(nextSession ?? null);
    });

    return () => {
      cancelled = true;
      data?.subscription?.unsubscribe?.();
    };
  }, []);

  const signIn = useCallback(async () => {
    setError("");
    setIsSigningIn(true);

    try {
      const nextSession = await signInWithGoogle();
      if (nextSession) setSession(nextSession);
      return nextSession;
    } catch (signInError) {
      // A cancelled flow is a normal outcome, not something to report.
      if (signInError?.code !== "cancelled") {
        setError(signInError?.message || GENERIC_SIGN_IN_ERROR);
      }
      return null;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setError("");

    try {
      await signOutOfSupabase();
      setSession(null);
    } catch (signOutError) {
      setError(signOutError?.message || GENERIC_SIGN_OUT_ERROR);
    }
  }, []);

  const clearError = useCallback(() => setError(""), []);

  return {
    session,
    user: session?.user ?? null,
    isAuthenticated: Boolean(session),
    isLoading,
    isSigningIn,
    error,
    isConfigured: isSupabaseConfigured(),
    signIn,
    signOut,
    clearError,
  };
}

export default useAuth;
