jest.mock("expo-speech", () => ({
  getAvailableVoicesAsync: jest.fn(),
  speak: jest.fn(),
  stop: jest.fn(),
}));

import { pickPreferredVoice } from "../useTextToSpeech";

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
