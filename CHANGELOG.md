# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Security

- Overrode `glob` to 14.0.2 and `minimatch` to 11.0.1 to clear the moderate
  denial-of-service advisories GHSA-3g3m-2fjr-6pw4 and GHSA-g3hv-75wg-m249 in
  build and test tooling.

### Fixed

- Restored React 19.3.0, the version Expo SDK 58 pins, after 19.3.1 broke
  `expo install --check`. Dependabot no longer proposes React or React Native
  versions, since Expo owns those pins.

## [1.1.0] - 2026-11-30

Upgrades the app to Expo SDK 58. No user-facing behaviour changes; the
breaking parts are for contributors and self-hosters, who now need Node 24
(or 22.13+) and the new toolchain.

### Added

- **CodeQL** code scanning, **dependency review** on pull requests, categorized
  release notes, and Dependabot guardrails against standalone major bumps of
  Expo-managed packages.
- `ARCHITECTURE.md` documenting the AI request lifecycle, the PKCE sign-in
  flow, and the row level security model, plus `SUPPORT.md`, `CITATION.cff`,
  and a maintainer checklist in `docs/MAINTAINERS.md`.
- `expo-system-ui`, so the configured light interface style is honoured on
  Android.

### Changed

- Upgraded to **Expo SDK 58** (React 19.3, React Native 0.88, New
  Architecture), including AsyncStorage 2.2, the `expo-splash-screen` plugin,
  `expo-asset`, and the SDK-matched `expo-*` modules.
- Node.js baseline is now 22.13+ or 24.3+; `.nvmrc` and CI pin Node 24.
- Migrated ESLint to flat config (`eslint.config.js`), React Native Testing
  Library 14's async `render`, `renderHook`, `act`, and `fireEvent` APIs, Jest
  30, and an explicit `babel-preset-expo` dependency.
- Updated `@supabase/supabase-js` to 2.119.2 and the CI actions to
  `actions/checkout@v7` / `actions/setup-node@v7`.
- Removed the SDK 51 `expo-build-properties` native pins (compileSdk 34,
  Kotlin 1.9) and the direct `expo-modules-core` dependency.

### Fixed

- The history drawer no longer reads a ref during render, and the auth hook
  derives its initial loading state instead of setting it inside an effect.

### Security

- Repository history is verified free of the previously committed Gemini key;
  CodeQL and dependency review now run on every pull request.

## [1.0.0] - 2026-11-30

First public release.

### Added

- **Writing tools** powered by Google Gemini: paraphraser, summarizer, grammar
  checker, and translator.
- **Translation** between twelve languages, with automatic source-language
  detection.
- **English dialect switcher** (US, UK, CA, AU) that adapts spelling, grammar,
  and idiom in generated English output.
- **Custom instruction mode** for the paraphraser and summarizer, plus a
  device-local **prompt library** for reusing favourite instructions.
- **Google sign-in** through Supabase Auth using the PKCE flow, with sessions
  persisted in `AsyncStorage`.
- **History**: every result is saved to Supabase and browsable in a grouped
  history drawer, with per-entry delete and clear-all.
- **Text-to-speech** playback and clipboard copy for generated results.
- **Optional backend proxy** (`EXPO_PUBLIC_API_PROXY_URL`) so the AI key never
  ships inside the app binary.
- Supabase migration creating `public.history` with row level security.

### Security

- Removed a hardcoded Gemini API key from the source; configuration now comes
  from environment variables. The published history was rewritten to purge the
  key. Copies cloned or forked before 2026-11-30 still contain it and must treat
  it as compromised — see [SECURITY.md](SECURITY.md).

### Documentation

- Setup, authentication, history, dialect, custom-instruction, and prompt
  library guides in the README.
- Contribution guide, code of conduct, security policy, and issue/PR templates.

[Unreleased]: https://github.com/Md-Ashikur-Rahman-Ashik/openquill/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/Md-Ashikur-Rahman-Ashik/openquill/releases/tag/v1.1.0
[1.0.0]: https://github.com/Md-Ashikur-Rahman-Ashik/openquill/releases/tag/v1.0.0
