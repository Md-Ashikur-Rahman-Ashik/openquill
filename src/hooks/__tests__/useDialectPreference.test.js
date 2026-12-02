jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

import { act, renderHook, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { DEFAULT_DIALECT } from "../../constants";
import { DIALECT_STORAGE_KEY } from "../../services/dialectPreference";
import { useDialectPreference } from "../useDialectPreference";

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

describe("useDialectPreference", () => {
  it("starts on the default dialect", async () => {
    const { result } = await renderHook(() => useDialectPreference());

    expect(result.current.dialect).toBe(DEFAULT_DIALECT);
    await waitFor(() => expect(result.current.dialect).toBe(DEFAULT_DIALECT));
  });

  it("restores a saved dialect on mount", async () => {
    await AsyncStorage.setItem(DIALECT_STORAGE_KEY, "uk");

    const { result } = await renderHook(() => useDialectPreference());

    await waitFor(() => expect(result.current.dialect).toBe("uk"));
  });

  it("does not let a late stored dialect overwrite a chosen one", async () => {
    const load = deferred();
    AsyncStorage.getItem.mockReturnValueOnce(load.promise);

    const { result } = await renderHook(() => useDialectPreference());
    await act(() => result.current.setDialect("uk"));

    await act(async () => {
      load.resolve("au");
      await load.promise;
      await Promise.resolve();
    });

    expect(result.current.dialect).toBe("uk");
  });

  it("ignores a corrupt stored value", async () => {
    await AsyncStorage.setItem(DIALECT_STORAGE_KEY, "not-a-dialect");

    const { result } = await renderHook(() => useDialectPreference());

    await waitFor(() => expect(AsyncStorage.getItem).toHaveBeenCalled());
    expect(result.current.dialect).toBe(DEFAULT_DIALECT);
  });

  it("persists a new selection", async () => {
    const { result } = await renderHook(() => useDialectPreference());

    await act(() => result.current.setDialect("au"));

    expect(result.current.dialect).toBe("au");
    await waitFor(() =>
      expect(AsyncStorage.getItem(DIALECT_STORAGE_KEY)).resolves.toBe("au"),
    );
  });

  it("refuses to store an unknown code", async () => {
    const { result } = await renderHook(() => useDialectPreference());

    await act(() => result.current.setDialect("xx"));

    expect(result.current.dialect).toBe(DEFAULT_DIALECT);
    expect(await AsyncStorage.getItem(DIALECT_STORAGE_KEY)).toBeNull();
  });
});
