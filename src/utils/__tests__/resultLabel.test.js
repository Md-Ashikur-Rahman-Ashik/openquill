import { FEATURES } from "../../constants";
import { getResultLabel } from "../resultLabel";

const base = {
  activeFeature: "",
  mode: "Simple",
  sourceLanguage: "en",
  targetLanguage: "es",
  detectedLanguage: "",
};

describe("getResultLabel", () => {
  it("labels each feature", () => {
    expect(
      getResultLabel({ ...base, activeFeature: FEATURES.PARAPHRASE }),
    ).toBe("Paraphrased:");
    expect(
      getResultLabel({
        ...base,
        activeFeature: FEATURES.SUMMARIZE,
        mode: "Formal",
      }),
    ).toBe("Formal Summary:");
    expect(getResultLabel({ ...base, activeFeature: FEATURES.GRAMMAR })).toBe(
      "Corrected:",
    );
    expect(getResultLabel({ ...base, activeFeature: "" })).toBe("Result:");
  });

  it("uses the detected language for auto-detect translations", () => {
    const label = getResultLabel({
      ...base,
      activeFeature: FEATURES.TRANSLATE,
      sourceLanguage: "auto",
      targetLanguage: "es",
      detectedLanguage: "French",
    });
    expect(label).toBe("Translated (French → Español):");
  });

  it("uses the native source name when not auto-detecting", () => {
    const label = getResultLabel({
      ...base,
      activeFeature: FEATURES.TRANSLATE,
      sourceLanguage: "en",
      targetLanguage: "fr",
    });
    expect(label).toBe("Translated (English → Français):");
  });
});
