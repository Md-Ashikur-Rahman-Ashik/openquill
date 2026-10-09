import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { colors, spacing, typography } from "../theme";

export default function ModeSelector({ modes, selectedMode, onSelect }) {
  return (
    <>
      <Text style={styles.label}>Select Mode:</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
      >
        {modes.map((mode) => {
          const isActive = selectedMode === mode;
          return (
            <TouchableOpacity
              key={mode}
              style={styles.tab}
              onPress={() => onSelect(mode)}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`${mode} mode`}
            >
              <Text style={[styles.text, isActive && styles.textActive]}>
                {mode}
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
  underline: {
    marginTop: spacing.xs,
    height: 2,
    width: "60%",
    backgroundColor: colors.primary,
    borderRadius: 1,
  },
});
