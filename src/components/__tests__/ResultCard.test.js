jest.mock("expo-clipboard", () => ({
  setStringAsync: jest.fn().mockResolvedValue(true),
}));

import { act, fireEvent, render, screen } from "@testing-library/react-native";

import ResultCard from "../ResultCard";

const baseProps = {
  label: "Result",
  isSpeaking: false,
  onSpeakToggle: () => {},
  onClear: () => {},
};

describe("ResultCard copy feedback", () => {
  beforeEach(() => jest.clearAllMocks());

  it("clears the copied message when the displayed result changes", async () => {
    const { rerender } = await render(
      <ResultCard {...baseProps} result="First result" />,
    );

    await act(async () => {
      await fireEvent.press(screen.getByLabelText("Copy"));
    });
    expect(screen.getByText("Copied to clipboard")).toBeTruthy();

    await rerender(<ResultCard {...baseProps} result="Second result" />);

    expect(screen.getByText("Second result")).toBeTruthy();
    expect(screen.queryByText("Copied to clipboard")).toBeNull();
  });
});
