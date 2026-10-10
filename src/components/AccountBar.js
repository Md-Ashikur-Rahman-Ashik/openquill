import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { colors, spacing, typography } from "../theme";

/**
 * Best-effort display name for a Supabase user (Google fills `full_name` and
 * `name` in the provider metadata).
 *
 * @param {import("@supabase/supabase-js").User | null} user
 * @returns {string}
 */
export function getUserDisplayName(user) {
  const metadata = user?.user_metadata ?? {};
  return metadata.full_name || metadata.name || user?.email || "Signed in";
}

/**
 * Small bar under the header showing who is signed in, with a sign-out action.
 *
 * @param {object} props
 * @param {import("@supabase/supabase-js").User | null} props.user
 * @param {() => void} props.onSignOut
 */
export default function AccountBar({ user, onSignOut }) {
  const displayName = getUserDisplayName(user);
  const initial = displayName.trim().charAt(0).toUpperCase() || "?";

  return (
    <View style={styles.container}>
      <View style={styles.identity}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <Text style={styles.name} numberOfLines={1}>
          {displayName}
        </Text>
      </View>

      <TouchableOpacity
        style={styles.signOut}
        onPress={onSignOut}
        accessibilityRole="button"
        accessibilityLabel="Sign out"
      >
        <Ionicons name="log-out-outline" size={18} color={colors.textMuted} />
        <Text style={styles.signOutText}>Sign out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.lg,
  },
  identity: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.sm,
  },
  avatarText: {
    color: colors.textInverse,
    fontWeight: "bold",
    fontSize: typography.caption,
  },
  name: {
    flexShrink: 1,
    fontSize: typography.caption,
    color: colors.textSecondary,
    fontWeight: "600",
  },
  signOut: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.xs,
    paddingLeft: spacing.md,
  },
  signOutText: {
    marginLeft: 4,
    fontSize: typography.caption,
    color: colors.textMuted,
    fontWeight: "600",
  },
});
