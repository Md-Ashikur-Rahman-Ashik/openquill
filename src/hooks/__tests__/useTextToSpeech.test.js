jest.mock("expo-speech", () => ({
  getAvailableVoicesAsync: jest.fn(),
  speak: jest.fn(),
  stop: jest.fn(),
}));

import { act, renderHook, waitFor } from "@testing-library/react-native";
import * as Speech from "expo-speech";

import { pickPreferredVoice, useTextToSpeech } from "../useTextToSpeech";

const voice = (name, language) => ({
  name,
  language,
  identifier: `id:${name}`,
});

describe("pickPreferredVoice", () => {
  it("returns undefined when there are no English voices", () => {
    expect(pickPreferredVoice([voice("Amelie", "fr-FR")])).toBeUndefined();
    expect(pickPreferredVoice([])).toBeUndefined();
    expect(pickPreferredVoice(undefined)).toBeUndefined();
  });

  it("prefers a male English voice", () => {
    const voices = [
      voice("Samantha", "en-US"),
      voice("Daniel", "en-GB"),
      voice("Karen", "en-AU"),
    ];
    expect(pickPreferredVoice(voices).name).toBe("Daniel");
  });

  it("falls back to the last English voice when no male hint matches", () => {
    const voices = [voice("Samantha", "en-US"), voice("Karen", "en-AU")];
    expect(pickPreferredVoice(voices).name).toBe("Karen");
  });

  it("ignores non-English voices when matching hints", () => {
    const voices = [voice("Male French", "fr-FR"), voice("Samantha", "en-US")];
    expect(pickPreferredVoice(voices).name).toBe("Samantha");
  });
});

describe("useTextToSpeech playback state", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Speech.getAvailableVoicesAsync.mockResolvedValue([]);
  });

  it("ignores a late callback from a stopped utterance after a new one starts", async () => {
    const { result } = await renderHook(() => useTextToSpeech());
    await waitFor(() =>
      expect(Speech.getAvailableVoicesAsync).toHaveBeenCalled(),
    );

    await act(() => result.current.speak("first result"));
    expect(result.current.isSpeaking).toBe(true);
    const firstOptions = Speech.speak.mock.calls[0][1];

    await act(() => result.current.stop());
    expect(result.current.isSpeaking).toBe(false);

    await act(() => result.current.speak("second result"));
    expect(result.current.isSpeaking).toBe(true);
    const secondOptions = Speech.speak.mock.calls[1][1];

    // Native events from the stopped utterance arrive after the new utterance
    // starts. They must not flip the new speaking state to false.
    await act(() => firstOptions.onStopped());
    expect(result.current.isSpeaking).toBe(true);

    await act(() => secondOptions.onDone());
    expect(result.current.isSpeaking).toBe(false);
  });

  it("stops speech on unmount", async () => {
    const { unmount } = await renderHook(() => useTextToSpeech());
    await waitFor(() =>
      expect(Speech.getAvailableVoicesAsync).toHaveBeenCalled(),
    );

    await act(() => unmount());
    expect(Speech.stop).toHaveBeenCalled();
  });
});
