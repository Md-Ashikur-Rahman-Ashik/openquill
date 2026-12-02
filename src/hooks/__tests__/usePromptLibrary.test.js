jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

import { act, renderHook, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { PROMPT_LIBRARY_STORAGE_KEY } from "../../services/promptLibraryStorage";
import { usePromptLibrary } from "../usePromptLibrary";

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

/** A promise whose settlement the test controls. */
function deferred() {
  let resolve;
  const promise = new Promise((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("usePromptLibrary", () => {
  it("loads saved prompts on mount", async () => {
    await AsyncStorage.setItem(
      PROMPT_LIBRARY_STORAGE_KEY,
      JSON.stringify(["Existing prompt"]),
    );

    const { result } = await renderHook(() => usePromptLibrary());

    await waitFor(() =>
      expect(result.current.prompts).toEqual(["Existing prompt"]),
    );
  });

  it("saves a prompt and persists it", async () => {
    const { result } = await renderHook(() => usePromptLibrary());
    await waitFor(() => expect(result.current.prompts).toEqual([]));

    await act(() => result.current.save("Make it sound like my professor"));

    expect(result.current.prompts).toEqual(["Make it sound like my professor"]);
    await waitFor(() =>
      expect(
        AsyncStorage.getItem(PROMPT_LIBRARY_STORAGE_KEY),
      ).resolves.toContain("Make it sound like my professor"),
    );
  });

  it("prepends the newest prompt", async () => {
    const { result } = await renderHook(() => usePromptLibrary());
    await waitFor(() => expect(result.current.prompts).toEqual([]));

    await act(() => result.current.save("First"));
    await act(() => result.current.save("Second"));

    expect(result.current.prompts).toEqual(["Second", "First"]);
  });

  it("ignores blank and duplicate prompts", async () => {
    const { result } = await renderHook(() => usePromptLibrary());
    await waitFor(() => expect(result.current.prompts).toEqual([]));

    await act(() => result.current.save("Keep me"));
    await act(() => result.current.save("   "));
    await act(() => result.current.save("Keep me"));

    expect(result.current.prompts).toEqual(["Keep me"]);
  });

  it("does not let a late stored library overwrite saved prompts", async () => {
    const load = deferred();
    AsyncStorage.getItem.mockReturnValueOnce(load.promise);

    const { result } = await renderHook(() => usePromptLibrary());
    await act(() => result.current.save("Typed prompt"));

    await act(async () => {
      load.resolve(["Stored earlier"]);
      await load.promise;
      await Promise.resolve();
    });

    expect(result.current.prompts).toEqual(["Typed prompt"]);
  });

  it("removes a prompt and clears storage when empty", async () => {
    await AsyncStorage.setItem(
      PROMPT_LIBRARY_STORAGE_KEY,
      JSON.stringify(["Only one"]),
    );
    const { result } = await renderHook(() => usePromptLibrary());
    await waitFor(() => expect(result.current.prompts).toEqual(["Only one"]));

    await act(() => result.current.remove("Only one"));

    expect(result.current.prompts).toEqual([]);
    await waitFor(() =>
      expect(
        AsyncStorage.getItem(PROMPT_LIBRARY_STORAGE_KEY),
      ).resolves.toBeNull(),
    );
  });
});
