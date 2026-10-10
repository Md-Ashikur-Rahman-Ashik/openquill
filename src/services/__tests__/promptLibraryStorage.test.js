jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

import AsyncStorage from "@react-native-async-storage/async-storage";

import { MAX_SAVED_PROMPTS } from "../../constants";
import {
  PROMPT_LIBRARY_STORAGE_KEY,
  loadPromptLibrary,
  savePromptLibrary,
} from "../promptLibraryStorage";

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

describe("promptLibraryStorage", () => {
  it("returns an empty library when nothing is stored", async () => {
    expect(await loadPromptLibrary()).toEqual([]);
  });

  it("round-trips saved prompts", async () => {
    const prompts = [
      "Make it sound like my professor",
      "Simplify the vocabulary",
    ];
    await savePromptLibrary(prompts);

    expect(await loadPromptLibrary()).toEqual(prompts);
    expect(await AsyncStorage.getItem(PROMPT_LIBRARY_STORAGE_KEY)).toContain(
      "Make it sound like my professor",
    );
  });

  it("removes the key instead of storing an empty library", async () => {
    await savePromptLibrary(["A"]);
    await savePromptLibrary([]);

    expect(await AsyncStorage.getItem(PROMPT_LIBRARY_STORAGE_KEY)).toBeNull();
    expect(await loadPromptLibrary()).toEqual([]);
  });

  it("recovers from corrupt stored data", async () => {
    await AsyncStorage.setItem(PROMPT_LIBRARY_STORAGE_KEY, "{not json");

    expect(await loadPromptLibrary()).toEqual([]);
  });

  it("sanitises stored data", async () => {
    await AsyncStorage.setItem(
      PROMPT_LIBRARY_STORAGE_KEY,
      JSON.stringify(["  ", 42, "Valid"]),
    );

    expect(await loadPromptLibrary()).toEqual(["Valid"]);
  });

  it("caps the stored list", async () => {
    const many = Array.from(
      { length: MAX_SAVED_PROMPTS + 3 },
      (_, index) => `p${index}`,
    );
    await savePromptLibrary(many);

    expect(await loadPromptLibrary()).toHaveLength(MAX_SAVED_PROMPTS);
  });
});
