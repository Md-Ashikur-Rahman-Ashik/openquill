jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

import { act, renderHook, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { MAX_CUSTOM_INSTRUCTION_LENGTH } from "../../constants";
import { CUSTOM_INSTRUCTION_STORAGE_KEY } from "../../services/customInstructionPreference";
import { useCustomInstruction } from "../useCustomInstruction";

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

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
