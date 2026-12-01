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
 * Standard base64 encoder that reads a "binary string" (one char per byte, the
 * shape `btoa` expects). Only needed when the runtime has no `btoa`.
 *
 * @param {string} binary
 * @returns {string}
 */
export function binaryStringToBase64(binary) {
  const input = String(binary);
  let output = "";

  for (let index = 0; index < input.length; index += 3) {
    const first = input.charCodeAt(index) & 0xff;
    const hasSecond = index + 1 < input.length;
    const hasThird = index + 2 < input.length;
    const second = hasSecond ? input.charCodeAt(index + 1) & 0xff : 0;
    const third = hasThird ? input.charCodeAt(index + 2) & 0xff : 0;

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
      crypto.subtle.digest = async (algorithm, data) => {
        const name =
          typeof algorithm === "string" ? algorithm : algorithm?.name;

        if (String(name).toUpperCase() !== "SHA-256") {
          throw new Error(`Unsupported digest algorithm: ${name}`);
        }

        const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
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
