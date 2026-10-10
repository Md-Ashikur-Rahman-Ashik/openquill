import { TOOLS } from "../constants";

/**
 * Pure formatting helpers for the history drawer. Kept free of React Native
 * imports so they can be unit tested directly.
 */

const MS_MINUTE = 60 * 1000;
const MS_HOUR = 60 * MS_MINUTE;
const MS_DAY = 24 * MS_HOUR;

const TOOL_LABELS = TOOLS.reduce((labels, tool) => {
  labels[tool.key] = tool.label;
  return labels;
}, {});

/** Fallback label when an entry references an unknown tool. */
export const UNKNOWN_TOOL_LABEL = "Result";

/** @returns {Date | null} */
function toDate(value) {
  if (value instanceof Date)
    return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== "string" || value.trim() === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Whole calendar days between two dates, ignoring the time of day. */
function calendarDaysBetween(from, to) {
  return Math.round(
    (startOfDay(to).getTime() - startOfDay(from).getTime()) / MS_DAY,
  );
}

/**
 * Human-friendly label for the tool that produced an entry.
 *
 * @param {string} tool
 * @returns {string}
 */
export function historyToolLabel(tool) {
  return TOOL_LABELS[tool] ?? UNKNOWN_TOOL_LABEL;
}

/**
 * Collapse whitespace and shorten long input for the list preview.
 *
 * @param {string} text
 * @param {number} [maxLength]
 * @returns {string}
 */
export function summarizeHistoryInput(text, maxLength = 80) {
  const normalized =
    typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

/**
 * "Just now", "12m ago", "3h ago", "Yesterday", "4d ago", or a short date.
 *
 * @param {string | Date} value
 * @param {Date} [now]
 * @returns {string}
 */
export function formatHistoryTime(value, now = new Date()) {
  const date = toDate(value);
  if (!date) return "";

  const diff = now.getTime() - date.getTime();
  if (diff < MS_MINUTE) return "Just now";
  if (diff < MS_HOUR) return `${Math.floor(diff / MS_MINUTE)}m ago`;
  if (diff < MS_DAY) return `${Math.floor(diff / MS_HOUR)}h ago`;

  const days = calendarDaysBetween(date, now);
  if (days <= 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

const BUCKETS = ["Today", "Yesterday", "Previous 7 days", "Older"];

function bucketFor(date, now) {
  if (!date) return BUCKETS.length - 1;
  const days = calendarDaysBetween(date, now);
  if (days <= 0) return 0;
  if (days === 1) return 1;
  if (days < 7) return 2;
  return BUCKETS.length - 1;
}

/**
 * Group entries into DeepSeek-style day sections, preserving the incoming
 * order within each section and dropping empty sections.
 *
 * @param {Array<{ createdAt?: string }>} entries
 * @param {Date} [now]
 * @returns {Array<{ title: string, data: Array<object> }>}
 */
export function groupHistoryByDay(entries, now = new Date()) {
  const groups = BUCKETS.map((title) => ({ title, data: [] }));

  for (const entry of entries ?? []) {
    groups[bucketFor(toDate(entry?.createdAt), now)].data.push(entry);
  }

  return groups.filter((group) => group.data.length > 0);
}
