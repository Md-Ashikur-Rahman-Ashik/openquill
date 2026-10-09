import { StyleSheet, Text, TextInput, View } from "react-native";

import { colors, radii, spacing, typography } from "../theme";

export default function TextInputCard({
  value,
  onChangeText,
  onContentSizeChange,
  height,
  wordCount,
}) {
  return (
    <View style={styles.card}>
      <TextInput
        style={[styles.input, { height: Math.max(80, height) }]}
        placeholder="Type your text here"
        placeholderTextColor={colors.textFaint}
        multiline
        value={value}
        onChangeText={onChangeText}
        onContentSizeChange={onContentSizeChange}
        scrollEnabled={false}
        accessibilityLabel="Text to process"
      />
      <Text style={styles.wordCount}>{wordCount} words</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: 14,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: {
    fontSize: typography.body,
    color: colors.textBody,
    lineHeight: typography.bodyLineHeight,
    textAlignVertical: "top",
    minHeight: 80,
  },
  wordCount: {
    textAlign: "right",
    color: colors.textFaint,
    fontSize: typography.caption,
    marginTop: spacing.sm,
  },
});
