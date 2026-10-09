import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
} from "react-native";

import { colors, spacing, typography } from "../theme";

export default function PrimaryButton({ label, onPress, disabled, loading }) {
  const isInactive = disabled || loading;

  return (
    <TouchableOpacity
      style={[styles.button, isInactive && styles.buttonDisabled]}
      onPress={onPress}
      disabled={isInactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: isInactive, busy: loading }}
      accessibilityLabel={label}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.textInverse} />
      ) : (
        <Text style={styles.text}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.lg,
    borderRadius: 28,
    alignItems: "center",
    marginBottom: spacing.lg,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  buttonDisabled: {
    backgroundColor: colors.primaryMuted,
    shadowOpacity: 0,
    elevation: 0,
  },
  text: {
    color: colors.textInverse,
    fontWeight: "bold",
    fontSize: typography.body,
    letterSpacing: 0.8,
  },
});
