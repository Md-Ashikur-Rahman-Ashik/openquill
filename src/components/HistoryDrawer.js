import { useCallback, useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  Alert,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

import { colors, radii, spacing, typography } from "../theme";
import {
  formatHistoryTime,
  groupHistoryByDay,
  historyToolLabel,
  summarizeHistoryInput,
} from "../utils/historyFormat";
import ErrorBanner from "./ErrorBanner";
import LoadingIndicator from "./LoadingIndicator";

const MAX_PANEL_WIDTH = 320;
const SLIDE_DURATION_MS = 220;

/**
 * Left-hand drawer listing the user's saved results, newest first. Opening an
 * entry calls `onSelect`; the trash icon deletes it. Shaped after the history
 * panels in AI chat apps.
 *
 * @param {object} props
 * @param {boolean} props.visible
 * @param {Array<object>} props.items
 * @param {boolean} props.isLoading
 * @param {string} props.error
 * @param {() => void} props.onClose
 * @param {(entry: object) => void} props.onSelect
 * @param {(id: string) => void} props.onDelete
 * @param {() => void} props.onClearAll
 */
export default function HistoryDrawer({
  visible,
  items,
  isLoading,
  error,
  onClose,
  onSelect,
  onDelete,
  onClearAll,
}) {
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(MAX_PANEL_WIDTH, width * 0.82);

  // Lazy state (not a ref) so the animated value can be read during render
  // without tripping the React Compiler's ref rules.
  const [slide] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) {
      slide.setValue(0);
      return undefined;
    }
    // Timers keep firing after the test ends and trigger act() warnings; snap
    // the panel into place under Jest and animate only in the real app.
    if (process.env.NODE_ENV === "test") {
      slide.setValue(1);
      return undefined;
    }
    const animation = Animated.timing(slide, {
      toValue: 1,
      duration: SLIDE_DURATION_MS,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [slide, visible]);

  const translateX = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [-panelWidth, 0],
  });

  const handleClearAll = useCallback(() => {
    Alert.alert(
      "Clear history?",
      "This permanently deletes all of your saved results.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Clear all", style: "destructive", onPress: onClearAll },
      ],
    );
  }, [onClearAll]);

  const groups = groupHistoryByDay(items);
  const isEmpty = !isLoading && groups.length === 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close history"
        />

        <Animated.View
          style={[
            styles.panel,
            { width: panelWidth, transform: [{ translateX }] },
          ]}
        >
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              History
            </Text>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close history"
            >
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {items.length > 0 ? (
            <TouchableOpacity
              style={styles.clearAll}
              onPress={handleClearAll}
              accessibilityRole="button"
              accessibilityLabel="Clear all history"
            >
              <Ionicons name="trash-outline" size={16} color={colors.danger} />
              <Text style={styles.clearAllText}>Clear all</Text>
            </TouchableOpacity>
          ) : null}

          <ErrorBanner message={error} />

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
          >
            {isLoading && items.length === 0 ? (
              <LoadingIndicator label="Loading your history..." />
            ) : null}

            {isEmpty ? (
              <Text style={styles.empty}>
                No saved results yet. Your paraphrases, summaries, grammar
                fixes, and translations will appear here.
              </Text>
            ) : null}

            {groups.map((group) => (
              <View key={group.title} style={styles.group}>
                <Text style={styles.groupTitle}>{group.title}</Text>
                {group.data.map((entry) => (
                  <HistoryItem
                    key={entry.id}
                    entry={entry}
                    onSelect={onSelect}
                    onDelete={onDelete}
                  />
                ))}
              </View>
            ))}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

function HistoryItem({ entry, onSelect, onDelete }) {
  const preview = summarizeHistoryInput(entry.input);

  return (
    <TouchableOpacity
      style={styles.item}
      onPress={() => onSelect(entry)}
      accessibilityRole="button"
      accessibilityLabel={`Open ${historyToolLabel(entry.tool)} result: ${preview}`}
    >
      <View style={styles.itemBody}>
        <View style={styles.itemMeta}>
          <Text style={styles.itemTool}>{historyToolLabel(entry.tool)}</Text>
          <Text style={styles.itemTime}>
            {formatHistoryTime(entry.createdAt)}
          </Text>
        </View>
        <Text style={styles.itemPreview} numberOfLines={2}>
          {preview}
        </Text>
      </View>

      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => onDelete(entry.id)}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${historyToolLabel(entry.tool)} result: ${preview}`}
      >
        <Ionicons name="trash-outline" size={18} color={colors.danger} />
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
  },
  panel: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    shadowColor: "#000",
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  title: {
    fontSize: typography.subtitle,
    fontWeight: "bold",
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.textMuted,
  },
  headerButton: {
    padding: spacing.xs,
  },
  clearAll: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.dangerSurface,
    marginBottom: spacing.md,
  },
  clearAllText: {
    marginLeft: spacing.xs,
    color: colors.dangerText,
    fontSize: typography.caption,
    fontWeight: "600",
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: spacing.xl,
  },
  group: {
    marginBottom: spacing.lg,
  },
  groupTitle: {
    fontSize: typography.caption,
    fontWeight: "700",
    color: colors.textFaint,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  itemBody: {
    flex: 1,
  },
  itemMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.xs,
  },
  itemTool: {
    color: colors.primary,
    fontSize: typography.caption,
    fontWeight: "700",
  },
  itemTime: {
    color: colors.textFaint,
    fontSize: typography.caption,
  },
  itemPreview: {
    color: colors.textBody,
    fontSize: 14,
    lineHeight: 19,
  },
  deleteButton: {
    padding: spacing.sm,
    marginLeft: spacing.xs,
  },
  empty: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    marginTop: spacing.xl,
  },
});
