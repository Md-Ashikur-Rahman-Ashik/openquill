import {
  buildGrammarPrompt,
  buildParaphrasePrompt,
  buildSummarizePrompt,
  buildTranslatePrompt,
} from "../prompts";

describe("prompt builders", () => {
  it("embeds the text and lowercased mode in the paraphrase prompt", () => {
    const prompt = buildParaphrasePrompt("Hello world", "Formal");
    expect(prompt).toContain("<input_text>\n Hello world\n</input_text>");
    expect(prompt).toContain("<mode>formal</mode>");
  });

  it("applies the matching style instruction per summary mode", () => {
    expect(buildSummarizePrompt("text", "Simple")).toContain(
      "plain, everyday language",
    );
    expect(buildSummarizePrompt("text", "Academic")).toContain(
      "scholarly language",
    );
  });

  it("falls back to an empty style instruction for an unknown mode", () => {
    const prompt = buildSummarizePrompt("some source text", "Unknown");
    expect(prompt).toContain("---\n some source text");
    // No style sentence is injected for an unknown mode.
    expect(prompt).not.toContain("plain, everyday");
    expect(prompt).not.toContain("scholarly");
  });

  it("asks for corrected text only in the grammar prompt", () => {
    const prompt = buildGrammarPrompt("teh cat");
    expect(prompt).toContain("Return ONLY the corrected text");
    expect(prompt).toContain("teh cat");
  });

  it("uses markers for auto-detect translation", () => {
    const prompt = buildTranslatePrompt({
      text: "bonjour",
      sourceLanguage: "auto",
      sourceName: undefined,
      targetName: "Spanish",
      autoDetect: true,
    });
    expect(prompt).toContain("<<<SOURCE>>>");
    expect(prompt).toContain("<<<TRANSLATION>>>");
    expect(prompt).toContain("Translate the following text to Spanish");
    expect(prompt).toContain("bonjour");
  });

  it("names both languages when not auto-detecting", () => {
    const prompt = buildTranslatePrompt({
      text: "hello",
      sourceLanguage: "en",
      sourceName: "English",
      targetName: "French",
      autoDetect: false,
    });
    expect(prompt).toContain("from English to French");
    expect(prompt).not.toContain("<<<SOURCE>>>");
  });
});
