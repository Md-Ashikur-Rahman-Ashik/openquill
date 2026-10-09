import {
  findLanguage,
  getLanguageEnglishName,
  getLanguageName,
} from "../languages";

describe("language helpers", () => {
  it("finds a language by code", () => {
    expect(findLanguage("es")).toMatchObject({ name: "Spanish" });
    expect(findLanguage("nope")).toBeUndefined();
  });

  it("returns the native name, falling back to the code", () => {
    expect(getLanguageName("es")).toBe("Español");
    expect(getLanguageName("xx")).toBe("xx");
  });

  it("returns the English name used in prompts", () => {
    expect(getLanguageEnglishName("es")).toBe("Spanish");
    expect(getLanguageEnglishName("xx")).toBeUndefined();
  });
});
