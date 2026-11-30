import {
  API_PROXY_URL,
  GEMINI_API_KEY,
  GEMINI_MODEL,
  REQUEST_TIMEOUT_MS,
  isProxyConfigured,
} from "./config";

const GOOGLE_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models";

/** Error type carrying a stable machine-readable code. */
export class GeminiError extends Error {
  /**
   * @param {string} message
   * @param {{ code?: string, status?: number }} [options]
   */
  constructor(message, { code = "unknown", status } = {}) {
    super(message);
    this.name = "GeminiError";
    this.code = code;
    this.status = status;
  }
}

function buildDirectUrl() {
  return `${GOOGLE_ENDPOINT}/${encodeURIComponent(GEMINI_MODEL)}:generateContent`;
}

function messageForStatus(status, statusText) {
  if (status === 400)
    return "The request was rejected. Please shorten or adjust your text.";
  if (status === 401 || status === 403) {
    return "The AI service rejected the credentials. Check your API key or proxy configuration.";
  }
  if (status === 404) {
    return `The model "${GEMINI_MODEL}" is not available for this API key.`;
  }
  if (status === 429) {
    return "Too many requests right now. Please wait a moment and try again.";
  }
  if (status >= 500) {
    return "The AI service is temporarily unavailable. Please try again shortly.";
  }
  return `Request failed (${status}${statusText ? ` ${statusText}` : ""}).`;
}

async function readErrorDetail(response) {
  try {
    return await response.text();
  } catch {
    return "";
  }
}

function extractDirectText(data) {
  if (data?.promptFeedback?.blockReason) {
    throw new GeminiError("The AI declined to process this text.", {
      code: "blocked",
    });
  }

  const candidate = data?.candidates?.[0];
  const text = candidate?.content?.parts?.[0]?.text;

  if (typeof text === "string" && text.trim() !== "") {
    return text;
  }

  if (candidate?.finishReason === "SAFETY") {
    throw new GeminiError("The response was blocked by safety filters.", {
      code: "blocked",
    });
  }

  throw new GeminiError(
    "Unexpected response from the AI service. Please try again.",
    { code: "malformed" },
  );
}

function extractProxyText(data) {
  const text = data?.text ?? data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text === "string" && text.trim() !== "") {
    return text;
  }
  throw new GeminiError(
    "Unexpected response from the AI proxy. Please try again.",
    { code: "malformed" },
  );
}

/**
 * Send a prompt to Gemini (directly or through a configured proxy).
 *
 * @param {string} prompt
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<string>} The generated text.
 */
export async function callGemini(prompt, { signal } = {}) {
  if (typeof prompt !== "string" || prompt.trim() === "") {
    throw new GeminiError("No prompt was provided.", {
      code: "invalid_request",
    });
  }

  const useProxy = isProxyConfigured();

  if (
    !useProxy &&
    (typeof GEMINI_API_KEY !== "string" || GEMINI_API_KEY.trim() === "")
  ) {
    throw new GeminiError(
      "No Gemini API key is configured. Add EXPO_PUBLIC_GEMINI_API_KEY to your .env file.",
      { code: "missing_key" },
    );
  }

  if (signal?.aborted) {
    throw new GeminiError("Request cancelled.", { code: "aborted" });
  }

  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  const forwardAbort = () => controller.abort();
  signal?.addEventListener("abort", forwardAbort, { once: true });

  // The key goes in a header, never a query string: query strings leak into
  // logs and proxies, and the `?key=` form was observed to hang against the
  // live endpoint while the header form returned 200.
  const headers = { "Content-Type": "application/json" };
  if (!useProxy) {
    headers["x-goog-api-key"] = GEMINI_API_KEY;
  }

  try {
    const response = await fetch(useProxy ? API_PROXY_URL : buildDirectUrl(), {
      method: "POST",
      headers,
      body: JSON.stringify(
        useProxy ? { prompt } : { contents: [{ parts: [{ text: prompt }] }] },
      ),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await readErrorDetail(response);
      console.warn(
        `Gemini request failed (${response.status}): ${detail}`.trim(),
      );
      throw new GeminiError(
        messageForStatus(response.status, response.statusText),
        {
          code: "http",
          status: response.status,
        },
      );
    }

    let data;
    try {
      data = await response.json();
    } catch {
      throw new GeminiError(
        "The AI service returned an unreadable response. Please try again.",
        { code: "malformed" },
      );
    }

    if (data?.error) {
      throw new GeminiError(
        data.error.message || "The AI service returned an error.",
        { code: "api" },
      );
    }

    return useProxy ? extractProxyText(data) : extractDirectText(data);
  } catch (error) {
    if (error instanceof GeminiError) throw error;

    if (error?.name === "AbortError") {
      throw new GeminiError(
        timedOut
          ? "The request timed out. Please try again."
          : "Request cancelled.",
        { code: timedOut ? "timeout" : "aborted" },
      );
    }

    console.warn("Gemini request error:", error);
    throw new GeminiError(
      "Could not reach the AI service. Check your internet connection.",
      { code: "network" },
    );
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener("abort", forwardAbort);
  }
}

export default callGemini;
