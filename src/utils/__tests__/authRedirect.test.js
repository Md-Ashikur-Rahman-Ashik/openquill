import {
  describeAuthError,
  isCancellationError,
  parseAuthRedirect,
} from "../authRedirect";

describe("parseAuthRedirect", () => {
  it("reads the PKCE code from the query string", () => {
    expect(parseAuthRedirect("openquill://auth-callback?code=abc-123")).toEqual(
      { code: "abc-123", error: "", errorDescription: "" },
    );
  });

  it("reads the code from the fragment when needed", () => {
    expect(
      parseAuthRedirect("openquill://auth-callback#code=from-fragment"),
    ).toEqual({ code: "from-fragment", error: "", errorDescription: "" });
  });

  it("decodes URL-encoded values", () => {
    const redirect = parseAuthRedirect(
      "openquill://auth-callback?error=server_error&error_description=Bad%20things%20happened",
    );
    expect(redirect.error).toBe("server_error");
    expect(redirect.errorDescription).toBe("Bad things happened");
  });

  it("returns empty fields for a URL with no parameters", () => {
    expect(parseAuthRedirect("openquill://auth-callback")).toEqual({
      code: "",
      error: "",
      errorDescription: "",
    });
  });

  it("handles non-string input without throwing", () => {
    expect(parseAuthRedirect(undefined)).toEqual({
      code: "",
      error: "",
      errorDescription: "",
    });
    expect(parseAuthRedirect(null)).toEqual({
      code: "",
      error: "",
      errorDescription: "",
    });
  });
});

describe("isCancellationError", () => {
  it("treats access_denied and user_cancelled as cancellations", () => {
    expect(isCancellationError("access_denied")).toBe(true);
    expect(isCancellationError("user_cancelled")).toBe(true);
  });

  it("does not treat real failures as cancellations", () => {
    expect(isCancellationError("server_error")).toBe(false);
    expect(isCancellationError("")).toBe(false);
  });
});

describe("describeAuthError", () => {
  it("prefers a friendly message for known codes", () => {
    expect(describeAuthError("temporarily_unavailable", "raw")).toMatch(
      /temporarily unavailable/i,
    );
  });

  it("falls back to the provider description", () => {
    expect(describeAuthError("some_new_code", "Provider said no")).toBe(
      "Provider said no",
    );
  });

  it("falls back to a generic message", () => {
    expect(describeAuthError("unknown_code", "")).toMatch(/sign-in failed/i);
    expect(describeAuthError("unknown_code", undefined)).toMatch(
      /sign-in failed/i,
    );
  });
});
