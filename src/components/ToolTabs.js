import { ScrollView, StyleSheet, Text, TouchableOpacity } from "react-native";

import { colors, spacing, typography } from "../theme";

export default function ToolTabs({ tools, activeKey, onSelect }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {tools.map((tool) => {
        const isActive = activeKey === tool.key;
        return (
          <TouchableOpacity
            key={tool.key}
            style={[styles.tab, isActive && styles.tabActive]}
            onPress={() => onSelect(tool.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={`${tool.label} tool`}
          >
            <Text style={[styles.text, isActive && styles.textActive]}>
              {tool.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    paddingBottom: spacing.sm,
    marginBottom: spacing.md,
  },
  tab: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginRight: spacing.sm,
    borderRadius: 20,
    backgroundColor: colors.border,
  },
  tabActive: {
    backgroundColor: colors.primary,
  },
  text: {
    color: "#475569",
    fontWeight: "600",
    fontSize: typography.tab,
  },
  textActive: {
    color: colors.textInverse,
  },
});
