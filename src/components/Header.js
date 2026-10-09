import { StyleSheet, Text, View } from "react-native";

import { colors, spacing, typography } from "../theme";

export default function Header({ title, subtitle }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    marginBottom: spacing.lg,
    marginTop: spacing.sm,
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
});
