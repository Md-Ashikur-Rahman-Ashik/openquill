/**
 * Prompt builders. These are pure functions so they can be unit tested and
 * reviewed independently of the network layer.
 *
 * The prompt text is carried over verbatim from the original implementation to
 * preserve model behaviour.
 */

const SUMMARY_STYLE_INSTRUCTIONS = {
  Simple:
    "Use plain, everyday language. Short sentences. No jargon. If a technical term is essential, briefly explain it in parentheses.",
  Formal:
    "Use professional, polished language suitable for business or official contexts. Objective tone. Complete sentences with proper grammar.",
  Creative:
    "Write as engaging narrative prose. Use vivid, precise language. Flow like a well-crafted article while keeping every fact accurate. Never use bullet points — always prose.",
  Academic:
    "Use precise scholarly language. Maintain technical accuracy. Structured, analytical presentation suitable for research or academic contexts.",
};

/**
 * Spelling, grammar, and idiom directives per dialect. Keys match DIALECTS in
 * src/constants.
 */
const DIALECT_INSTRUCTIONS = {
  us: 'Write in American English (US): use American spelling, grammar, and punctuation (for example "color", "honor", "center", "analyze", "organize", "traveled", "defense", "program") and American idiom.',
  uk: 'Write in British English (UK): use British spelling, grammar, and punctuation (for example "colour", "honour", "centre", "analyse", "organise", "travelled", "defence", "licence", "programme") and British idiom.',
  ca: 'Write in Canadian English (CA): use Canadian spelling, grammar, and punctuation (for example "colour", "honour", "centre", "analyze", "organize", "travelled", "defence", "licence", "program") and Canadian idiom.',
  au: 'Write in Australian English (AU): use Australian spelling, grammar, and punctuation (for example "colour", "honour", "centre", "analyse", "organise", "travelled", "defence", "licence", "program") and Australian idiom.',
};

/**
 * @param {string} [dialect] One of the DIALECTS codes (us | uk | ca | au).
 * @returns {string} Dialect instruction text, or "" for a missing/unknown
 *   dialect so existing prompt behaviour is preserved.
 */
export function buildDialectInstruction(dialect) {
  return DIALECT_INSTRUCTIONS[dialect] ?? "";
}

/**
 * Append the dialect requirement to a prompt. Unknown dialects leave the
 * prompt untouched.
 * @param {string} prompt
 * @param {string} [dialect]
 * @returns {string}
 */
function withDialectRequirement(prompt, dialect) {
  const instruction = buildDialectInstruction(dialect);
  if (!instruction) return prompt;
  return `${prompt}\n\nDIALECT REQUIREMENT: ${instruction}`;
}

/**
 * @param {string} text
 * @param {string} mode
 * @param {string} [dialect]
 * @returns {string}
 */
export function buildParaphrasePrompt(text, mode, dialect) {
  return withDialectRequirement(
    `You are an expert-level linguist and editorial assistant. Your objective is to rephrase the provided text into a <mode>${mode.toLowerCase()}</mode> style.

STRICT DIRECTIVES:
1. Semantic Fidelity: Preserve the exact original meaning, intent, and nuances. Do not add new information, assumptions, or omit existing details.
2. Mode Adherence: Apply the stylistic constraints of the specified mode strictly. (e.g., If 'formal', elevate syntax and remove contractions. If 'casual', use conversational tone. If 'concise', eliminate all fluff and reduce word count).
3. Structural Integrity: Maintain the exact original format. If the input contains markdown, bullet points, line breaks, or paragraphs, the output must reflect the identical structure.
4. Entity Preservation: Never translate, transliterate, or alter proper nouns, brand names, technical jargon, URLs, or code snippets.
5. Fluency & Anti-Hallucination: Ensure the output reads like a native human wrote it. Avoid robotic phrasing, repetitive sentence structures, and cliché AI transitions (e.g., "Furthermore," "In conclusion," "It is important to note," "Delve").
6. Zero-Fill Output: Return strictly the paraphrased text. Absolutely no introductions, explanations, apologies, or markdown quotation wrappers.

<input_text>
 ${text}
</input_text>`,
    dialect,
  );
}

/**
 * @param {string} text
 * @param {string} mode
 * @param {string} [dialect]
 * @returns {string}
 */
export function buildSummarizePrompt(text, mode, dialect) {
  const styleInstruction = SUMMARY_STYLE_INSTRUCTIONS[mode] ?? "";

  return withDialectRequirement(
    `You are a precision summarization engine. Summarize the text below.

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
 ${text}`,
    dialect,
  );
}

/**
 * @param {string} text
 * @param {string} [dialect]
 * @returns {string}
 */
export function buildGrammarPrompt(text, dialect) {
  return withDialectRequirement(
    `Fix all grammar, spelling, and punctuation errors in the following text. Return ONLY the corrected text. Do not add explanations, introductions, or labels:\n\n${text}`,
    dialect,
  );
}

/**
 * @param {object} params
 * @param {string} params.text
 * @param {string} params.sourceLanguage
 * @param {string} params.sourceName
 * @param {string} params.targetName
 * @param {boolean} [params.autoDetect]
 * @param {string} [params.dialect] Applied when the target language is English.
 * @returns {string}
 */
export function buildTranslatePrompt({
  text,
  sourceLanguage,
  sourceName,
  targetName,
  autoDetect,
  dialect,
}) {
  if (autoDetect) {
    return withDialectRequirement(
      `Translate the following text to ${targetName}. Auto-detect the source language. Format your response exactly like this (including the markers):

<<<SOURCE>>>
[detected source language name]
<<<TRANSLATION>>>
[translated text]

Text to translate:
${text}`,
      dialect,
    );
  }

  return withDialectRequirement(
    `Translate the following text from ${sourceName} to ${targetName}. Only return the translated text, no explanations:\n\n${text}`,
    dialect,
  );
}
