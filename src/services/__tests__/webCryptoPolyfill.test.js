jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  getRandomValues: (typedArray) => {
    for (let index = 0; index < typedArray.length; index += 1) {
      typedArray[index] = index + 1;
    }
    return typedArray;
  },
  // Delegates to Node's own SHA-256 so the shim is checked against a real
  // implementation rather than a hand-written expectation.
  digest: async (_algorithm, data) => {
    const { createHash } = require("crypto");
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    const hash = createHash("sha256").update(Buffer.from(bytes)).digest();
    return hash.buffer.slice(
      hash.byteOffset,
      hash.byteOffset + hash.byteLength,
    );
  },
  __esModule: true,
}));

const nodeCrypto = require("crypto");

import { binaryStringToBase64 } from "../webCryptoPolyfill";

describe("binaryStringToBase64", () => {
  it("matches the standard base64 encoding, including padding", () => {
    for (const input of ["", "a", "ab", "abc", "abcd", "hello world", "~~~"]) {
      expect(binaryStringToBase64(input)).toBe(
        Buffer.from(input, "binary").toString("base64"),
      );
    }
  });

  it("encodes every byte value", () => {
    const allBytes = Array.from({ length: 256 }, (_, index) =>
      String.fromCharCode(index),
    ).join("");
    expect(binaryStringToBase64(allBytes)).toBe(
      Buffer.from(allBytes, "binary").toString("base64"),
    );
  });
});

describe("installWebCryptoPolyfill", () => {
  const globalKeys = ["crypto", "TextEncoder", "btoa"];
  let originalDescriptors;

  beforeAll(() => {
    originalDescriptors = {};
    for (const key of globalKeys) {
      originalDescriptors[key] = Object.getOwnPropertyDescriptor(
        globalThis,
        key,
      );
    }
  });

  beforeEach(() => {
    jest.resetModules();
    // Simulate React Native, which provides none of these globals.
    for (const key of globalKeys) {
      delete globalThis[key];
    }
  });

  afterEach(() => {
    for (const key of globalKeys) {
      const descriptor = originalDescriptors[key];
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });

  it("installs getRandomValues, TextEncoder, btoa and subtle.digest", () => {
    const {
      installWebCryptoPolyfill: install,
    } = require("../webCryptoPolyfill");
    install();

    expect(typeof globalThis.crypto.getRandomValues).toBe("function");
    expect(typeof globalThis.TextEncoder).toBe("function");
    expect(typeof globalThis.btoa).toBe("function");
    expect(typeof globalThis.crypto.subtle.digest).toBe("function");

    const filled = globalThis.crypto.getRandomValues(new Uint32Array(4));
    expect(Array.from(filled)).toEqual([1, 2, 3, 4]);
  });

  it("produces a correct S256 PKCE challenge path", async () => {
    const {
      installWebCryptoPolyfill: install,
    } = require("../webCryptoPolyfill");
    install();

    const verifier = "test-verifier-abc123";
    const encoded = new globalThis.TextEncoder().encode(verifier);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", encoded);

    // The exact transform @supabase/supabase-js applies to the digest.
    const binary = Array.from(new Uint8Array(digest))
      .map((byte) => String.fromCharCode(byte))
      .join("");
    const challenge = globalThis
      .btoa(binary)
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const expected = nodeCrypto
      .createHash("sha256")
      .update(verifier)
      .digest("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    expect(challenge).toBe(expected);
  });

  it("encodes multi-byte characters as UTF-8", () => {
    const {
      installWebCryptoPolyfill: install,
    } = require("../webCryptoPolyfill");
    install();

    const text = "héllo 😀 world";
    const encoded = new globalThis.TextEncoder().encode(text);
    expect(Buffer.from(encoded).equals(Buffer.from(text, "utf8"))).toBe(true);
  });

  it("replaces unpaired surrogates with U+FFFD, like the real TextEncoder", () => {
    const {
      installWebCryptoPolyfill: install,
    } = require("../webCryptoPolyfill");
    install();

    const cases = [
      "\uD800", // lone high surrogate
      "\uDC00", // lone low surrogate
      "\uDFFF", // last low surrogate
      "a\uD800b", // high surrogate followed by a non-surrogate
      "\uD800\uD800", // high surrogate followed by a high surrogate
      "\uDC00\uD800", // reversed pair
      "\uD800\uDC00", // well-formed pair (U+10000)
      "\uDBFF\uDFFF", // well-formed pair (U+10FFFF)
      "x\uDFFF\uD800\uDC00y",
    ];

    for (const text of cases) {
      const encoded = new globalThis.TextEncoder().encode(text);
      expect(Buffer.from(encoded).toString("hex")).toBe(
        Buffer.from(text, "utf8").toString("hex"),
      );
    }
  });

  it("never overwrites an existing Web Crypto implementation", () => {
    const sentinel = { getRandomValues: () => "kept" };
    globalThis.crypto = sentinel;
    const TextEncoderSentinel = function TextEncoderSentinel() {};
    globalThis.TextEncoder = TextEncoderSentinel;

    const {
      installWebCryptoPolyfill: install,
    } = require("../webCryptoPolyfill");
    install();

    expect(globalThis.crypto).toBe(sentinel);
    expect(globalThis.TextEncoder).toBe(TextEncoderSentinel);
  });
});
