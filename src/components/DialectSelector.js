import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { colors, spacing, typography } from "../theme";

/**
 * @param {object} props
 * @param {Array<{ code: string, label: string, name: string }>} props.dialects
 * @param {string} props.selectedDialect
 * @param {(code: string) => void} props.onSelect
 */
export default function DialectSelector({
  dialects,
  selectedDialect,
  onSelect,
}) {
  return (
    <>
      <Text style={styles.label}>English Dialect:</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
      >
        {dialects.map((dialect) => {
          const isActive = selectedDialect === dialect.code;
          return (
            <TouchableOpacity
              key={dialect.code}
              style={styles.tab}
              onPress={() => onSelect(dialect.code)}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`${dialect.name} dialect`}
            >
              <Text style={[styles.text, isActive && styles.textActive]}>
                {dialect.label}
              </Text>
              <Text style={[styles.caption, isActive && styles.captionActive]}>
                {dialect.name}
              </Text>
              {isActive ? <View style={styles.underline} /> : null}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: typography.label,
    fontWeight: "600",
    marginBottom: spacing.sm,
    color: colors.textSecondary,
  },
  scroll: {
    marginBottom: spacing.lg,
  },
  tab: {
    paddingVertical: spacing.sm,
    paddingHorizontal: 14,
    marginRight: spacing.xs,
    alignItems: "center",
  },
  text: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "500",
  },
  textActive: {
    color: colors.primary,
    fontWeight: "bold",
  },
  caption: {
    color: colors.textFaint,
    fontSize: 10,
    marginTop: 2,
  },
  captionActive: {
    color: colors.primary,
  },
  underline: {
    marginTop: spacing.xs,
    height: 2,
    width: "60%",
    backgroundColor: colors.primary,
    borderRadius: 1,
  },
});
