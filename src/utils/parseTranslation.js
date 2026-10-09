export const SOURCE_MARKER = "<<<SOURCE>>>";
export const TRANSLATION_MARKER = "<<<TRANSLATION>>>";

const SOURCE_PATTERN = new RegExp(
  `${SOURCE_MARKER}\\s*\\r?\\n([\\s\\S]*?)\\r?\\n\\s*${TRANSLATION_MARKER}`,
);
const TRANSLATION_PATTERN = new RegExp(
  `${TRANSLATION_MARKER}\\s*\\r?\\n?([\\s\\S]*)`,
);

/**
 * Parse a model response that was asked to use the SOURCE/TRANSLATION markers.
 *
 * The original implementation split on a bare `\n`, which silently failed when
 * a platform or model emitted CRLF line endings. This normalises whitespace
 * around the markers instead.
 *
 * @param {string} output
 * @returns {{ detectedLanguage: string, translation: string }}
 */
export function parseTranslationOutput(output) {
  if (typeof output !== "string") {
    return { detectedLanguage: "", translation: "" };
  }

  const sourceMatch = output.match(SOURCE_PATTERN);
  const translationMatch = output.match(TRANSLATION_PATTERN);

  if (sourceMatch && translationMatch) {
    return {
      detectedLanguage: sourceMatch[1].trim(),
      translation: translationMatch[1].trim(),
    };
  }

  // The model ignored the marker format; surface its raw output rather than
  // dropping the translation on the floor.
  return { detectedLanguage: "Auto-detected", translation: output.trim() };
}

export default parseTranslationOutput;
