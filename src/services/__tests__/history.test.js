// A live getter lets each test install a fresh client (or `null` for the
// "not configured" path) without resetting the module registry.
const mockSupabaseHolder = { value: null };

jest.mock("../supabase", () => ({
  __esModule: true,
  get supabase() {
    return mockSupabaseHolder.value;
  },
}));

import {
  HistoryError,
  clearHistory,
  deleteHistoryEntry,
  fetchHistory,
  mapHistoryRow,
  saveHistoryEntry,
  sortEntriesNewestFirst,
} from "../history";
import { supabase } from "../supabase";

let result;
let lastQuery;

/** A chainable, awaitable stand-in for a PostgREST query builder. */
function createQuery(getResult) {
  const query = {};
  query.select = jest.fn(() => query);
  query.order = jest.fn(() => query);
  query.limit = jest.fn(() => query);
  query.eq = jest.fn(() => query);
  query.insert = jest.fn(() => query);
  query.delete = jest.fn(() => query);
  query.single = jest.fn(() => Promise.resolve(getResult()));
  query.then = (onFulfilled, onRejected) =>
    Promise.resolve(getResult()).then(onFulfilled, onRejected);
  return query;
}

function installClient() {
  result = { data: [], error: null };
  mockSupabaseHolder.value = {
    from: jest.fn(() => {
      lastQuery = createQuery(() => result);
      return lastQuery;
    }),
  };
  return mockSupabaseHolder.value;
}

const ROW = {
  id: "row-1",
  tool: "paraphrase",
  mode: "Formal",
  source_language: null,
  target_language: null,
  detected_language: null,
  input: "Original text",
  output: "Rewritten text",
  created_at: "2026-06-15T12:00:00.000Z",
};

beforeEach(() => {
  jest.clearAllMocks();
  installClient();
});

describe("mapHistoryRow", () => {
  it("converts snake_case columns to the UI shape", () => {
    expect(mapHistoryRow(ROW)).toEqual({
      id: "row-1",
      tool: "paraphrase",
      mode: "Formal",
      sourceLanguage: null,
      targetLanguage: null,
      detectedLanguage: null,
      input: "Original text",
      output: "Rewritten text",
      createdAt: "2026-06-15T12:00:00.000Z",
    });
  });

  it("normalises missing optionals to null", () => {
    const mapped = mapHistoryRow({ id: "x", tool: "grammar" });
    expect(mapped.mode).toBeNull();
    expect(mapped.sourceLanguage).toBeNull();
    expect(mapped.detectedLanguage).toBeNull();
  });
});

describe("fetchHistory", () => {
  it("queries the history table newest-first and maps the rows", async () => {
    result = { data: [ROW], error: null };

    await expect(fetchHistory()).resolves.toEqual([mapHistoryRow(ROW)]);

    expect(supabase.from).toHaveBeenCalledWith("history");
    expect(lastQuery.select).toHaveBeenCalledWith("*");
    expect(lastQuery.order).toHaveBeenCalledWith("created_at", {
      ascending: false,
    });
  });

  it("throws a HistoryError carrying the fetch_failed code", async () => {
    result = { data: null, error: { message: "boom" } };

    const error = await fetchHistory().catch((thrown) => thrown);

    expect(error).toBeInstanceOf(HistoryError);
    expect(error).toMatchObject({ code: "fetch_failed" });
  });

  it("explains that the migration has not been run", async () => {
    result = { data: null, error: { code: "42P01", message: "no table" } };

    const error = await fetchHistory().catch((thrown) => thrown);

    expect(error.message).toMatch(/run the supabase migration/i);
  });

  it("throws when Supabase is not configured", async () => {
    mockSupabaseHolder.value = null;

    await expect(fetchHistory()).rejects.toMatchObject({
      code: "not_configured",
    });
  });
});

describe("saveHistoryEntry", () => {
  it("inserts a mapped row and returns the stored entry", async () => {
    result = { data: ROW, error: null };

    await expect(
      saveHistoryEntry({
        userId: "user-1",
        tool: "paraphrase",
        mode: "Formal",
        sourceLanguage: "en",
        targetLanguage: "es",
        detectedLanguage: null,
        input: "Original text",
        output: "Rewritten text",
      }),
    ).resolves.toEqual(mapHistoryRow(ROW));

    expect(lastQuery.insert).toHaveBeenCalledWith({
      user_id: "user-1",
      tool: "paraphrase",
      mode: "Formal",
      source_language: "en",
      target_language: "es",
      detected_language: null,
      input: "Original text",
      output: "Rewritten text",
    });
  });

  it("refuses to save without a user id", async () => {
    await expect(saveHistoryEntry({ tool: "grammar" })).rejects.toMatchObject({
      code: "not_authenticated",
    });
  });

  it("reports a failed insert", async () => {
    result = { data: null, error: { message: "denied" } };

    await expect(
      saveHistoryEntry({ userId: "user-1", tool: "grammar" }),
    ).rejects.toMatchObject({ code: "save_failed" });
  });
});

describe("deleteHistoryEntry", () => {
  it("deletes by id", async () => {
    await expect(deleteHistoryEntry("row-1")).resolves.toBeUndefined();
    expect(lastQuery.delete).toHaveBeenCalled();
    expect(lastQuery.eq).toHaveBeenCalledWith("id", "row-1");
  });

  it("reports a failed delete", async () => {
    result = { data: null, error: { message: "nope" } };

    await expect(deleteHistoryEntry("row-1")).rejects.toMatchObject({
      code: "delete_failed",
    });
  });
});

describe("clearHistory", () => {
  it("deletes every row for the user", async () => {
    await expect(clearHistory("user-1")).resolves.toBeUndefined();
    expect(lastQuery.eq).toHaveBeenCalledWith("user_id", "user-1");
  });

  it("requires a user id", async () => {
    await expect(clearHistory("")).rejects.toMatchObject({
      code: "not_authenticated",
    });
  });
});

describe("sortEntriesNewestFirst", () => {
  it("orders entries by createdAt descending without mutating the input", () => {
    const input = [
      { id: "a", createdAt: "2026-06-15T10:00:00.000Z" },
      { id: "b", createdAt: "2026-06-16T10:00:00.000Z" },
    ];
    const sorted = sortEntriesNewestFirst(input);
    expect(sorted.map((entry) => entry.id)).toEqual(["b", "a"]);
    expect(input.map((entry) => entry.id)).toEqual(["a", "b"]);
  });
});
