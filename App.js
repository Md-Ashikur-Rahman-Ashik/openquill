import { useCallback, useMemo, useRef, useState } from "react";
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
import CustomInstructionInput from "./src/components/CustomInstructionInput";
import DialectSelector from "./src/components/DialectSelector";
import ErrorBanner from "./src/components/ErrorBanner";
import Header from "./src/components/Header";
import HistoryDrawer from "./src/components/HistoryDrawer";
import LanguageSelector from "./src/components/LanguageSelector";
import LoadingIndicator from "./src/components/LoadingIndicator";
import ModeSelector from "./src/components/ModeSelector";
import PrimaryButton from "./src/components/PrimaryButton";
import PromptLibrary from "./src/components/PromptLibrary";
import ResultCard from "./src/components/ResultCard";
import TextInputCard from "./src/components/TextInputCard";
import ToolTabs from "./src/components/ToolTabs";
import {
  AUTO_DETECT,
  CUSTOM_MODE,
  DEFAULT_SOURCE_LANGUAGE,
  DEFAULT_TARGET_LANGUAGE,
  DIALECTS,
  ENGLISH_LANGUAGE,
  FEATURES,
  LANGUAGES,
  MAX_CUSTOM_INSTRUCTION_LENGTH,
  MODE_OPTIONS,
  MODES,
  TOOLS,
} from "./src/constants";
import { useAuth } from "./src/hooks/useAuth";
import { useCustomInstruction } from "./src/hooks/useCustomInstruction";
import { useDialectPreference } from "./src/hooks/useDialectPreference";
import { useHistory } from "./src/hooks/useHistory";
import { usePromptLibrary } from "./src/hooks/usePromptLibrary";
import { useTextToSpeech } from "./src/hooks/useTextToSpeech";
import { useTextTools } from "./src/hooks/useTextTools";
import SignInScreen from "./src/components/SignInScreen";
import { colors, spacing } from "./src/theme";
import { isCustomInstructionMissing } from "./src/utils/customInstruction";
import { countWords } from "./src/utils/wordCount";
import { getResultLabel } from "./src/utils/resultLabel";

const TOOLS_WITHOUT_MODES = [FEATURES.GRAMMAR, FEATURES.TRANSLATE];

// Tools whose output is English prose, so the dialect preference applies.
const DIALECT_TOOLS = [
  FEATURES.PARAPHRASE,
  FEATURES.SUMMARIZE,
  FEATURES.GRAMMAR,
];

const PRIMARY_BUTTON_LABELS = {
  [FEATURES.PARAPHRASE]: "PARAPHRASE",
  [FEATURES.SUMMARIZE]: "SUMMARIZE",
  [FEATURES.GRAMMAR]: "CHECK GRAMMAR",
  [FEATURES.TRANSLATE]: "TRANSLATE",
};

export default function App() {
  const {
    user,
    isAuthenticated,
    isLoading,
    isSigningIn,
    error,
    isConfigured,
    signIn,
    signOut,
  } = useAuth();

  if (isLoading) {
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
          error={error}
          isConfigured={isConfigured}
        />
      </View>
    );
  }

  // Keying by user id makes the whole session-scoped workspace remount on an
  // account change: in-flight AI requests are aborted, speech stops, and no
  // text, result, or drawer state can carry over between users.
  return (
    <Workspace
      key={user?.id ?? "signed-in"}
      user={user}
      authError={error}
      onSignOut={signOut}
    />
  );
}

function Workspace({ user, authError, onSignOut }) {
  const [userText, setUserText] = useState("");
  const [selectedMode, setSelectedMode] = useState(MODES[0]);
  const [activeTool, setActiveTool] = useState(FEATURES.PARAPHRASE);
  const [inputHeight, setInputHeight] = useState(80);
  const [selectingLang, setSelectingLang] = useState("none");
  const [sourceLanguage, setSourceLanguage] = useState(DEFAULT_SOURCE_LANGUAGE);
  const [targetLanguage, setTargetLanguage] = useState(DEFAULT_TARGET_LANGUAGE);

  const {
    dialect,
    setDialect,
    isHydrated: isDialectHydrated,
  } = useDialectPreference();

  const {
    instruction: customInstruction,
    setInstruction: setCustomInstruction,
    isHydrated: isInstructionHydrated,
  } = useCustomInstruction();

  const {
    prompts: savedPrompts,
    save: savePrompt,
    remove: removeSavedPrompt,
  } = usePromptLibrary();

  const { isSpeaking, speak, stop } = useTextToSpeech();

  const {
    entries: historyEntries,
    isLoading: isHistoryLoading,
    error: historyError,
    addEntry: addHistoryEntry,
    removeEntry: removeHistoryEntry,
    clearAll: clearHistory,
  } = useHistory(user?.id);

  // Snapshot of the request that produced the current result, so the success
  // callback can persist the exact input and settings that were sent.
  const requestContextRef = useRef(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const handleAiResult = useCallback(
    ({ feature, result: output, detectedLanguage: detected }) => {
      const context = requestContextRef.current;
      if (!context || !output) return;
      addHistoryEntry({
        tool: feature,
        mode: context.mode,
        sourceLanguage: context.sourceLanguage,
        targetLanguage: context.targetLanguage,
        detectedLanguage: detected || null,
        input: context.input,
        output,
      });
    },
    [addHistoryEntry],
  );

  const {
    result,
    error,
    isLoading,
    activeFeature,
    detectedLanguage,
    reset,
    restore,
    paraphrase,
    summarize,
    fixGrammar,
    translate,
  } = useTextTools({ onResult: handleAiResult });

  const wordCount = useMemo(() => countWords(userText), [userText]);
  const trimmedIsEmpty = userText.trim() === "";

  const isCustomMode = selectedMode === CUSTOM_MODE;
  const customInstructionMissing =
    isCustomMode && isCustomInstructionMissing(customInstruction);

  // Gate the first request until the preferences it actually reads are loaded,
  // so it cannot silently run on defaults or an empty custom instruction.
  const needsDialect =
    DIALECT_TOOLS.includes(activeTool) ||
    (activeTool === FEATURES.TRANSLATE && targetLanguage === ENGLISH_LANGUAGE);
  const needsCustomInstruction =
    isCustomMode &&
    (activeTool === FEATURES.PARAPHRASE || activeTool === FEATURES.SUMMARIZE);
  const preferencesHydrated =
    (!needsDialect || isDialectHydrated) &&
    (!needsCustomInstruction || isInstructionHydrated);

  // Prompt library actions. Applying a saved prompt only fills the field, so it
  // never fires a request or changes the selected tool/mode.
  const handleSavePrompt = useCallback(() => {
    savePrompt(customInstruction);
  }, [customInstruction, savePrompt]);

  const handleSelectPrompt = useCallback(
    (text) => {
      setCustomInstruction(text);
    },
    [setCustomInstruction],
  );

  const handleRemovePrompt = useCallback(
    (text) => {
      removeSavedPrompt(text);
    },
    [removeSavedPrompt],
  );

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

  const handleOpenHistory = useCallback(() => setIsHistoryOpen(true), []);

  const handleCloseHistory = useCallback(() => setIsHistoryOpen(false), []);

  const handleRestoreHistory = useCallback(
    (entry) => {
      stop();
      Keyboard.dismiss();
      setUserText(entry.input ?? "");
      setInputHeight(80);
      setActiveTool(entry.tool);
      setSelectingLang("none");
      if (entry.mode) setSelectedMode(entry.mode);
      if (entry.tool === FEATURES.TRANSLATE) {
        if (entry.sourceLanguage) setSourceLanguage(entry.sourceLanguage);
        if (entry.targetLanguage) setTargetLanguage(entry.targetLanguage);
      }
      restore({
        result: entry.output ?? "",
        feature: entry.tool,
        detectedLanguage: entry.detectedLanguage ?? "",
      });
      setIsHistoryOpen(false);
    },
    [restore, stop],
  );

  const handleSubmit = useCallback(() => {
    if (!preferencesHydrated) return;
    Keyboard.dismiss();
    // Record what is being sent before dispatching, for history persistence.
    requestContextRef.current = {
      tool: activeTool,
      input: userText,
      mode: TOOLS_WITHOUT_MODES.includes(activeTool) ? null : selectedMode,
      sourceLanguage: activeTool === FEATURES.TRANSLATE ? sourceLanguage : null,
      targetLanguage: activeTool === FEATURES.TRANSLATE ? targetLanguage : null,
    };
    if (activeTool === FEATURES.PARAPHRASE)
      paraphrase(userText, selectedMode, dialect, customInstruction);
    else if (activeTool === FEATURES.SUMMARIZE)
      summarize(userText, selectedMode, dialect, customInstruction);
    else if (activeTool === FEATURES.GRAMMAR) fixGrammar(userText, dialect);
    else if (activeTool === FEATURES.TRANSLATE)
      translate({
        text: userText,
        sourceLanguage,
        targetLanguage,
        dialect: targetLanguage === ENGLISH_LANGUAGE ? dialect : undefined,
      });
  }, [
    activeTool,
    customInstruction,
    dialect,
    fixGrammar,
    paraphrase,
    preferencesHydrated,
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

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <StatusBar style="dark" />

      <Header
        title="OpenQuill"
        subtitle="AI Paraphraser & Summarizer"
        onOpenHistory={handleOpenHistory}
      />

      <AccountBar user={user} onSignOut={onSignOut} />

      <ErrorBanner message={authError} />

      <ToolTabs
        tools={TOOLS}
        activeKey={activeTool}
        onSelect={handleToolSelect}
      />

      {!TOOLS_WITHOUT_MODES.includes(activeTool) ? (
        <ModeSelector
          modes={MODE_OPTIONS}
          selectedMode={selectedMode}
          onSelect={setSelectedMode}
        />
      ) : null}

      {isCustomMode ? (
        <CustomInstructionInput
          value={customInstruction}
          onChangeText={setCustomInstruction}
          maxLength={MAX_CUSTOM_INSTRUCTION_LENGTH}
        />
      ) : null}

      {isCustomMode ? (
        <PromptLibrary
          prompts={savedPrompts}
          current={customInstruction}
          onSave={handleSavePrompt}
          onSelect={handleSelectPrompt}
          onRemove={handleRemovePrompt}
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

      {DIALECT_TOOLS.includes(activeTool) ||
      (activeTool === FEATURES.TRANSLATE &&
        targetLanguage === ENGLISH_LANGUAGE) ? (
        <DialectSelector
          dialects={DIALECTS}
          selectedDialect={dialect}
          onSelect={setDialect}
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
        disabled={
          trimmedIsEmpty || customInstructionMissing || !preferencesHydrated
        }
        loading={isLoading}
      />

      <HistoryDrawer
        visible={isHistoryOpen}
        items={historyEntries}
        isLoading={isHistoryLoading}
        error={historyError}
        onClose={handleCloseHistory}
        onSelect={handleRestoreHistory}
        onDelete={removeHistoryEntry}
        onClearAll={clearHistory}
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
