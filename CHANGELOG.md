# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[Unreleased]: https://github.com/Md-Ashikur-Rahman-Ashik/openquill/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/Md-Ashikur-Rahman-Ashik/openquill/releases/tag/v1.0.0
