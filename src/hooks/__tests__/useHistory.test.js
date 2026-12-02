jest.mock("../../services/history", () => ({
  fetchHistory: jest.fn(),
  saveHistoryEntry: jest.fn(),
  deleteHistoryEntry: jest.fn(),
  clearHistory: jest.fn(),
  sortEntriesNewestFirst: (entries) =>
    [...entries].sort((a, b) =>
      String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")),
    ),
}));

import { act, renderHook, waitFor } from "@testing-library/react-native";

import {
  clearHistory,
  deleteHistoryEntry,
  fetchHistory,
  saveHistoryEntry,
} from "../../services/history";
import { useHistory } from "../useHistory";

/** A promise whose settlement the test controls. */
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function row(id, createdAt = "2026-12-01T10:00:00.000Z") {
  return {
    id,
    tool: "paraphrase",
    mode: "Simple",
    sourceLanguage: null,
    targetLanguage: null,
    detectedLanguage: null,
    input: `input-${id}`,
    output: `output-${id}`,
    createdAt,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("useHistory race handling", () => {
  it("does not let a load in flight overwrite a newly added entry", async () => {
    const load = deferred();
    fetchHistory.mockReturnValue(load.promise);

    const { result } = await renderHook(() => useHistory("user-1"));
    await waitFor(() => expect(fetchHistory).toHaveBeenCalledTimes(1));

    const saved = row("new");
    saveHistoryEntry.mockResolvedValue(saved);

    await act(async () => {
      await result.current.addEntry({
        tool: "paraphrase",
        input: "new input",
        output: "new output",
      });
    });
    expect(result.current.entries).toEqual([saved]);

    // The load started before the insert; its (now stale) rows must be ignored.
    await act(async () => {
      load.resolve([]);
      await load.promise;
    });

    expect(result.current.entries).toEqual([saved]);
  });

  it("ignores a refresh that belongs to a previous user", async () => {
    const firstLoad = deferred();
    const secondLoad = deferred();
    fetchHistory
      .mockReturnValueOnce(firstLoad.promise)
      .mockReturnValueOnce(secondLoad.promise);

    const { result, rerender } = await renderHook(({ id }) => useHistory(id), {
      initialProps: { id: "user-1" },
    });
    await waitFor(() => expect(fetchHistory).toHaveBeenCalledTimes(1));

    await rerender({ id: "user-2" });
    await waitFor(() => expect(fetchHistory).toHaveBeenCalledTimes(2));

    await act(async () => {
      secondLoad.resolve([row("b")]);
      await secondLoad.promise;
    });
    expect(result.current.entries.map((entry) => entry.id)).toEqual(["b"]);

    await act(async () => {
      firstLoad.resolve([row("a")]);
      await firstLoad.promise;
    });
    expect(result.current.entries.map((entry) => entry.id)).toEqual(["b"]);
  });

  it("applies only the newest of two overlapping refreshes", async () => {
    const firstLoad = deferred();
    const secondLoad = deferred();
    fetchHistory
      .mockResolvedValueOnce([])
      .mockReturnValueOnce(firstLoad.promise)
      .mockReturnValueOnce(secondLoad.promise);

    const { result } = await renderHook(() => useHistory("user-1"));
    await waitFor(() => expect(fetchHistory).toHaveBeenCalledTimes(1));

    let olderRefresh;
    let newerRefresh;
    await act(async () => {
      olderRefresh = result.current.refresh();
      newerRefresh = result.current.refresh();
    });

    await act(async () => {
      secondLoad.resolve([row("newer")]);
      await newerRefresh;
    });
    expect(result.current.entries.map((entry) => entry.id)).toEqual(["newer"]);

    await act(async () => {
      firstLoad.resolve([row("older")]);
      await olderRefresh;
    });
    expect(result.current.entries.map((entry) => entry.id)).toEqual(["newer"]);
  });

  it("ignores a load that resolves while a delete is pending", async () => {
    const deleteRequest = deferred();
    fetchHistory.mockResolvedValueOnce([row("keep")]);
    deleteHistoryEntry.mockReturnValue(deleteRequest.promise);

    const { result } = await renderHook(() => useHistory("user-1"));
    await waitFor(() =>
      expect(result.current.entries.map((entry) => entry.id)).toEqual(["keep"]),
    );

    let pendingDelete;
    await act(async () => {
      pendingDelete = result.current.removeEntry("keep");
    });
    expect(result.current.entries).toEqual([]);

    const load = deferred();
    fetchHistory.mockReturnValueOnce(load.promise);
    let pendingRefresh;
    await act(async () => {
      pendingRefresh = result.current.refresh();
    });

    // The server still has the row because the delete is in flight, but the
    // optimistic removal must not be undone by this load.
    await act(async () => {
      load.resolve([row("keep")]);
      await pendingRefresh;
    });
    expect(result.current.entries).toEqual([]);

    await act(async () => {
      deleteRequest.resolve();
      await pendingDelete;
    });
    expect(result.current.entries).toEqual([]);
  });

  it("rolls back a failed delete when no clear superseded it", async () => {
    const deleteRequest = deferred();
    fetchHistory.mockResolvedValue([row("keep")]);
    deleteHistoryEntry.mockReturnValue(deleteRequest.promise);

    const { result } = await renderHook(() => useHistory("user-1"));
    await waitFor(() =>
      expect(result.current.entries.map((entry) => entry.id)).toEqual(["keep"]),
    );

    let pendingDelete;
    await act(async () => {
      pendingDelete = result.current.removeEntry("keep");
    });
    expect(result.current.entries).toEqual([]);

    await act(async () => {
      deleteRequest.reject(new Error("delete failed"));
      await pendingDelete;
    });

    expect(result.current.entries.map((entry) => entry.id)).toEqual(["keep"]);
    expect(result.current.error).toBe("delete failed");
  });

  it("runs a clear only after an earlier save finishes", async () => {
    const saveRequest = deferred();
    fetchHistory.mockResolvedValue([]);
    saveHistoryEntry.mockReturnValue(saveRequest.promise);

    const { result } = await renderHook(() => useHistory("user-1"));
    await waitFor(() => expect(fetchHistory).toHaveBeenCalledTimes(1));

    let pendingSave;
    await act(async () => {
      pendingSave = result.current.addEntry({
        tool: "paraphrase",
        input: "input",
        output: "output",
      });
    });
    await waitFor(() => expect(saveHistoryEntry).toHaveBeenCalledTimes(1));

    let pendingClear;
    await act(async () => {
      pendingClear = result.current.clearAll();
    });
    expect(clearHistory).not.toHaveBeenCalled();

    const saved = row("saved");
    await act(async () => {
      saveRequest.resolve(saved);
      await pendingSave;
    });
    await waitFor(() => expect(clearHistory).toHaveBeenCalledTimes(1));

    await act(async () => {
      await pendingClear;
    });
    expect(result.current.entries).toEqual([]);
  });

  it("does not resurrect a failed delete after a successful clear", async () => {
    const deleteRequest = deferred();
    fetchHistory.mockResolvedValue([row("gone")]);
    deleteHistoryEntry.mockReturnValue(deleteRequest.promise);
    clearHistory.mockResolvedValue(undefined);

    const { result } = await renderHook(() => useHistory("user-1"));
    await waitFor(() =>
      expect(result.current.entries.map((entry) => entry.id)).toEqual(["gone"]),
    );

    let pendingDelete;
    await act(async () => {
      pendingDelete = result.current.removeEntry("gone");
    });

    let pendingClear;
    await act(async () => {
      pendingClear = result.current.clearAll();
    });

    await act(async () => {
      deleteRequest.reject(new Error("delete failed"));
      await pendingDelete;
      await pendingClear;
    });

    expect(result.current.entries).toEqual([]);
    expect(result.current.error).toBe("delete failed");
  });
});
