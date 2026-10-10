import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { colors, radii, spacing, typography } from "../theme";
import { isCustomInstructionMissing } from "../utils/customInstruction";
import { hasPrompt } from "../utils/promptLibrary";

/**
 * Saved custom instructions, shown under the instruction field while Custom
 * mode is active. Tapping a row applies it in a single tap; the trash icon
 * removes it.
 *
 * @param {object} props
 * @param {Array<string>} props.prompts
 * @param {string} props.current The instruction currently in the field.
 * @param {() => void} props.onSave
 * @param {(text: string) => void} props.onSelect
 * @param {(text: string) => void} props.onRemove
 */
export default function PromptLibrary({
  prompts,
  current,
  onSave,
  onSelect,
  onRemove,
}) {
  const isBlank = isCustomInstructionMissing(current);
  const currentSaved = hasPrompt(prompts, current);
  const canSave = !isBlank && !currentSaved;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>Prompt library:</Text>
        <TouchableOpacity
          style={[styles.saveButton, !canSave && styles.saveButtonDisabled]}
          onPress={onSave}
          disabled={!canSave}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave }}
          accessibilityLabel="Save instruction to prompt library"
        >
          <Ionicons
            name="bookmark-outline"
            size={16}
            color={canSave ? colors.primary : colors.textFaint}
          />
          <Text style={[styles.saveText, !canSave && styles.saveTextDisabled]}>
            {currentSaved ? "Saved" : "Save this"}
          </Text>
        </TouchableOpacity>
      </View>

      {prompts.length === 0 ? (
        <Text style={styles.empty}>
          Save instructions you use often — like “Make it sound like my
          professor” — and reuse them in one tap.
        </Text>
      ) : null}

      {prompts.map((prompt) => (
        <View key={prompt} style={styles.row}>
          <TouchableOpacity
            style={styles.rowButton}
            onPress={() => onSelect(prompt)}
            accessibilityRole="button"
            accessibilityLabel={`Use prompt: ${prompt}`}
          >
            <Text style={styles.rowText} numberOfLines={2}>
              {prompt}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => onRemove(prompt)}
            accessibilityRole="button"
            accessibilityLabel={`Delete prompt: ${prompt}`}
          >
            <Ionicons name="trash-outline" size={18} color={colors.danger} />
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  label: {
    fontSize: typography.label,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceMuted,
  },
  saveButtonDisabled: {
    backgroundColor: colors.surface,
  },
  saveText: {
    marginLeft: spacing.xs,
    fontSize: typography.caption,
    fontWeight: "600",
    color: colors.primary,
  },
  saveTextDisabled: {
    color: colors.textFaint,
  },
  empty: {
    fontSize: typography.caption,
    color: colors.textFaint,
    lineHeight: 18,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingLeft: spacing.md,
    marginBottom: spacing.sm,
  },
  rowButton: {
    flex: 1,
    paddingVertical: spacing.md,
    paddingRight: spacing.sm,
  },
  rowText: {
    fontSize: typography.body,
    lineHeight: 20,
    color: colors.textBody,
  },
  deleteButton: {
    padding: spacing.md,
  },
});
