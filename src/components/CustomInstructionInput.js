import { StyleSheet, Text, TextInput, View } from "react-native";

import { colors, radii, spacing, typography } from "../theme";

/**
 * Free-text field for the writer's own instruction, shown only when the
 * "Custom" mode is selected.
 *
 * @param {object} props
 * @param {string} props.value
 * @param {(text: string) => void} props.onChangeText
 * @param {number} [props.maxLength]
 */
export default function CustomInstructionInput({
  value,
  onChangeText,
  maxLength,
}) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>Your instruction:</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. Rewrite this for a 10-year-old"
        placeholderTextColor={colors.textFaint}
        value={value}
        onChangeText={onChangeText}
        maxLength={maxLength}
        multiline
        accessibilityLabel="Custom instruction"
      />
      <Text style={styles.hint}>
        Tell OpenQuill exactly how to rewrite your text.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.lg,
  },
  label: {
    fontSize: typography.label,
    fontWeight: "600",
    marginBottom: spacing.sm,
    color: colors.textSecondary,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
    minHeight: 44,
    fontSize: typography.body,
    color: colors.textBody,
    textAlignVertical: "top",
  },
  hint: {
    marginTop: spacing.xs,
    fontSize: typography.caption,
    color: colors.textFaint,
  },
});
