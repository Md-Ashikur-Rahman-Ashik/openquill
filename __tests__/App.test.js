jest.mock("expo-speech", () => ({
  getAvailableVoicesAsync: jest.fn().mockResolvedValue([]),
  speak: jest.fn(),
  stop: jest.fn(),
}));

jest.mock("expo-clipboard", () => ({
  setStringAsync: jest.fn().mockResolvedValue(true),
}));

import { fireEvent, render, screen } from "@testing-library/react-native";

import App from "../App";

describe("App", () => {
  it("renders the header, tools, and primary action", () => {
    render(<App />);
    expect(screen.getByText("OpenQuill")).toBeTruthy();
    expect(screen.getByText("Paraphraser")).toBeTruthy();
    expect(screen.getByText("PARAPHRASE")).toBeTruthy();
  });

  it("counts words as the user types", () => {
    render(<App />);
    fireEvent.changeText(
      screen.getByPlaceholderText("Type your text here"),
      "hello world",
    );
    expect(screen.getByText("2 words")).toBeTruthy();
  });

  it("shows the translator language controls when that tool is selected", () => {
    render(<App />);
    fireEvent.press(screen.getByLabelText("Translator tool"));
    expect(screen.getByText("FROM")).toBeTruthy();
    expect(screen.getByText("TO")).toBeTruthy();
    expect(screen.getByText("TRANSLATE")).toBeTruthy();
  });
});
