module.exports = {
  root: true,
  extends: ["expo", "prettier"],
  ignorePatterns: ["/dist/*", "/node_modules/*", "/.expo/*", "/coverage/*"],
  globals: {
    // Provided by the React Native runtime, not by the browser/node env.
    setTimeout: "readonly",
    clearTimeout: "readonly",
    setInterval: "readonly",
    clearInterval: "readonly",
    AbortController: "readonly",
    AbortSignal: "readonly",
    process: "readonly",
  },
  rules: {
    "no-console": ["warn", { allow: ["warn", "error"] }],
    "react-hooks/exhaustive-deps": "warn",
  },
  overrides: [
    {
      files: ["**/__tests__/**/*.js", "**/*.test.js"],
      env: { jest: true },
      rules: {
        // jest.mock() must be hoisted above imports; that is not an error.
        "import/first": "off",
        // Tests may dynamically require modules after setting env vars.
        "global-require": "off",
      },
    },
  ],
};
