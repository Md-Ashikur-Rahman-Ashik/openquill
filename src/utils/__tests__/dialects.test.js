import { DEFAULT_DIALECT, DIALECTS } from "../../constants";
import {
  findDialect,
  getDialectLabel,
  getDialectName,
  isDialect,
  resolveDialect,
} from "../dialects";

describe("dialect helpers", () => {
  it("recognises every configured dialect", () => {
    DIALECTS.forEach((dialect) => {
      expect(isDialect(dialect.code)).toBe(true);
    });
  });

  it("rejects unknown or missing codes", () => {
    expect(isDialect("xx")).toBe(false);
    expect(isDialect(undefined)).toBe(false);
    expect(isDialect(null)).toBe(false);
    expect(isDialect(42)).toBe(false);
  });

  it("names known dialects and falls back to the raw code", () => {
    expect(getDialectName("uk")).toBe("British English");
    expect(getDialectName("zz")).toBe("zz");
  });

  it("labels known dialects and falls back to the raw code", () => {
    expect(getDialectLabel("au")).toBe("AU");
    expect(getDialectLabel("zz")).toBe("zz");
  });

  it("resolves unknown codes to the default", () => {
    expect(resolveDialect("ca")).toBe("ca");
    expect(resolveDialect("nonsense")).toBe(DEFAULT_DIALECT);
    expect(resolveDialect(undefined)).toBe(DEFAULT_DIALECT);
  });

  it("finds a dialect by code", () => {
    expect(findDialect("ca")).toMatchObject({ code: "ca", label: "CA" });
    expect(findDialect("nope")).toBeUndefined();
  });
});
