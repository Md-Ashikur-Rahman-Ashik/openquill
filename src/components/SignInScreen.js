import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { colors, radii, spacing, typography } from "../theme";
import ErrorBanner from "./ErrorBanner";

/**
 * Full-screen gate shown until the user signs in with Google.
 *
 * @param {object} props
 * @param {() => void} props.onSignIn
 * @param {boolean} props.isSigningIn
 * @param {string} props.error
 * @param {boolean} props.isConfigured
 */
export default function SignInScreen({
  onSignIn,
  isSigningIn,
  error,
  isConfigured,
}) {
  return (
    <View style={styles.container}>
      <View style={styles.brand}>
        <Text style={styles.title} accessibilityRole="header">
          OpenQuill
        </Text>
        <Text style={styles.subtitle}>AI Paraphraser &amp; Summarizer</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.prompt}>Sign in to continue</Text>
        <Text style={styles.promptHint}>
          OpenQuill uses your Google account to keep your session secure.
        </Text>

        <ErrorBanner message={error} />

        <TouchableOpacity
          style={[styles.button, isSigningIn && styles.buttonDisabled]}
          onPress={onSignIn}
          disabled={isSigningIn}
          accessibilityRole="button"
          accessibilityState={{ disabled: isSigningIn, busy: isSigningIn }}
          accessibilityLabel="Continue with Google"
        >
          {isSigningIn ? (
            <ActivityIndicator size="small" color={colors.textSecondary} />
          ) : (
            <>
              <Ionicons name="logo-google" size={20} color={colors.accent} />
              <Text style={styles.buttonText}>Continue with Google</Text>
            </>
          )}
        </TouchableOpacity>

        {!isConfigured ? (
          <Text style={styles.setupHint}>
            Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and
            EXPO_PUBLIC_SUPABASE_ANON_KEY to your .env file and restart Expo.
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
  },
  brand: {
    alignItems: "center",
    marginBottom: spacing.xxl,
  },
  title: {
    fontSize: typography.title,
    fontWeight: "bold",
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: typography.subtitle,
    color: colors.textMuted,
    marginTop: 2,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
  },
  prompt: {
    fontSize: 18,
    fontWeight: "bold",
    color: colors.textPrimary,
    textAlign: "center",
  },
  promptHint: {
    fontSize: typography.caption,
    color: colors.textMuted,
    textAlign: "center",
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingVertical: 14,
    minHeight: 50,
  },
  buttonDisabled: {
    backgroundColor: colors.surfaceMuted,
  },
  buttonText: {
    marginLeft: spacing.sm,
    fontSize: typography.body,
    fontWeight: "600",
    color: colors.textBody,
  },
  setupHint: {
    marginTop: spacing.lg,
    fontSize: typography.caption,
    color: colors.textMuted,
    textAlign: "center",
  },
});
