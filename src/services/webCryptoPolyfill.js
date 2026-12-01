import * as ExpoCrypto from "expo-crypto";

/**
 * Minimal Web Crypto shim for React Native.
 *
 * `@supabase/supabase-js` builds its PKCE proof with the browser Web Crypto API
 * (`crypto.getRandomValues` + `crypto.subtle.digest`) and base64-encodes the
 * result with `btoa`. React Native provides none of these, so without a shim
 * supabase-js falls back to a `Math.random`-seeded verifier and the weaker
 * `plain` code-challenge method.
 *
 * `expo-crypto` exposes native equivalents, so this module wires them into the
 * globals supabase-js looks for. Every branch is guarded: a runtime that
 * already supplies Web Crypto (Node under Jest, web, future React Native
 * versions) is left untouched, and any failure to install simply preserves the
 * built-in fallback rather than breaking sign-in.
 */

const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/**
 * Builds the error `btoa` raises for input outside the Latin1 range, using a
 * real `DOMException` where the runtime has one (`btoa` specifies
 * `InvalidCharacterError`) and an equivalently named `Error` otherwise.
 *
 * @returns {Error}
 */
function createInvalidCharacterError() {
  const message =
    "The string to be encoded contains characters outside of the Latin1 range.";

  if (typeof DOMException === "function") {
    return new DOMException(message, "InvalidCharacterError");
  }

  const error = new Error(message);
  error.name = "InvalidCharacterError";
  return error;
}

/**
 * Rejects a code unit `btoa` cannot represent. `btoa` is defined over Latin1
 * bytes, so anything above `0xff` must fail loudly rather than be truncated.
 *
 * @param {number} codeUnit
 */
function assertLatin1(codeUnit) {
  if (codeUnit > 0xff) {
    throw createInvalidCharacterError();
  }
}

/**
 * Standard base64 encoder that reads a "binary string" (one char per byte, the
 * shape `btoa` expects). Only needed when the runtime has no `btoa`.
 *
 * Throws `InvalidCharacterError` when a character exceeds `0xff`, matching
 * `btoa` instead of silently masking the high bits.
 *
 * @param {string} binary
 * @returns {string}
 */
export function binaryStringToBase64(binary) {
  const input = String(binary);
  let output = "";

  for (let index = 0; index < input.length; index += 3) {
    const first = input.charCodeAt(index);
    const hasSecond = index + 1 < input.length;
    const hasThird = index + 2 < input.length;
    const second = hasSecond ? input.charCodeAt(index + 1) : 0;
    const third = hasThird ? input.charCodeAt(index + 2) : 0;

    assertLatin1(first);
    assertLatin1(second);
    assertLatin1(third);

    const triplet = (first << 16) | (second << 8) | third;

    output += BASE64_ALPHABET[(triplet >> 18) & 63];
    output += BASE64_ALPHABET[(triplet >> 12) & 63];
    output += hasSecond ? BASE64_ALPHABET[(triplet >> 6) & 63] : "=";
    output += hasThird ? BASE64_ALPHABET[triplet & 63] : "=";
  }

  return output;
}

/** UTF-8 encoder matching the subset of the `TextEncoder` API Web Crypto uses. */
class Utf8TextEncoder {
  constructor() {
    this.encoding = "utf-8";
  }

  /**
   * @param {string} [input]
   * @returns {Uint8Array}
   */
  encode(input = "") {
    const text = String(input);
    const bytes = [];

    for (let index = 0; index < text.length; index += 1) {
      let codePoint = text.charCodeAt(index);

      if (codePoint < 0x80) {
        bytes.push(codePoint);
      } else if (codePoint < 0x800) {
        bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
      } else if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
        // Surrogate code units are not valid UTF-8. A high surrogate followed
        // by a low one is the only valid combination; everything else in this
        // range (lone high, lone low, or a low followed by a high) is an
        // unpaired surrogate and encodes as U+FFFD.
        const next = text.charCodeAt(index + 1);
        const hasLowSurrogate =
          codePoint <= 0xdbff && next >= 0xdc00 && next <= 0xdfff;

        if (hasLowSurrogate) {
          codePoint = 0x10000 + ((codePoint - 0xd800) << 10) + (next - 0xdc00);
          index += 1;
          bytes.push(
            0xf0 | (codePoint >> 18),
            0x80 | ((codePoint >> 12) & 0x3f),
            0x80 | ((codePoint >> 6) & 0x3f),
            0x80 | (codePoint & 0x3f),
          );
        } else {
          bytes.push(0xef, 0xbf, 0xbd); // unpaired surrogate -> U+FFFD
        }
      } else {
        bytes.push(
          0xe0 | (codePoint >> 12),
          0x80 | ((codePoint >> 6) & 0x3f),
          0x80 | (codePoint & 0x3f),
        );
      }
    }

    return new Uint8Array(bytes);
  }
}

/**
 * Resolves a Web Crypto `BufferSource` to the bytes it denotes.
 *
 * Views are read through their `byteOffset`/`byteLength` window, as the
 * platform does, rather than copied element by element: a `Uint16Array` must
 * contribute the bytes of its backing buffer, and a `DataView` must contribute
 * its visible window instead of collapsing to an empty array.
 *
 * @param {ArrayBuffer | ArrayBufferView} source
 * @returns {Uint8Array}
 */
function toByteView(source) {
  if (ArrayBuffer.isView(source)) {
    return new Uint8Array(source.buffer, source.byteOffset, source.byteLength);
  }

  // Tag check rather than `instanceof` so buffers from another realm (a WebView
  // or iframe) are accepted too.
  const tag = Object.prototype.toString.call(source);
  if (tag === "[object ArrayBuffer]" || tag === "[object SharedArrayBuffer]") {
    return new Uint8Array(source);
  }

  throw new TypeError(
    "The provided value is not of type '(ArrayBuffer or ArrayBufferView)'",
  );
}

let installed = false;

/**
 * Install the shim once per process. Safe to call from module scope.
 */
export function installWebCryptoPolyfill() {
  if (installed) return;
  installed = true;

  try {
    const target = globalThis;

    if (!target.crypto || typeof target.crypto !== "object") {
      target.crypto = {};
    }
    const crypto = target.crypto;

    if (typeof crypto.getRandomValues !== "function") {
      crypto.getRandomValues = (typedArray) =>
        ExpoCrypto.getRandomValues(typedArray);
    }

    // supabase-js only takes the S256 path when `btoa` exists, so provide a
    // correct one when the runtime lacks it.
    if (typeof target.btoa !== "function") {
      target.btoa = binaryStringToBase64;
    }

    if (typeof target.TextEncoder !== "function") {
      target.TextEncoder = Utf8TextEncoder;
    }

    if (!crypto.subtle || typeof crypto.subtle !== "object") {
      crypto.subtle = {};
    }

    if (typeof crypto.subtle.digest !== "function") {
      // Not `async` on purpose: Web Crypto converts its arguments synchronously,
      // so invalid `data` must throw rather than reject.
      crypto.subtle.digest = (algorithm, data) => {
        const bytes = toByteView(data);
        const name =
          typeof algorithm === "string" ? algorithm : algorithm?.name;

        if (String(name).toUpperCase() !== "SHA-256") {
          return Promise.reject(
            new Error(`Unsupported digest algorithm: ${name}`),
          );
        }

        return ExpoCrypto.digest(
          ExpoCrypto.CryptoDigestAlgorithm.SHA256,
          bytes,
        );
      };
    }
  } catch (error) {
    // A partial shim is fine: supabase-js degrades to the `plain` challenge
    // method on its own. Never let a polyfill failure break sign-in.
    console.warn("Unable to install the Web Crypto polyfill:", error);
  }
}

export default installWebCryptoPolyfill;
