jest.mock("expo-speech", () => ({
  getAvailableVoicesAsync: jest.fn().mockResolvedValue([]),
  speak: jest.fn(),
  stop: jest.fn(),
}));

jest.mock("expo-clipboard", () => ({
  setStringAsync: jest.fn().mockResolvedValue(true),
}));

// The dialect preference is persisted with AsyncStorage; the library's
// in-memory Jest mock keeps the app renderable without a native module.
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

// The AI call is mocked so tests control the generated output.
jest.mock("../src/services/geminiClient", () => ({
  callGemini: jest.fn(),
}));

// Mutable history state the Supabase stub reads at call time. The `mock`
// prefix is required for jest.mock factories to close over it.
const mockHistory = {
  rows: [],
  insertResult: { data: null, error: null },
  lastInsert: null,
  deletedFilter: null,
};

// The real Supabase client is built from environment variables at import time.
// Mock it so tests can drive the restored session instead of hitting the
// network, and so the app can be rendered signed in and signed out.
jest.mock("../src/services/supabase", () => ({
  __esModule: true,
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(),
      signInWithOAuth: jest.fn(),
      exchangeCodeForSession: jest.fn(),
      signOut: jest.fn(),
      startAutoRefresh: jest.fn(),
      stopAutoRefresh: jest.fn(),
    },
    // Minimal PostgREST builder used by the history service.
    from: jest.fn(() => ({
      select: jest.fn(() => ({
        order: jest.fn(() => ({
          limit: jest
            .fn()
            .mockImplementation(() =>
              Promise.resolve({ data: mockHistory.rows, error: null }),
            ),
        })),
      })),
      insert: jest.fn((row) => {
        mockHistory.lastInsert = row;
        return {
          select: jest.fn(() => ({
            single: jest
              .fn()
              .mockImplementation(() =>
                Promise.resolve(mockHistory.insertResult),
              ),
          })),
        };
      }),
      delete: jest.fn(() => ({
        eq: jest.fn((column, value) => {
          mockHistory.deletedFilter = { column, value };
          return Promise.resolve({ error: null });
        }),
      })),
    })),
  },
}));

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Speech from "expo-speech";

import App from "../App";
import { DIALECT_STORAGE_KEY } from "../src/services/dialectPreference";
import { PROMPT_LIBRARY_STORAGE_KEY } from "../src/services/promptLibraryStorage";
import { callGemini } from "../src/services/geminiClient";
import { supabase as mockSupabase } from "../src/services/supabase";

const SIGNED_IN_SESSION = {
  access_token: "token",
  user: {
    id: "user-1",
    email: "writer@example.com",
    user_metadata: { full_name: "Ada Writer" },
  },
};

const NEXT_SESSION = {
  ...SIGNED_IN_SESSION,
  user: {
    id: "user-2",
    email: "next@example.com",
    user_metadata: { full_name: "Bea Writer" },
  },
};

// Captured from the mocked Supabase client so a test can simulate the auth
// event that signs a different user in.
let mockAuthChangeHandler = null;

const HISTORY_ROW = {
  id: "row-1",
  tool: "paraphrase",
  mode: "Formal",
  source_language: null,
  target_language: null,
  detected_language: null,
  input: "Saved original",
  output: "Saved output",
  created_at: new Date().toISOString(),
};

/** Arrange the mocked client to restore the given session on mount. */
function mockRestoredSession(session) {
  mockSupabase.auth.getSession.mockResolvedValue({
    data: { session },
    error: null,
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockHistory.rows = [];
  mockHistory.insertResult = { data: null, error: null };
  mockHistory.lastInsert = null;
  mockHistory.deletedFilter = null;
  mockRestoredSession(SIGNED_IN_SESSION);
  mockAuthChangeHandler = null;
  mockSupabase.auth.onAuthStateChange.mockImplementation((handler) => {
    mockAuthChangeHandler = handler;
    return { data: { subscription: { unsubscribe: jest.fn() } } };
  });
  mockSupabase.auth.signOut.mockResolvedValue({ error: null });
});

describe("App", () => {
  it("renders the header, tools, and primary action once signed in", async () => {
    await render(<App />);
    expect(await screen.findByText("OpenQuill")).toBeTruthy();
    expect(screen.getByText("Paraphraser")).toBeTruthy();
    expect(screen.getByText("PARAPHRASE")).toBeTruthy();
    // History is reachable from the header, and loads the (empty) list.
    expect(screen.getByLabelText("Open history")).toBeTruthy();
    await waitFor(() =>
      expect(mockSupabase.from).toHaveBeenCalledWith("history"),
    );
  });

  it("counts words as the user types", async () => {
    await render(<App />);
    await fireEvent.changeText(
      await screen.findByPlaceholderText("Type your text here"),
      "hello world",
    );
    expect(screen.getByText("2 words")).toBeTruthy();
  });

  it("shows the translator language controls when that tool is selected", async () => {
    await render(<App />);
    await fireEvent.press(await screen.findByLabelText("Translator tool"));
    expect(screen.getByText("FROM")).toBeTruthy();
    expect(screen.getByText("TO")).toBeTruthy();
    expect(screen.getByText("TRANSLATE")).toBeTruthy();
  });

  it("shows the signed-in account and signs out on request", async () => {
    await render(<App />);
    expect(await screen.findByText("Ada Writer")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Sign out"));

    await waitFor(() => expect(mockSupabase.auth.signOut).toHaveBeenCalled());
  });

  it("saves a generated result to Supabase history", async () => {
    callGemini.mockResolvedValue("Generated output");
    mockHistory.insertResult = { data: HISTORY_ROW, error: null };

    await render(<App />);
    await fireEvent.changeText(
      await screen.findByPlaceholderText("Type your text here"),
      "Original text",
    );
    await fireEvent.press(screen.getByText("PARAPHRASE"));

    await waitFor(() => expect(mockHistory.lastInsert).not.toBeNull());

    expect(mockHistory.lastInsert).toMatchObject({
      user_id: "user-1",
      tool: "paraphrase",
      mode: "Simple",
      input: "Original text",
      output: "Generated output",
    });
  });

  it("opens the history drawer and shows the empty state", async () => {
    await render(<App />);
    await fireEvent.press(await screen.findByLabelText("Open history"));
    expect(await screen.findByText(/No saved results yet/)).toBeTruthy();
  });

  it("shows the dialect switcher and applies the chosen dialect to the prompt", async () => {
    callGemini.mockResolvedValue("Generated output");

    await render(<App />);
    await fireEvent.press(
      await screen.findByLabelText("British English dialect"),
    );
    await fireEvent.changeText(
      await screen.findByPlaceholderText("Type your text here"),
      "Original text",
    );
    await fireEvent.press(screen.getByText("PARAPHRASE"));

    await waitFor(() => expect(callGemini).toHaveBeenCalled());
    expect(callGemini.mock.calls[0][0]).toContain("Write in British English");
  });

  it("waits for the saved dialect before sending the first request", async () => {
    const defaultGetItem = AsyncStorage.getItem.getMockImplementation();
    let resolveDialect;
    const dialectLoad = new Promise((resolve) => {
      resolveDialect = resolve;
    });
    AsyncStorage.getItem.mockImplementation((key, ...args) =>
      key === DIALECT_STORAGE_KEY ? dialectLoad : defaultGetItem(key, ...args),
    );

    try {
      callGemini.mockResolvedValue("Generated output");

      await render(<App />);
      await fireEvent.changeText(
        await screen.findByPlaceholderText("Type your text here"),
        "Original text",
      );

      await fireEvent.press(screen.getByText("PARAPHRASE"));
      expect(callGemini).not.toHaveBeenCalled();

      await act(async () => {
        resolveDialect("uk");
        await dialectLoad;
      });
      await waitFor(() =>
        expect(
          screen.getByLabelText("PARAPHRASE").props.accessibilityState.disabled,
        ).toBe(false),
      );

      await fireEvent.press(screen.getByText("PARAPHRASE"));
      await waitFor(() => expect(callGemini).toHaveBeenCalled());
    } finally {
      AsyncStorage.getItem.mockImplementation(defaultGetItem);
    }
  });

  it("applies the default dialect to the grammar checker", async () => {
    callGemini.mockResolvedValue("Corrected text");

    await render(<App />);
    await fireEvent.press(await screen.findByLabelText("Grammar tool"));
    await fireEvent.changeText(
      await screen.findByPlaceholderText("Type your text here"),
      "teh cat",
    );
    await fireEvent.press(screen.getByText("CHECK GRAMMAR"));

    await waitFor(() => expect(callGemini).toHaveBeenCalled());
    expect(callGemini.mock.calls[0][0]).toContain("Write in American English");
  });

  it("offers the dialect switcher only when translating into English", async () => {
    await render(<App />);
    await fireEvent.press(await screen.findByLabelText("Translator tool"));

    // The default target is Spanish, so English conventions do not apply.
    expect(screen.queryByText("English Dialect:")).toBeNull();

    await fireEvent.press(screen.getByLabelText("Target language: Español"));
    await fireEvent.press(await screen.findByLabelText("English"));

    expect(screen.getByText("English Dialect:")).toBeTruthy();
  });

  it("reveals a custom instruction field when Custom mode is selected", async () => {
    await render(<App />);
    await fireEvent.press(await screen.findByLabelText("Custom mode"));

    expect(screen.getByLabelText("Custom instruction")).toBeTruthy();
    // Preset modes stay available alongside it.
    expect(screen.getByLabelText("Formal mode")).toBeTruthy();
  });

  it("sends the writer's custom instruction in the paraphrase prompt", async () => {
    callGemini.mockResolvedValue("Rewritten text");

    await render(<App />);
    await fireEvent.press(await screen.findByLabelText("Custom mode"));
    await fireEvent.changeText(
      screen.getByLabelText("Custom instruction"),
      "Rewrite this for a 10-year-old",
    );
    await fireEvent.changeText(
      await screen.findByPlaceholderText("Type your text here"),
      "Original text",
    );
    await fireEvent.press(screen.getByText("PARAPHRASE"));

    await waitFor(() => expect(callGemini).toHaveBeenCalled());
    const prompt = callGemini.mock.calls[0][0];
    expect(prompt).toContain("Rewrite this for a 10-year-old");
    expect(prompt).toContain("<custom_instruction>");
  });

  it("keeps the action disabled in Custom mode until an instruction is typed", async () => {
    await render(<App />);
    await fireEvent.press(await screen.findByLabelText("Custom mode"));
    await fireEvent.changeText(
      await screen.findByPlaceholderText("Type your text here"),
      "Original text",
    );

    expect(
      screen.getByLabelText("PARAPHRASE").props.accessibilityState.disabled,
    ).toBe(true);

    await fireEvent.changeText(
      screen.getByLabelText("Custom instruction"),
      "Simplify the vocabulary",
    );

    expect(
      screen.getByLabelText("PARAPHRASE").props.accessibilityState.disabled,
    ).toBe(false);
  });

  it("applies a custom instruction to the summarizer too", async () => {
    callGemini.mockResolvedValue("Headline summary");

    await render(<App />);
    await fireEvent.press(await screen.findByLabelText("Summarizer tool"));
    await fireEvent.press(screen.getByLabelText("Custom mode"));
    await fireEvent.changeText(
      screen.getByLabelText("Custom instruction"),
      "Make it sound like a news headline",
    );
    await fireEvent.changeText(
      await screen.findByPlaceholderText("Type your text here"),
      "Some long text",
    );
    await fireEvent.press(screen.getByText("SUMMARIZE"));

    await waitFor(() => expect(callGemini).toHaveBeenCalled());
    expect(callGemini.mock.calls[0][0]).toContain(
      "Make it sound like a news headline",
    );
  });

  it("shows an empty prompt library in Custom mode", async () => {
    await render(<App />);
    await fireEvent.press(await screen.findByLabelText("Custom mode"));

    expect(screen.getByText("Prompt library:")).toBeTruthy();
    expect(screen.getByText(/reuse them in one tap/)).toBeTruthy();
  });

  it("saves the current instruction to the prompt library", async () => {
    await render(<App />);
    await fireEvent.press(await screen.findByLabelText("Custom mode"));
    await fireEvent.changeText(
      screen.getByLabelText("Custom instruction"),
      "Make it sound like my professor",
    );

    await fireEvent.press(
      screen.getByLabelText("Save instruction to prompt library"),
    );

    await fireEvent.press(
      await screen.findByLabelText(
        "Use prompt: Make it sound like my professor",
      ),
    );
    expect(
      screen.getByDisplayValue("Make it sound like my professor"),
    ).toBeTruthy();
    expect(await AsyncStorage.getItem(PROMPT_LIBRARY_STORAGE_KEY)).toContain(
      "Make it sound like my professor",
    );
  });

  it("reuses a saved prompt in one tap", async () => {
    await AsyncStorage.setItem(
      PROMPT_LIBRARY_STORAGE_KEY,
      JSON.stringify(["Simplify the vocabulary"]),
    );

    await render(<App />);
    await fireEvent.press(await screen.findByLabelText("Custom mode"));
    await fireEvent.changeText(
      await screen.findByPlaceholderText("Type your text here"),
      "Original text",
    );

    await fireEvent.press(
      screen.getByLabelText("Use prompt: Simplify the vocabulary"),
    );

    expect(screen.getByDisplayValue("Simplify the vocabulary")).toBeTruthy();
  });

  it("deletes a prompt from the library", async () => {
    await AsyncStorage.setItem(
      PROMPT_LIBRARY_STORAGE_KEY,
      JSON.stringify(["Old prompt"]),
    );

    await render(<App />);
    await fireEvent.press(await screen.findByLabelText("Custom mode"));

    await fireEvent.press(screen.getByLabelText("Delete prompt: Old prompt"));

    await waitFor(() =>
      expect(screen.queryByLabelText("Use prompt: Old prompt")).toBeNull(),
    );
    expect(await AsyncStorage.getItem(PROMPT_LIBRARY_STORAGE_KEY)).toBeNull();
  });

  it("does not offer to save a blank instruction", async () => {
    await render(<App />);
    await fireEvent.press(await screen.findByLabelText("Custom mode"));

    expect(
      screen.getByLabelText("Save instruction to prompt library").props
        .accessibilityState.disabled,
    ).toBe(true);
  });

  it("restores input, output, and settings from a history entry", async () => {
    mockHistory.rows = [HISTORY_ROW];

    await render(<App />);
    await fireEvent.press(await screen.findByLabelText("Open history"));
    await fireEvent.press(
      await screen.findByLabelText(/Open Paraphraser result: Saved original/),
    );

    expect(screen.getByDisplayValue("Saved original")).toBeTruthy();
    expect(screen.getByText("Saved output")).toBeTruthy();
    // Paraphrase's saved mode is reflected in the mode selector.
    expect(screen.getByLabelText("Formal mode")).toBeTruthy();
  });

  it("aborts an in-flight AI request when the session ends", async () => {
    let requestSignal = null;
    callGemini.mockImplementation((_prompt, { signal }) => {
      requestSignal = signal;
      return new Promise(() => {});
    });

    await render(<App />);
    await fireEvent.changeText(
      await screen.findByPlaceholderText("Type your text here"),
      "Private draft",
    );
    await fireEvent.press(screen.getByText("PARAPHRASE"));
    await waitFor(() => expect(requestSignal).not.toBeNull());

    await fireEvent.press(screen.getByLabelText("Sign out"));
    expect(await screen.findByText("Sign in to continue")).toBeTruthy();

    expect(requestSignal.aborted).toBe(true);
  });

  it("does not carry text, results, or speech into the next session", async () => {
    callGemini.mockResolvedValue("Generated output");

    await render(<App />);
    await fireEvent.changeText(
      await screen.findByPlaceholderText("Type your text here"),
      "Private draft",
    );
    await fireEvent.press(screen.getByText("PARAPHRASE"));
    expect(await screen.findByText("Generated output")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Sign out"));
    expect(await screen.findByText("Sign in to continue")).toBeTruthy();
    expect(Speech.stop).toHaveBeenCalled();

    // Simulate a different Google account signing in on the same device.
    await act(async () => {
      mockAuthChangeHandler("SIGNED_IN", NEXT_SESSION);
    });

    expect(await screen.findByText("Bea Writer")).toBeTruthy();
    expect(screen.queryByDisplayValue("Private draft")).toBeNull();
    expect(screen.queryByText("Generated output")).toBeNull();
    expect(screen.getByPlaceholderText("Type your text here").props.value).toBe(
      "",
    );
  });

  it("deletes a history entry through the drawer", async () => {
    mockHistory.rows = [HISTORY_ROW];

    await render(<App />);
    await fireEvent.press(await screen.findByLabelText("Open history"));
    await fireEvent.press(
      await screen.findByLabelText(/Delete Paraphraser result: Saved original/),
    );

    await waitFor(() =>
      expect(mockHistory.deletedFilter).toEqual({
        column: "id",
        value: "row-1",
      }),
    );
  });
});

describe("App (signed out)", () => {
  it("gates the tools behind Google sign-in", async () => {
    mockRestoredSession(null);
    await render(<App />);

    expect(await screen.findByText("Sign in to continue")).toBeTruthy();
    expect(screen.getByLabelText("Continue with Google")).toBeTruthy();
    // The writing tools must not be reachable while signed out.
    expect(screen.queryByText("PARAPHRASE")).toBeNull();
    expect(screen.queryByText("Paraphraser")).toBeNull();
  });
});
