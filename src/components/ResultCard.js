import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Share, StyleSheet, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";

import { colors, radii, spacing, typography } from "../theme";
import ActionBar from "./ActionBar";

const COPIED_FEEDBACK_MS = 2000;

export default function ResultCard({
  label,
  result,
  isSpeaking,
  onSpeakToggle,
  onClear,
}) {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef(null);

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  const handleCopy = useCallback(async () => {
    if (!result) return;
    try {
      await Clipboard.setStringAsync(result);
      setCopied(true);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(
        () => setCopied(false),
        COPIED_FEEDBACK_MS,
      );
    } catch (error) {
      Alert.alert("Could not copy", error?.message ?? "Please try again.");
    }
  }, [result]);

  const handleShare = useCallback(async () => {
    try {
      await Share.share({ message: result });
    } catch (error) {
      Alert.alert("Could not share", error?.message ?? "Please try again.");
    }
  }, [result]);

  return (
    <View style={styles.card}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.resultText} selectable>
        {result}
      </Text>

      <ActionBar
        isSpeaking={isSpeaking}
        onCopy={handleCopy}
        onShare={handleShare}
        onSpeakToggle={onSpeakToggle}
        onClear={onClear}
      />

      {copied ? <Text style={styles.copied}>Copied to clipboard</Text> : null}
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
  label: {
    fontWeight: "bold",
    color: colors.textPrimary,
    fontSize: 13,
    marginBottom: spacing.sm,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  resultText: {
    color: colors.textBody,
    lineHeight: typography.resultLineHeight,
    fontSize: typography.body,
  },
  copied: {
    color: colors.primary,
    fontWeight: "bold",
    marginTop: spacing.md,
    textAlign: "center",
    fontSize: 13,
  },
});
