import { supabase } from "./supabase";

/** Table created by supabase/migrations/20261010000000_create_history.sql. */
export const HISTORY_TABLE = "history";

/** How many entries the drawer loads at once. */
export const HISTORY_PAGE_SIZE = 100;

/** Error type carrying a stable machine-readable code. */
export class HistoryError extends Error {
  /**
   * @param {string} message
   * @param {{ code?: string, cause?: unknown }} [options]
   */
  constructor(message, { code = "unknown", cause } = {}) {
    super(message);
    this.name = "HistoryError";
    this.code = code;
    this.cause = cause;
  }
}

/**
 * The Supabase client is `null` until EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY are
 * set, and the test suite can install a thinner stub. Treat either as "history
 * is unavailable" instead of throwing at import time.
 *
 * @returns {import("@supabase/supabase-js").SupabaseClient}
 */
function requireClient() {
  if (!supabase || typeof supabase.from !== "function") {
    throw new HistoryError(
      "History is unavailable because Supabase is not configured.",
      { code: "not_configured" },
    );
  }
  return supabase;
}

/** Map a Supabase snake_case row to the camelCase shape the UI uses. */
export function mapHistoryRow(row) {
  return {
    id: row.id,
    tool: row.tool,
    mode: row.mode ?? null,
    sourceLanguage: row.source_language ?? null,
    targetLanguage: row.target_language ?? null,
    detectedLanguage: row.detected_language ?? null,
    input: row.input,
    output: row.output,
    createdAt: row.created_at,
  };
}

const NEWEST_FIRST = (a, b) =>
  String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""));

/** Sort history entries newest-first without mutating the input. */
export function sortEntriesNewestFirst(entries) {
  return [...entries].sort(NEWEST_FIRST);
}

/**
 * Turn a Postgres/PostgREST error into something worth showing a user.
 *
 * @param {unknown} error
 * @param {string} fallback
 * @returns {string}
 */
export function describeHistoryError(error, fallback) {
  const code = error?.code;
  const message = typeof error?.message === "string" ? error.message : "";

  // 42P01 = undefined_table: the migration has not been run yet.
  if (code === "42P01" || /relation .* does not exist/i.test(message)) {
    return "History is not set up yet. Run the Supabase migration in supabase/migrations, then try again.";
  }
  if (code === "42501" || /permission denied/i.test(message)) {
    return "History is not allowed for this account. Check the row level security policies.";
  }
  if (/jwt|token|not authenticated|session/i.test(message)) {
    return "Your session has expired. Please sign in again.";
  }
  return message || fallback;
}

/**
 * Load the signed-in user's history, newest first. Row level security scopes
 * the query to the current user, so no explicit user filter is needed.
 *
 * @param {{ limit?: number }} [options]
 * @returns {Promise<ReturnType<typeof mapHistoryRow>[]>}
 */
export async function fetchHistory({ limit = HISTORY_PAGE_SIZE } = {}) {
  const client = requireClient();

  const { data, error } = await client
    .from(HISTORY_TABLE)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new HistoryError(
      describeHistoryError(error, "Could not load your history."),
      { code: "fetch_failed", cause: error },
    );
  }

  return (data ?? []).map(mapHistoryRow);
}

/**
 * Persist one generated result.
 *
 * @param {object} entry
 * @param {string} entry.userId
 * @param {string} entry.tool
 * @param {string|null} [entry.mode]
 * @param {string|null} [entry.sourceLanguage]
 * @param {string|null} [entry.targetLanguage]
 * @param {string|null} [entry.detectedLanguage]
 * @param {string} entry.input
 * @param {string} entry.output
 * @returns {Promise<ReturnType<typeof mapHistoryRow>>}
 */
export async function saveHistoryEntry({
  userId,
  tool,
  mode = null,
  sourceLanguage = null,
  targetLanguage = null,
  detectedLanguage = null,
  input,
  output,
}) {
  const client = requireClient();

  if (!userId) {
    throw new HistoryError("Sign in again before saving history.", {
      code: "not_authenticated",
    });
  }

  const { data, error } = await client
    .from(HISTORY_TABLE)
    .insert({
      user_id: userId,
      tool,
      mode,
      source_language: sourceLanguage,
      target_language: targetLanguage,
      detected_language: detectedLanguage,
      input,
      output,
    })
    .select()
    .single();

  if (error) {
    throw new HistoryError(
      describeHistoryError(error, "Could not save this to your history."),
      { code: "save_failed", cause: error },
    );
  }

  return mapHistoryRow(data);
}

/**
 * Delete a single history entry. RLS prevents deleting anyone else's row.
 *
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteHistoryEntry(id) {
  const client = requireClient();

  const { error } = await client.from(HISTORY_TABLE).delete().eq("id", id);

  if (error) {
    throw new HistoryError(
      describeHistoryError(error, "Could not delete that entry."),
      { code: "delete_failed", cause: error },
    );
  }
}

/**
 * Delete every entry for the given user.
 *
 * @param {string} userId
 * @returns {Promise<void>}
 */
export async function clearHistory(userId) {
  const client = requireClient();

  if (!userId) {
    throw new HistoryError("Sign in again before clearing history.", {
      code: "not_authenticated",
    });
  }

  const { error } = await client
    .from(HISTORY_TABLE)
    .delete()
    .eq("user_id", userId);

  if (error) {
    throw new HistoryError(
      describeHistoryError(error, "Could not clear your history."),
      { code: "clear_failed", cause: error },
    );
  }
}
