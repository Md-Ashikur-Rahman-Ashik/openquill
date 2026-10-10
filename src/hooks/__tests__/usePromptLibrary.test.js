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

describe("usePromptLibrary", () => {
  it("loads saved prompts on mount", async () => {
    await AsyncStorage.setItem(
      PROMPT_LIBRARY_STORAGE_KEY,
      JSON.stringify(["Existing prompt"]),
    );

    const { result } = renderHook(() => usePromptLibrary());

    await waitFor(() =>
      expect(result.current.prompts).toEqual(["Existing prompt"]),
    );
  });

  it("saves a prompt and persists it", async () => {
    const { result } = renderHook(() => usePromptLibrary());
    await waitFor(() => expect(result.current.prompts).toEqual([]));

    act(() => result.current.save("Make it sound like my professor"));

    expect(result.current.prompts).toEqual(["Make it sound like my professor"]);
    await waitFor(() =>
      expect(
        AsyncStorage.getItem(PROMPT_LIBRARY_STORAGE_KEY),
      ).resolves.toContain("Make it sound like my professor"),
    );
  });

  it("prepends the newest prompt", async () => {
    const { result } = renderHook(() => usePromptLibrary());
    await waitFor(() => expect(result.current.prompts).toEqual([]));

    act(() => result.current.save("First"));
    act(() => result.current.save("Second"));

    expect(result.current.prompts).toEqual(["Second", "First"]);
  });

  it("ignores blank and duplicate prompts", async () => {
    const { result } = renderHook(() => usePromptLibrary());
    await waitFor(() => expect(result.current.prompts).toEqual([]));

    act(() => result.current.save("Keep me"));
    act(() => result.current.save("   "));
    act(() => result.current.save("Keep me"));

    expect(result.current.prompts).toEqual(["Keep me"]);
  });

  it("removes a prompt and clears storage when empty", async () => {
    await AsyncStorage.setItem(
      PROMPT_LIBRARY_STORAGE_KEY,
      JSON.stringify(["Only one"]),
    );
    const { result } = renderHook(() => usePromptLibrary());
    await waitFor(() => expect(result.current.prompts).toEqual(["Only one"]));

    act(() => result.current.remove("Only one"));

    expect(result.current.prompts).toEqual([]);
    await waitFor(() =>
      expect(
        AsyncStorage.getItem(PROMPT_LIBRARY_STORAGE_KEY),
      ).resolves.toBeNull(),
    );
  });
});
