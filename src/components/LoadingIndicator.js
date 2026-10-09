import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { colors, spacing } from "../theme";

export default function LoadingIndicator({
  label = "OpenQuill is thinking...",
}) {
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={colors.accent} />
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "column",
    alignItems: "center",
    marginVertical: spacing.xl,
  },
  text: {
    marginTop: 10,
    color: colors.accent,
    fontWeight: "600",
    fontSize: 14,
  },
});
