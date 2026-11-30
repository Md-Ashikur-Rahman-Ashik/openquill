const expoConfig = require("eslint-config-expo/flat");
const prettierConfig = require("eslint-config-prettier/flat");
const globals = require("globals");

module.exports = [
  ...expoConfig,
  {
    ignores: ["dist/**", "node_modules/**", ".expo/**", "coverage/**"],
  },
  {
    rules: {
      // Turn off every rule that conflicts with Prettier, then re-apply the
      // project's own style rules.
      ...prettierConfig.rules,
      "no-console": ["warn", { allow: ["warn", "error"] }],
      "react-hooks/exhaustive-deps": "warn",
      // React Compiler lint: the hooks intentionally set loading state when a
      // fetch starts on mount. Revisit with a real data layer, not now.
      "react-hooks/set-state-in-effect": "off",
    },
  },
  {
    files: ["**/__tests__/**/*.js", "**/*.test.js"],
    languageOptions: {
      globals: {
        // Provided by Jest and Node when the suite runs.
        ...globals.jest,
        Buffer: "readonly",
      },
    },
    rules: {
      // jest.mock() must be hoisted above imports; that is not an error.
      "import/first": "off",
      // Tests may dynamically require modules after setting env vars.
      "global-require": "off",
    },
  },
];
