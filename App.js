import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Keyboard,
  Share,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import * as Speech from "expo-speech";

export default function App() {
  const [userText, setUserText] = useState("");
  const [selectedMode, setSelectedMode] = useState("Simple");
  const [result, setResult] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeFeature, setActiveFeature] = useState("");
  const [copied, setCopied] = useState(false);
  const [inputHeight, setInputHeight] = useState(80);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState(null);
  const copyTimeoutRef = useRef(null);
  const [activeTool, setActiveTool] = useState("paraphrase");

  const [sourceLanguage, setSourceLanguage] = useState("auto");
  const [targetLanguage, setTargetLanguage] = useState("es");
  const [detectedLanguage, setDetectedLanguage] = useState("");
  const [selectingLang, setSelectingLang] = useState("none");

  const tools = [
    { key: "paraphrase", label: "Paraphraser" },
    { key: "summarize", label: "Summarizer" },
    { key: "grammar", label: "Grammar" },
    { key: "translator", label: "Translator" },
  ];

  const modes = ["Simple", "Formal", "Creative", "Academic"];

  const languageOptions = [
    { code: "auto", name: "Detect Language", native: "Detect Language" },
    { code: "en", name: "English", native: "English" },
    { code: "es", name: "Spanish", native: "Español" },
    { code: "fr", name: "French", native: "Français" },
    { code: "de", name: "German", native: "Deutsch" },
    { code: "ar", name: "Arabic", native: "العربية" },
    { code: "bn", name: "Bengali", native: "বাংলা" },
    { code: "hi", name: "Hindi", native: "हिन्दी" },
    { code: "zh", name: "Chinese", native: "中文" },
    { code: "ja", name: "Japanese", native: "日本語" },
    { code: "pt", name: "Portuguese", native: "Português" },
    { code: "ru", name: "Russian", native: "Русский" },
  ];

  const wordCount =
    userText.trim() === "" ? 0 : userText.trim().split(/\s+/).length;

  const getLangName = (code) =>
    languageOptions.find((l) => l.code === code)?.native || code;

  useEffect(() => {
    const initTTS = async () => {
      try {
        const voices = await Speech.getAvailableVoicesAsync();
        const englishVoices = voices.filter(
          (v) => v.language && v.language.toLowerCase().startsWith("en"),
        );
        if (englishVoices.length === 0) return;

        const maleHints = [
          "male",
          "man",
          "david",
          "daniel",
          "fred",
          "mark",
          "paul",
          "tom",
          "john",
          "james",
        ];
        let bestVoice = englishVoices.find((v) =>
          maleHints.some((hint) => v.name.toLowerCase().includes(hint)),
        );
        if (!bestVoice) {
          bestVoice = englishVoices[englishVoices.length - 1];
        }
        setSelectedVoice(bestVoice);
      } catch (err) {
        console.log("Voice init error:", err);
      }
    };
    initTTS();
  }, []);

  const callGemini = async (prompt) => {
    const API_KEY = "YOUR_GEMINI_API_KEY_HERE";

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=${API_KEY}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      },
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Server error ${response.status}: ${errorText}`);
    }

    const data = await response.json();

    if (data.error) {
      throw new Error(data.error.message);
    }

    if (
      !data.candidates ||
      !data.candidates[0] ||
      !data.candidates[0].content ||
      !data.candidates[0].content.parts ||
      !data.candidates[0].content.parts[0]
    ) {
      throw new Error("Unexpected response from AI. Please try again.");
    }

    return data.candidates[0].content.parts[0].text;
  };

  const paraphraseText = async () => {
    if (userText.trim() === "") {
      alert("Please type something first!");
      return;
    }

    Keyboard.dismiss();
    setIsLoading(true);
    setError("");
    setResult("");
    setActiveFeature("paraphrase");

    try {
      const prompt = `You are an expert-level linguist and editorial assistant. Your objective is to rephrase the provided text into a <mode>${selectedMode.toLowerCase()}</mode> style.

STRICT DIRECTIVES:
1. Semantic Fidelity: Preserve the exact original meaning, intent, and nuances. Do not add new information, assumptions, or omit existing details.
2. Mode Adherence: Apply the stylistic constraints of the specified mode strictly. (e.g., If 'formal', elevate syntax and remove contractions. If 'casual', use conversational tone. If 'concise', eliminate all fluff and reduce word count).
3. Structural Integrity: Maintain the exact original format. If the input contains markdown, bullet points, line breaks, or paragraphs, the output must reflect the identical structure.
4. Entity Preservation: Never translate, transliterate, or alter proper nouns, brand names, technical jargon, URLs, or code snippets.
5. Fluency & Anti-Hallucination: Ensure the output reads like a native human wrote it. Avoid robotic phrasing, repetitive sentence structures, and cliché AI transitions (e.g., "Furthermore," "In conclusion," "It is important to note," "Delve").
6. Zero-Fill Output: Return strictly the paraphrased text. Absolutely no introductions, explanations, apologies, or markdown quotation wrappers.

<input_text>
 ${userText}
</input_text>`;
      const output = await callGemini(prompt);
      setResult(output);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const summarizeText = async () => {
    if (userText.trim() === "") {
      alert("Please type something first!");
      return;
    }

    Keyboard.dismiss();
    setIsLoading(true);
    setError("");
    setResult("");
    setActiveFeature("summarize");

    try {
      let styleInstruction = "";
      if (selectedMode === "Simple")
        styleInstruction =
          "Use plain, everyday language. Short sentences. No jargon. If a technical term is essential, briefly explain it in parentheses.";
      else if (selectedMode === "Formal")
        styleInstruction =
          "Use professional, polished language suitable for business or official contexts. Objective tone. Complete sentences with proper grammar.";
      else if (selectedMode === "Creative")
        styleInstruction =
          "Write as engaging narrative prose. Use vivid, precise language. Flow like a well-crafted article while keeping every fact accurate. Never use bullet points — always prose.";
      else if (selectedMode === "Academic")
        styleInstruction =
          "Use precise scholarly language. Maintain technical accuracy. Structured, analytical presentation suitable for research or academic contexts.";

      const prompt = `You are a precision summarization engine. Summarize the text below.

HARD RULES:
- Output ONLY the summary. No intro, no outro, no meta-text, no "Here is the summary."
- Do NOT invent, infer, assume, or add any information not present in the source.
- Do NOT lose specific facts: names, numbers, dates, percentages, direct quotes, proper nouns, or definitive claims.
- Do NOT neutralize or reinterpret the original's stance, opinion, or bias — preserve it accurately.
- Do NOT use phrases like "The text discusses," "The author mentions," or "This summary shows."

SUMMARIZATION PRINCIPLES:
- Preserve the original logical sequence.
- Compress redundancy, filler, and tangents without losing substance.
- If the source contains steps, numbered items, or a sequence, preserve that structure.
- If the source contains a direct quote that carries weight, keep it.

LENGTH:
- Target roughly 15-25% of the original length.
- Minimum 2 sentences regardless of input size.
- Maximum 4 paragraphs.

FORMAT:
- 1-2 paragraphs for short inputs, 2-4 for longer inputs.
- Use bullet points ONLY if the source contains 3 or more distinct topics or items — otherwise use prose.
- Keep paragraphs tight: 1-3 sentences each.
- For mobile readability, avoid walls of text.

 ${styleInstruction}

---
 ${userText}`;

      const output = await callGemini(prompt);
      setResult(output);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const checkGrammar = async () => {
    if (userText.trim() === "") {
      alert("Please type something first!");
      return;
    }

    Keyboard.dismiss();
    setIsLoading(true);
    setError("");
    setResult("");
    setActiveFeature("grammar");

    try {
      const prompt = `Fix all grammar, spelling, and punctuation errors in the following text. Return ONLY the corrected text. Do not add explanations, introductions, or labels:\n\n${userText}`;
      const output = await callGemini(prompt);
      setResult(output);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const translateText = async () => {
    if (userText.trim() === "") {
      alert("Please type something first!");
      return;
    }

    Keyboard.dismiss();
    setIsLoading(true);
    setError("");
    setResult("");
    setActiveFeature("translate");

    try {
      const targetName =
        languageOptions.find((l) => l.code === targetLanguage)?.name ||
        targetLanguage;
      const sourceName = languageOptions.find(
        (l) => l.code === sourceLanguage,
      )?.name;

      let prompt = "";
      if (sourceLanguage === "auto") {
        prompt = `Translate the following text to ${targetName}. Auto-detect the source language. Format your response exactly like this (including the markers):

<<<SOURCE>>>
[detected source language name]
<<<TRANSLATION>>>
[translated text]

Text to translate:
${userText}`;
      } else {
        prompt = `Translate the following text from ${sourceName} to ${targetName}. Only return the translated text, no explanations:\n\n${userText}`;
      }

      const output = await callGemini(prompt);

      if (sourceLanguage === "auto") {
        const sourceMatch = output.match(
          /<<<SOURCE>>>\n([\s\S]*?)\n<<<TRANSLATION>>>/,
        );
        const transMatch = output.match(/<<<TRANSLATION>>>\n([\s\S]*)/);

        if (sourceMatch && transMatch) {
          setDetectedLanguage(sourceMatch[1].trim());
          setResult(transMatch[1].trim());
        } else {
          setDetectedLanguage("Auto-detected");
          setResult(output);
        }
      } else {
        setDetectedLanguage(sourceName);
        setResult(output);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const swapLanguages = () => {
    if (sourceLanguage === "auto") {
      setSourceLanguage(targetLanguage);
      setTargetLanguage("en");
    } else {
      const temp = sourceLanguage;
      setSourceLanguage(targetLanguage);
      setTargetLanguage(temp);
    }
    setDetectedLanguage("");
  };

  const copyToClipboard = async () => {
    if (result === "") {
      alert("There is nothing to copy yet!");
      return;
    }

    await Clipboard.setStringAsync(result);
    setCopied(true);

    if (copyTimeoutRef.current) {
      clearTimeout(copyTimeoutRef.current);
    }
    copyTimeoutRef.current = setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  const speakResult = () => {
    if (result === "") {
      alert("Nothing to speak yet!");
      return;
    }

    Speech.stop();
    setIsSpeaking(true);

    Speech.speak(result, {
      language: "en",
      pitch: 0.95,
      rate: 0.88,
      voice: selectedVoice ? selectedVoice.name : undefined,
      onDone: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const getResultLabel = () => {
    if (activeFeature === "paraphrase") return "Paraphrased:";
    if (activeFeature === "summarize") return `${selectedMode} Summary:`;
    if (activeFeature === "translate") {
      const from =
        sourceLanguage === "auto" && detectedLanguage
          ? detectedLanguage
          : getLangName(sourceLanguage);
      const to = getLangName(targetLanguage);
      return `Translated (${from} → ${to}):`;
    }
    if (activeFeature === "grammar") return "Corrected:";
    return "Result:";
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>OpenQuill</Text>
        <Text style={styles.headerSubtitle}>AI Paraphraser & Summarizer</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.toolTabsContainer}
      >
        {tools.map((tool) => (
          <TouchableOpacity
            key={tool.key}
            style={[
              styles.toolTab,
              activeTool === tool.key && styles.toolTabActive,
            ]}
            onPress={() => {
              setActiveTool(tool.key);
              setResult("");
              setError("");
              setCopied(false);
              setSelectingLang("none");
            }}
          >
            <Text
              style={[
                styles.toolTabText,
                activeTool === tool.key && styles.toolTabTextActive,
              ]}
            >
              {tool.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {activeTool !== "grammar" && activeTool !== "translator" && (
        <>
          <Text style={styles.label}>Select Mode:</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.modeScroll}
          >
            {modes.map((mode) => (
              <TouchableOpacity
                key={mode}
                style={styles.modeTab}
                onPress={() => setSelectedMode(mode)}
              >
                <Text
                  style={[
                    styles.modeTabText,
                    selectedMode === mode && styles.modeTabTextActive,
                  ]}
                >
                  {mode}
                </Text>
                {selectedMode === mode && (
                  <View style={styles.modeTabUnderline} />
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </>
      )}

      {activeTool === "translator" && (
        <>
          <View style={styles.langSwapRow}>
            <TouchableOpacity
              style={styles.langButton}
              onPress={() =>
                setSelectingLang(selectingLang === "source" ? "none" : "source")
              }
            >
              <Text style={styles.langButtonLabel}>FROM</Text>
              <Text style={styles.langButtonText}>
                {getLangName(sourceLanguage)}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.swapButton} onPress={swapLanguages}>
              <Ionicons name="swap-horizontal" size={22} color="#10b981" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.langButton}
              onPress={() =>
                setSelectingLang(selectingLang === "target" ? "none" : "target")
              }
            >
              <Text style={styles.langButtonLabel}>TO</Text>
              <Text style={styles.langButtonText}>
                {getLangName(targetLanguage)}
              </Text>
            </TouchableOpacity>
          </View>

          {selectingLang !== "none" && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.langListScroll}
            >
              {languageOptions
                .filter((l) =>
                  selectingLang === "target" ? l.code !== "auto" : true,
                )
                .map((lang) => (
                  <TouchableOpacity
                    key={lang.code}
                    style={[
                      styles.langOption,
                      ((selectingLang === "source" &&
                        sourceLanguage === lang.code) ||
                        (selectingLang === "target" &&
                          targetLanguage === lang.code)) &&
                        styles.langOptionActive,
                    ]}
                    onPress={() => {
                      if (selectingLang === "source")
                        setSourceLanguage(lang.code);
                      else setTargetLanguage(lang.code);
                      setSelectingLang("none");
                    }}
                  >
                    <Text
                      style={[
                        styles.langOptionText,
                        ((selectingLang === "source" &&
                          sourceLanguage === lang.code) ||
                          (selectingLang === "target" &&
                            targetLanguage === lang.code)) &&
                          styles.langOptionTextActive,
                      ]}
                    >
                      {lang.native}
                    </Text>
                  </TouchableOpacity>
                ))}
            </ScrollView>
          )}
        </>
      )}

      <View style={styles.card}>
        <TextInput
          style={[styles.input, { height: Math.max(80, inputHeight) }]}
          placeholder="Type your text here"
          placeholderTextColor="#94a3b8"
          multiline={true}
          value={userText}
          onChangeText={setUserText}
          onContentSizeChange={(event) => {
            setInputHeight(event.nativeEvent.contentSize.height);
          }}
          scrollEnabled={false}
        />
        <Text style={styles.wordCount}>{wordCount} words</Text>
      </View>

      {isLoading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>OpenQuill is thinking...</Text>
        </View>
      )}

      {error !== "" && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {result !== "" && (
        <View style={styles.card}>
          <Text style={styles.resultLabel}>{getResultLabel()}</Text>
          <Text style={styles.resultText}>{result}</Text>

          <View style={styles.actionBar}>
            <TouchableOpacity
              style={styles.actionBarButton}
              onPress={copyToClipboard}
            >
              <Ionicons name="copy-outline" size={20} color="#10b981" />
              <Text style={styles.actionBarText}>Copy</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBarButton}
              onPress={async () => {
                try {
                  await Share.share({ message: result });
                } catch (err) {
                  alert(err.message);
                }
              }}
            >
              <Ionicons name="share-outline" size={20} color="#10b981" />
              <Text style={styles.actionBarText}>Share</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBarButton}
              onPress={
                isSpeaking
                  ? () => {
                      Speech.stop();
                      setIsSpeaking(false);
                    }
                  : speakResult
              }
            >
              <Ionicons
                name={
                  isSpeaking ? "stop-circle-outline" : "volume-high-outline"
                }
                size={20}
                color={isSpeaking ? "#ef4444" : "#10b981"}
              />
              <Text
                style={[
                  styles.actionBarText,
                  isSpeaking && { color: "#ef4444" },
                ]}
              >
                {isSpeaking ? "Stop" : "Speak"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBarButton}
              onPress={() => {
                setUserText("");
                setResult("");
                setError("");
                setCopied(false);
                setDetectedLanguage("");
                setInputHeight(80);
                Keyboard.dismiss();
              }}
            >
              <Ionicons name="trash-outline" size={20} color="#ef4444" />
              <Text style={[styles.actionBarText, { color: "#ef4444" }]}>
                Clear
              </Text>
            </TouchableOpacity>
          </View>

          {copied && (
            <Text style={styles.copiedFeedback}>Copied to clipboard</Text>
          )}
        </View>
      )}

      <TouchableOpacity
        style={[
          styles.primaryButton,
          (isLoading || userText.trim() === "") && styles.primaryButtonDisabled,
        ]}
        onPress={() => {
          if (activeTool === "paraphrase") paraphraseText();
          else if (activeTool === "summarize") summarizeText();
          else if (activeTool === "grammar") checkGrammar();
          else if (activeTool === "translator") translateText();
        }}
        disabled={isLoading || userText.trim() === ""}
      >
        {isLoading ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={styles.primaryButtonText}>
            {activeTool === "paraphrase" && "PARAPHRASE"}
            {activeTool === "summarize" && "SUMMARIZE"}
            {activeTool === "grammar" && "CHECK GRAMMAR"}
            {activeTool === "translator" && "TRANSLATE"}
          </Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  header: {
    alignItems: "center",
    marginBottom: 16,
    marginTop: 10,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#0f172a",
  },
  headerSubtitle: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
  },
  toolTabsContainer: {
    flexDirection: "row",
    paddingBottom: 8,
    marginBottom: 12,
  },
  toolTab: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginRight: 8,
    borderRadius: 20,
    backgroundColor: "#e2e8f0",
  },
  toolTabActive: {
    backgroundColor: "#10b981",
  },
  toolTabText: {
    color: "#475569",
    fontWeight: "600",
    fontSize: 13,
  },
  toolTabTextActive: {
    color: "#fff",
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
    color: "#334155",
  },
  modeScroll: {
    marginBottom: 16,
  },
  modeTab: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    marginRight: 4,
    alignItems: "center",
  },
  modeTabText: {
    color: "#64748b",
    fontSize: 14,
    fontWeight: "500",
  },
  modeTabTextActive: {
    color: "#10b981",
    fontWeight: "bold",
  },
  modeTabUnderline: {
    marginTop: 4,
    height: 2,
    width: "60%",
    backgroundColor: "#10b981",
    borderRadius: 1,
  },

  langSwapRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  langButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
  },
  langButtonLabel: {
    fontSize: 11,
    color: "#94a3b8",
    marginBottom: 4,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  langButtonText: {
    fontSize: 16,
    color: "#0f172a",
    fontWeight: "600",
  },
  swapButton: {
    padding: 10,
    borderRadius: 20,
    backgroundColor: "#f1f5f9",
  },
  langListScroll: {
    marginBottom: 16,
  },
  langOption: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    marginRight: 6,
    backgroundColor: "#f1f5f9",
    borderRadius: 16,
    alignItems: "center",
  },
  langOptionActive: {
    backgroundColor: "#10b981",
  },
  langOptionText: {
    color: "#475569",
    fontSize: 13,
    fontWeight: "500",
  },
  langOptionTextActive: {
    color: "#fff",
  },

  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  input: {
    fontSize: 15,
    color: "#1e293b",
    lineHeight: 22,
    textAlignVertical: "top",
    minHeight: 80,
  },
  wordCount: {
    textAlign: "right",
    color: "#94a3b8",
    fontSize: 12,
    marginTop: 8,
  },
  primaryButton: {
    backgroundColor: "#10b981",
    paddingVertical: 16,
    borderRadius: 28,
    alignItems: "center",
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  primaryButtonDisabled: {
    backgroundColor: "#a7f3d0",
    shadowOpacity: 0,
    elevation: 0,
  },
  primaryButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 15,
    letterSpacing: 0.8,
  },
  resultLabel: {
    fontWeight: "bold",
    color: "#0f172a",
    fontSize: 13,
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  resultText: {
    color: "#1e293b",
    lineHeight: 24,
    fontSize: 15,
  },
  actionBar: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  actionBarButton: {
    alignItems: "center",
    paddingVertical: 4,
  },
  actionBarText: {
    color: "#10b981",
    fontSize: 11,
    marginTop: 4,
    fontWeight: "600",
  },
  copiedFeedback: {
    color: "#10b981",
    fontWeight: "bold",
    marginTop: 12,
    textAlign: "center",
    fontSize: 13,
  },
  loadingContainer: {
    flexDirection: "column",
    alignItems: "center",
    marginVertical: 20,
  },
  loadingText: {
    marginTop: 10,
    color: "#2563eb",
    fontWeight: "600",
    fontSize: 14,
  },
  errorBox: {
    backgroundColor: "#fef2f2",
    padding: 14,
    borderRadius: 10,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: "#ef4444",
  },
  errorText: {
    color: "#b91c1c",
    fontSize: 14,
  },
});
