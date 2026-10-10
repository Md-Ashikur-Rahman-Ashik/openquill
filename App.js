import { useCallback, useMemo, useState } from "react";
import {
  Keyboard,
  Platform,
  ScrollView,
  StatusBar as NativeStatusBar,
  StyleSheet,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";

import AccountBar from "./src/components/AccountBar";
import ErrorBanner from "./src/components/ErrorBanner";
import Header from "./src/components/Header";
import LanguageSelector from "./src/components/LanguageSelector";
import LoadingIndicator from "./src/components/LoadingIndicator";
import ModeSelector from "./src/components/ModeSelector";
import PrimaryButton from "./src/components/PrimaryButton";
import ResultCard from "./src/components/ResultCard";
import TextInputCard from "./src/components/TextInputCard";
import ToolTabs from "./src/components/ToolTabs";
import {
  AUTO_DETECT,
  DEFAULT_SOURCE_LANGUAGE,
  DEFAULT_TARGET_LANGUAGE,
  FEATURES,
  LANGUAGES,
  MODES,
  TOOLS,
} from "./src/constants";
import { useAuth } from "./src/hooks/useAuth";
import { useTextToSpeech } from "./src/hooks/useTextToSpeech";
import { useTextTools } from "./src/hooks/useTextTools";
import SignInScreen from "./src/components/SignInScreen";
import { colors, spacing } from "./src/theme";
import { countWords } from "./src/utils/wordCount";
import { getResultLabel } from "./src/utils/resultLabel";

const TOOLS_WITHOUT_MODES = [FEATURES.GRAMMAR, FEATURES.TRANSLATE];

const PRIMARY_BUTTON_LABELS = {
  [FEATURES.PARAPHRASE]: "PARAPHRASE",
  [FEATURES.SUMMARIZE]: "SUMMARIZE",
  [FEATURES.GRAMMAR]: "CHECK GRAMMAR",
  [FEATURES.TRANSLATE]: "TRANSLATE",
};

export default function App() {
  const [userText, setUserText] = useState("");
  const [selectedMode, setSelectedMode] = useState(MODES[0]);
  const [activeTool, setActiveTool] = useState(FEATURES.PARAPHRASE);
  const [inputHeight, setInputHeight] = useState(80);
  const [selectingLang, setSelectingLang] = useState("none");
  const [sourceLanguage, setSourceLanguage] = useState(DEFAULT_SOURCE_LANGUAGE);
  const [targetLanguage, setTargetLanguage] = useState(DEFAULT_TARGET_LANGUAGE);

  const {
    result,
    error,
    isLoading,
    activeFeature,
    detectedLanguage,
    reset,
    paraphrase,
    summarize,
    fixGrammar,
    translate,
  } = useTextTools();

  const { isSpeaking, speak, stop } = useTextToSpeech();

  const {
    user,
    isAuthenticated,
    isLoading: isAuthLoading,
    isSigningIn,
    error: authError,
    isConfigured: isAuthConfigured,
    signIn,
    signOut,
  } = useAuth();

  const wordCount = useMemo(() => countWords(userText), [userText]);
  const trimmedIsEmpty = userText.trim() === "";

  const handleClear = useCallback(() => {
    stop();
    reset();
    setUserText("");
    setInputHeight(80);
    Keyboard.dismiss();
  }, [reset, stop]);

  const handleToolSelect = useCallback(
    (toolKey) => {
      stop();
      reset();
      setActiveTool(toolKey);
      setSelectingLang("none");
    },
    [reset, stop],
  );

  const handleLanguageSelect = useCallback((which, code) => {
    if (which === "source") setSourceLanguage(code);
    else setTargetLanguage(code);
    setSelectingLang("none");
  }, []);

  const handleSwapLanguages = useCallback(() => {
    if (sourceLanguage === AUTO_DETECT) {
      // There is no concrete source language to swap back, so default the new
      // source to the old target and target to English.
      setSourceLanguage(targetLanguage);
      setTargetLanguage("en");
      return;
    }
    setSourceLanguage(targetLanguage);
    setTargetLanguage(sourceLanguage);
  }, [sourceLanguage, targetLanguage]);

  const handleSpeakToggle = useCallback(() => {
    if (isSpeaking) stop();
    else speak(result);
  }, [isSpeaking, result, speak, stop]);

  const handleSubmit = useCallback(() => {
    Keyboard.dismiss();
    if (activeTool === FEATURES.PARAPHRASE) paraphrase(userText, selectedMode);
    else if (activeTool === FEATURES.SUMMARIZE)
      summarize(userText, selectedMode);
    else if (activeTool === FEATURES.GRAMMAR) fixGrammar(userText);
    else if (activeTool === FEATURES.TRANSLATE)
      translate({ text: userText, sourceLanguage, targetLanguage });
  }, [
    activeTool,
    fixGrammar,
    paraphrase,
    selectedMode,
    sourceLanguage,
    summarize,
    targetLanguage,
    translate,
    userText,
  ]);

  const resultLabel = getResultLabel({
    activeFeature,
    mode: selectedMode,
    sourceLanguage,
    targetLanguage,
    detectedLanguage,
  });

  // The app is gated on authentication: nothing below renders until a Google
  // session exists.
  if (isAuthLoading) {
    return (
      <View style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.centered}>
          <LoadingIndicator label="Checking your session..." />
        </View>
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <View style={styles.container}>
        <StatusBar style="dark" />
        <SignInScreen
          onSignIn={signIn}
          isSigningIn={isSigningIn}
          error={authError}
          isConfigured={isAuthConfigured}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <StatusBar style="dark" />

      <Header title="OpenQuill" subtitle="AI Paraphraser & Summarizer" />

      <AccountBar user={user} onSignOut={signOut} />

      <ErrorBanner message={authError} />

      <ToolTabs
        tools={TOOLS}
        activeKey={activeTool}
        onSelect={handleToolSelect}
      />

      {!TOOLS_WITHOUT_MODES.includes(activeTool) ? (
        <ModeSelector
          modes={MODES}
          selectedMode={selectedMode}
          onSelect={setSelectedMode}
        />
      ) : null}

      {activeTool === FEATURES.TRANSLATE ? (
        <LanguageSelector
          languages={LANGUAGES}
          sourceLanguage={sourceLanguage}
          targetLanguage={targetLanguage}
          selecting={selectingLang}
          onToggle={(which) =>
            setSelectingLang((current) => (current === which ? "none" : which))
          }
          onSelect={handleLanguageSelect}
          onSwap={handleSwapLanguages}
        />
      ) : null}

      <TextInputCard
        value={userText}
        onChangeText={setUserText}
        onContentSizeChange={(event) =>
          setInputHeight(event.nativeEvent.contentSize.height)
        }
        height={inputHeight}
        wordCount={wordCount}
      />

      {isLoading ? <LoadingIndicator /> : null}

      <ErrorBanner message={error} />

      {result !== "" ? (
        <ResultCard
          label={resultLabel}
          result={result}
          isSpeaking={isSpeaking}
          onSpeakToggle={handleSpeakToggle}
          onClear={handleClear}
        />
      ) : null}

      <PrimaryButton
        label={PRIMARY_BUTTON_LABELS[activeTool]}
        onPress={handleSubmit}
        disabled={trimmedIsEmpty}
        loading={isLoading}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop:
      Platform.OS === "android" ? (NativeStatusBar.currentHeight ?? 0) : 0,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
  },
});
