import { StyleSheet, Text, View } from "react-native";

import { colors, radii, spacing } from "../theme";

export default function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <View style={styles.box} accessibilityRole="alert">
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.dangerSurface,
    padding: 14,
    borderRadius: radii.sm,
    marginBottom: spacing.lg,
    borderLeftWidth: 4,
    borderLeftColor: colors.danger,
  },
  text: {
    color: colors.dangerText,
    fontSize: 14,
  },
});
