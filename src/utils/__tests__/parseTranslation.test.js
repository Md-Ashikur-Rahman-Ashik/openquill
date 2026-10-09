import { parseTranslationOutput } from "../parseTranslation";

describe("parseTranslationOutput", () => {
  it("parses the marker format", () => {
    const output = "<<<SOURCE>>>\nSpanish\n<<<TRANSLATION>>>\nHola mundo";
    expect(parseTranslationOutput(output)).toEqual({
      detectedLanguage: "Spanish",
      translation: "Hola mundo",
    });
  });

  it("parses CRLF line endings (regression)", () => {
    const output =
      "<<<SOURCE>>>\r\nFrench\r\n<<<TRANSLATION>>>\r\nBonjour tout le monde";
    expect(parseTranslationOutput(output)).toEqual({
      detectedLanguage: "French",
      translation: "Bonjour tout le monde",
    });
  });

  it("tolerates extra whitespace around markers", () => {
    const output =
      "<<<SOURCE>>>\n  German  \n<<<TRANSLATION>>>\n   Guten Tag   ";
    expect(parseTranslationOutput(output)).toEqual({
      detectedLanguage: "German",
      translation: "Guten Tag",
    });
  });

  it("preserves multi-line translations", () => {
    const output =
      "<<<SOURCE>>>\nItalian\n<<<TRANSLATION>>>\nLine one\nLine two";
    expect(parseTranslationOutput(output).translation).toBe(
      "Line one\nLine two",
    );
  });

  it("falls back to raw output when markers are missing", () => {
    expect(parseTranslationOutput("just some text")).toEqual({
      detectedLanguage: "Auto-detected",
      translation: "just some text",
    });
  });

  it("handles non-string input", () => {
    expect(parseTranslationOutput(undefined)).toEqual({
      detectedLanguage: "",
      translation: "",
    });
  });
});
