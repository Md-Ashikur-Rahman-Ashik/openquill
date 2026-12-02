jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

import { act, renderHook, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  MAX_CUSTOM_INSTRUCTION_LENGTH,
  PREFERENCE_HYDRATION_TIMEOUT_MS,
} from "../../constants";
import { CUSTOM_INSTRUCTION_STORAGE_KEY } from "../../services/customInstructionPreference";
import { useCustomInstruction } from "../useCustomInstruction";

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

describe("useCustomInstruction", () => {
  it("starts empty when nothing is saved", async () => {
    const { result } = await renderHook(() => useCustomInstruction());

    await waitFor(() => expect(AsyncStorage.getItem).toHaveBeenCalled());
    expect(result.current.instruction).toBe("");
  });

  it("restores a saved instruction on mount", async () => {
    await AsyncStorage.setItem(
      CUSTOM_INSTRUCTION_STORAGE_KEY,
      "Make it a news headline",
    );

    const { result } = await renderHook(() => useCustomInstruction());

    await waitFor(() =>
      expect(result.current.instruction).toBe("Make it a news headline"),
    );
  });

  it("updates immediately and persists after the debounce", async () => {
    const { result } = await renderHook(() => useCustomInstruction());

    await act(() => result.current.setInstruction("Rewrite for a 10-year-old"));

    expect(result.current.instruction).toBe("Rewrite for a 10-year-old");
    await waitFor(() =>
      expect(
        AsyncStorage.getItem(CUSTOM_INSTRUCTION_STORAGE_KEY),
      ).resolves.toBe("Rewrite for a 10-year-old"),
    );
  });

  it("clears the stored value when blanked", async () => {
    await AsyncStorage.setItem(
      CUSTOM_INSTRUCTION_STORAGE_KEY,
      "Old instruction",
    );
    const { result } = await renderHook(() => useCustomInstruction());
    await waitFor(() =>
      expect(result.current.instruction).toBe("Old instruction"),
    );

    await act(() => result.current.setInstruction("   "));

    await waitFor(() =>
      expect(
        AsyncStorage.getItem(CUSTOM_INSTRUCTION_STORAGE_KEY),
      ).resolves.toBeNull(),
    );
  });

  it("falls back to an empty instruction when the stored one never arrives", async () => {
    jest.useFakeTimers();
    try {
      const load = deferred();
      AsyncStorage.getItem.mockReturnValueOnce(load.promise);

      const { result } = await renderHook(() => useCustomInstruction());
      expect(result.current.isHydrated).toBe(false);

      await act(async () => {
        jest.advanceTimersByTime(PREFERENCE_HYDRATION_TIMEOUT_MS);
      });

      expect(result.current.isHydrated).toBe(true);
      expect(result.current.instruction).toBe("");
    } finally {
      jest.useRealTimers();
    }
  });

  it("does not let a late stored value overwrite a typed instruction", async () => {
    const load = deferred();
    AsyncStorage.getItem.mockReturnValueOnce(load.promise);

    const { result } = await renderHook(() => useCustomInstruction());
    await act(() => result.current.setInstruction("Typed first"));

    await act(async () => {
      load.resolve("Stored earlier");
      await load.promise;
      await Promise.resolve();
    });

    expect(result.current.instruction).toBe("Typed first");
  });

  it("caps very long input", async () => {
    const { result } = await renderHook(() => useCustomInstruction());

    await act(() =>
      result.current.setInstruction(
        "a".repeat(MAX_CUSTOM_INSTRUCTION_LENGTH + 50),
      ),
    );

    expect(result.current.instruction).toHaveLength(
      MAX_CUSTOM_INSTRUCTION_LENGTH,
    );
  });
});
