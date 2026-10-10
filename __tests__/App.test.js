jest.mock("expo-speech", () => ({
  getAvailableVoicesAsync: jest.fn().mockResolvedValue([]),
  speak: jest.fn(),
  stop: jest.fn(),
}));

jest.mock("expo-clipboard", () => ({
  setStringAsync: jest.fn().mockResolvedValue(true),
}));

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
  },
}));

import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import App from "../App";
import { supabase as mockSupabase } from "../src/services/supabase";

const SIGNED_IN_SESSION = {
  access_token: "token",
  user: {
    id: "user-1",
    email: "writer@example.com",
    user_metadata: { full_name: "Ada Writer" },
  },
};

/** Arrange the mocked client to restore the given session on mount. */
function mockRestoredSession(session) {
  mockSupabase.auth.getSession.mockResolvedValue({
    data: { session },
    error: null,
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRestoredSession(SIGNED_IN_SESSION);
  mockSupabase.auth.onAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: jest.fn() } },
  });
  mockSupabase.auth.signOut.mockResolvedValue({ error: null });
});

describe("App", () => {
  it("renders the header, tools, and primary action once signed in", async () => {
    render(<App />);
    expect(await screen.findByText("OpenQuill")).toBeTruthy();
    expect(screen.getByText("Paraphraser")).toBeTruthy();
    expect(screen.getByText("PARAPHRASE")).toBeTruthy();
  });

  it("counts words as the user types", async () => {
    render(<App />);
    fireEvent.changeText(
      await screen.findByPlaceholderText("Type your text here"),
      "hello world",
    );
    expect(screen.getByText("2 words")).toBeTruthy();
  });

  it("shows the translator language controls when that tool is selected", async () => {
    render(<App />);
    fireEvent.press(await screen.findByLabelText("Translator tool"));
    expect(screen.getByText("FROM")).toBeTruthy();
    expect(screen.getByText("TO")).toBeTruthy();
    expect(screen.getByText("TRANSLATE")).toBeTruthy();
  });

  it("shows the signed-in account and signs out on request", async () => {
    render(<App />);
    expect(await screen.findByText("Ada Writer")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("Sign out"));

    await waitFor(() => expect(mockSupabase.auth.signOut).toHaveBeenCalled());
  });
});

describe("App (signed out)", () => {
  it("gates the tools behind Google sign-in", async () => {
    mockRestoredSession(null);
    render(<App />);

    expect(await screen.findByText("Sign in to continue")).toBeTruthy();
    expect(screen.getByLabelText("Continue with Google")).toBeTruthy();
    // The writing tools must not be reachable while signed out.
    expect(screen.queryByText("PARAPHRASE")).toBeNull();
    expect(screen.queryByText("Paraphraser")).toBeNull();
  });
});
