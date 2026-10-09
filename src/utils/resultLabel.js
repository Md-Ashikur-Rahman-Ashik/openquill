import { AUTO_DETECT, FEATURES } from "../constants";
import { getLanguageName } from "./languages";

/**
 * @param {object} params
 * @param {string} params.activeFeature
 * @param {string} params.mode
 * @param {string} params.sourceLanguage
 * @param {string} params.targetLanguage
 * @param {string} params.detectedLanguage
 * @returns {string}
 */
export function getResultLabel({
  activeFeature,
  mode,
  sourceLanguage,
  targetLanguage,
  detectedLanguage,
}) {
  switch (activeFeature) {
    case FEATURES.PARAPHRASE:
      return "Paraphrased:";
    case FEATURES.SUMMARIZE:
      return `${mode} Summary:`;
    case FEATURES.TRANSLATE: {
      const from =
        sourceLanguage === AUTO_DETECT && detectedLanguage
          ? detectedLanguage
          : getLanguageName(sourceLanguage);
      return `Translated (${from} → ${getLanguageName(targetLanguage)}):`;
    }
    case FEATURES.GRAMMAR:
      return "Corrected:";
    default:
      return "Result:";
  }
}

export default getResultLabel;
