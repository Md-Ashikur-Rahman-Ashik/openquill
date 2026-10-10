import { CUSTOM_MODE } from "../../constants";
import {
  buildDialectInstruction,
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

  it("describes each dialect and ignores unknown ones", () => {
    expect(buildDialectInstruction("uk")).toContain("British English");
    expect(buildDialectInstruction("us")).toContain("American English");
    expect(buildDialectInstruction("ca")).toContain("Canadian English");
    expect(buildDialectInstruction("au")).toContain("Australian English");
    expect(buildDialectInstruction("klingon")).toBe("");
    expect(buildDialectInstruction()).toBe("");
  });

  it("leaves prompts unchanged when no dialect is supplied", () => {
    expect(buildParaphrasePrompt("Hello", "Simple")).not.toContain(
      "DIALECT REQUIREMENT",
    );
    expect(buildSummarizePrompt("text", "Formal")).not.toContain(
      "DIALECT REQUIREMENT",
    );
    expect(buildGrammarPrompt("teh cat")).not.toContain("DIALECT REQUIREMENT");
  });

  it("appends the chosen dialect requirement to every builder", () => {
    expect(buildParaphrasePrompt("Hello", "Simple", "uk")).toContain(
      "DIALECT REQUIREMENT: Write in British English",
    );
    expect(buildSummarizePrompt("text", "Formal", "au")).toContain(
      "Write in Australian English",
    );
    expect(buildGrammarPrompt("teh cat", "ca")).toContain(
      "Write in Canadian English",
    );
    expect(
      buildTranslatePrompt({
        text: "hola",
        sourceLanguage: "es",
        sourceName: "Spanish",
        targetName: "English",
        autoDetect: false,
        dialect: "uk",
      }),
    ).toContain("Write in British English");
  });

  it("adds no dialect requirement for an unknown dialect", () => {
    expect(buildGrammarPrompt("teh cat", "klingon")).not.toContain(
      "DIALECT REQUIREMENT",
    );
  });

  describe("custom mode", () => {
    it("puts the writer's instruction into the paraphrase prompt", () => {
      const prompt = buildParaphrasePrompt(
        "Hello world",
        CUSTOM_MODE,
        undefined,
        "Rewrite this for a 10-year-old",
      );

      expect(prompt).toContain(
        "<custom_instruction>\n Rewrite this for a 10-year-old\n</custom_instruction>",
      );
      expect(prompt).toContain("Instruction Adherence");
      expect(prompt).not.toContain("<mode>custom</mode>");
      // The source text block is still intact.
      expect(prompt).toContain("<input_text>\n Hello world\n</input_text>");
    });

    it("keeps preset paraphrase prompts free of custom blocks", () => {
      const prompt = buildParaphrasePrompt("Hello", "Formal");

      expect(prompt).toContain("<mode>formal</mode>");
      expect(prompt).not.toContain("<custom_instruction>");
      expect(prompt).not.toContain("Instruction Adherence");
    });

    it("falls back to a safe instruction when the custom text is blank", () => {
      const prompt = buildParaphrasePrompt(
        "Hello",
        CUSTOM_MODE,
        undefined,
        "   ",
      );

      expect(prompt).toContain("<custom_instruction>\n Rewrite the text");
      expect(prompt).not.toContain("<custom_instruction>\n \n");
    });

    it("applies the custom instruction to summaries and keeps the source", () => {
      const prompt = buildSummarizePrompt(
        "Some source text",
        CUSTOM_MODE,
        undefined,
        "Make it sound like a news headline",
      );

      expect(prompt).toContain(
        "<custom_instruction>\n Make it sound like a news headline\n</custom_instruction>",
      );
      expect(prompt).toContain("---\n Some source text");
    });

    it("still combines with a dialect requirement", () => {
      const prompt = buildParaphrasePrompt(
        "Hello",
        CUSTOM_MODE,
        "uk",
        "Simplify the vocabulary",
      );

      expect(prompt).toContain("Simplify the vocabulary");
      expect(prompt).toContain("Write in British English");
    });
  });
});
