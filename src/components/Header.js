import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { colors, spacing, typography } from "../theme";

/**
 * @param {object} props
 * @param {string} props.title
 * @param {string} [props.subtitle]
 * @param {() => void} [props.onOpenHistory] When provided, shows a menu button
 *   that opens the history drawer.
 */
export default function Header({ title, subtitle, onOpenHistory }) {
  return (
    <View style={styles.container}>
      {onOpenHistory ? (
        <TouchableOpacity
          style={styles.historyButton}
          onPress={onOpenHistory}
          accessibilityRole="button"
          accessibilityLabel="Open history"
        >
          <Ionicons name="menu" size={26} color={colors.textSecondary} />
        </TouchableOpacity>
      ) : null}

      <View style={styles.titleBlock}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
    marginTop: spacing.sm,
  },
  historyButton: {
    position: "absolute",
    left: 0,
    top: 0,
    padding: spacing.xs,
  },
  titleBlock: {
    alignItems: "center",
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
