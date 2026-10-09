import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors, spacing } from "../theme";

/**
 * @param {object} props
 * @param {Array<{code: string, native: string}>} props.languages
 * @param {string} props.sourceLanguage
 * @param {string} props.targetLanguage
 * @param {"none" | "source" | "target"} props.selecting
 * @param {(which: "source" | "target") => void} props.onToggle
 * @param {(which: "source" | "target", code: string) => void} props.onSelect
 * @param {() => void} props.onSwap
 */
export default function LanguageSelector({
  languages,
  sourceLanguage,
  targetLanguage,
  selecting,
  onToggle,
  onSelect,
  onSwap,
}) {
  const nameFor = (code) =>
    languages.find((language) => language.code === code)?.native ?? code;

  const options = languages.filter((language) =>
    selecting === "target" ? language.code !== "auto" : true,
  );

  const isActive = (code) =>
    (selecting === "source" && sourceLanguage === code) ||
    (selecting === "target" && targetLanguage === code);

  return (
    <>
      <View style={styles.row}>
        <TouchableOpacity
          style={styles.langButton}
          onPress={() => onToggle("source")}
          accessibilityRole="button"
          accessibilityLabel={`Source language: ${nameFor(sourceLanguage)}`}
        >
          <Text style={styles.langLabel}>FROM</Text>
          <Text style={styles.langText}>{nameFor(sourceLanguage)}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.swapButton}
          onPress={onSwap}
          accessibilityRole="button"
          accessibilityLabel="Swap source and target languages"
        >
          <Ionicons name="swap-horizontal" size={22} color={colors.primary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.langButton}
          onPress={() => onToggle("target")}
          accessibilityRole="button"
          accessibilityLabel={`Target language: ${nameFor(targetLanguage)}`}
        >
          <Text style={styles.langLabel}>TO</Text>
          <Text style={styles.langText}>{nameFor(targetLanguage)}</Text>
        </TouchableOpacity>
      </View>

      {selecting !== "none" ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.list}
        >
          {options.map((language) => {
            const active = isActive(language.code);
            return (
              <TouchableOpacity
                key={language.code}
                style={[styles.option, active && styles.optionActive]}
                onPress={() => onSelect(selecting, language.code)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={language.native}
              >
                <Text
                  style={[styles.optionText, active && styles.optionTextActive]}
                >
                  {language.native}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  langButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
  },
  langLabel: {
    fontSize: 11,
    color: colors.textFaint,
    marginBottom: spacing.xs,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  langText: {
    fontSize: 16,
    color: colors.textPrimary,
    fontWeight: "600",
  },
  swapButton: {
    padding: 10,
    borderRadius: 20,
    backgroundColor: colors.surfaceMuted,
  },
  list: {
    marginBottom: spacing.lg,
  },
  option: {
    paddingVertical: spacing.sm,
    paddingHorizontal: 14,
    marginRight: 6,
    backgroundColor: colors.surfaceMuted,
    borderRadius: 16,
    alignItems: "center",
  },
  optionActive: {
    backgroundColor: colors.primary,
  },
  optionText: {
    color: "#475569",
    fontSize: 13,
    fontWeight: "500",
  },
  optionTextActive: {
    color: colors.textInverse,
  },
});
