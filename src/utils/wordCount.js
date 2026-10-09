/**
 * Count whitespace-delimited words in a string.
 * @param {string} [text]
 * @returns {number}
 */
export function countWords(text) {
  if (typeof text !== "string") return 0;
  const trimmed = text.trim();
  if (trimmed === "") return 0;
  return trimmed.split(/\s+/).length;
}

export default countWords;
