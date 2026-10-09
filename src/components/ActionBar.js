import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors, spacing } from "../theme";

function ActionButton({ icon, label, color, onPress, accessibilityLabel }) {
  return (
    <TouchableOpacity
      style={styles.button}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
    >
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[styles.text, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function ActionBar({
  isSpeaking,
  onCopy,
  onShare,
  onSpeakToggle,
  onClear,
}) {
  return (
    <View style={styles.container}>
      <ActionButton
        icon="copy-outline"
        label="Copy"
        color={colors.primary}
        onPress={onCopy}
      />
      <ActionButton
        icon="share-outline"
        label="Share"
        color={colors.primary}
        onPress={onShare}
      />
      <ActionButton
        icon={isSpeaking ? "stop-circle-outline" : "volume-high-outline"}
        label={isSpeaking ? "Stop" : "Speak"}
        color={isSpeaking ? colors.danger : colors.primary}
        onPress={onSpeakToggle}
        accessibilityLabel={
          isSpeaking ? "Stop reading aloud" : "Read result aloud"
        }
      />
      <ActionButton
        icon="trash-outline"
        label="Clear"
        color={colors.danger}
        onPress={onClear}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
  },
  button: {
    alignItems: "center",
    paddingVertical: spacing.xs,
  },
  text: {
    fontSize: 11,
    marginTop: spacing.xs,
    fontWeight: "600",
  },
});
