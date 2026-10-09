// `EXPO_PUBLIC_*` values are inlined at build time, so they cannot be mutated
// at runtime in tests. Mock the config module instead to drive the client.
jest.mock("../config", () => ({
  __esModule: true,
  API_PROXY_URL: "",
  GEMINI_API_KEY: "test-key",
  GEMINI_MODEL: "gemini-3.1-flash-lite",
  REQUEST_TIMEOUT_MS: 30000,
  isProxyConfigured: jest.fn(() => false),
}));

import { callGemini } from "../geminiClient";

const config = jest.requireMock("../config");

beforeEach(() => {
  config.API_PROXY_URL = "";
  config.GEMINI_API_KEY = "test-key";
  config.isProxyConfigured.mockImplementation(
    () => config.API_PROXY_URL.trim() !== "",
  );
  global.fetch = jest.fn();
});

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});

describe("callGemini", () => {
  it("throws a configuration error when no key is set", async () => {
    config.GEMINI_API_KEY = "";
    await expect(callGemini("hi")).rejects.toMatchObject({
      code: "missing_key",
    });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("rejects an empty prompt", async () => {
    await expect(callGemini("   ")).rejects.toMatchObject({
      code: "invalid_request",
    });
  });

  it("returns the generated text on success", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "Hello!" }] } }],
      }),
    });

    await expect(callGemini("hi")).resolves.toBe("Hello!");

    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toContain("gemini-3.1-flash-lite");
    // The key must never appear in the URL.
    expect(url).not.toContain("key=");
    expect(url).not.toContain("test-key");
    expect(options.headers["x-goog-api-key"]).toBe("test-key");
    expect(JSON.parse(options.body)).toEqual({
      contents: [{ parts: [{ text: "hi" }] }],
    });
  });

  it("routes through the proxy without sending the key when configured", async () => {
    config.API_PROXY_URL = "https://example.com/proxy";

    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ text: "Proxied" }),
    });

    await expect(callGemini("hi")).resolves.toBe("Proxied");

    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toBe("https://example.com/proxy");
    expect(options.body).toBe(JSON.stringify({ prompt: "hi" }));
    expect(options.body).not.toContain("test-key");
    // No key is sent to the proxy; it holds the key server-side.
    expect(options.headers["x-goog-api-key"]).toBeUndefined();
  });

  it("maps a rate-limit response to a friendly error", async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 429,
      statusText: "Too Many Requests",
      text: async () => "quota exceeded",
    });

    await expect(callGemini("hi")).rejects.toMatchObject({
      code: "http",
      status: 429,
    });
  });

  it("rejects a malformed success response", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
    });

    await expect(callGemini("hi")).rejects.toMatchObject({
      code: "malformed",
    });
  });

  it("reports a blocked prompt", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ promptFeedback: { blockReason: "SAFETY" } }),
    });

    await expect(callGemini("hi")).rejects.toMatchObject({ code: "blocked" });
  });

  it("times out a hanging request", async () => {
    jest.useFakeTimers();
    global.fetch.mockImplementation(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options.signal.addEventListener("abort", () => {
            const error = new Error("Aborted");
            error.name = "AbortError";
            reject(error);
          });
        }),
    );

    const promise = callGemini("hi");
    jest.advanceTimersByTime(30000);
    await expect(promise).rejects.toMatchObject({ code: "timeout" });
  });

  it("reports cancellation when the caller aborts", async () => {
    const controller = new AbortController();
    global.fetch.mockImplementation(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options.signal.addEventListener("abort", () => {
            const error = new Error("Aborted");
            error.name = "AbortError";
            reject(error);
          });
        }),
    );

    const promise = callGemini("hi", { signal: controller.signal });
    controller.abort();
    await expect(promise).rejects.toMatchObject({ code: "aborted" });
  });
});
