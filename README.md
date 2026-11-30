# OpenQuill

**An open-source AI writing assistant for mobile.** Paraphrase, summarize, fix
grammar, and translate text with Google Gemini — with sign-in, synced history,
English dialect control, and reusable custom prompts.

[![CI](https://github.com/Md-Ashikur-Rahman-Ashik/openquill/actions/workflows/ci.yml/badge.svg)](https://github.com/Md-Ashikur-Rahman-Ashik/openquill/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Expo SDK 58](https://img.shields.io/badge/Expo%20SDK-58-000020.svg)](https://expo.dev)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

OpenQuill is an Expo (React Native) app. It uses the Google Gemini API for the
writing tools, Supabase Auth with Google for sign-in, and Supabase Postgres for
per-user history. It ships with unit and integration tests, CI, and a
documented threat model, so you can run it yourself or build on it.

## Table of contents

- [Features](#features)
- [Security notice](#security-notice)
- [Requirements](#requirements)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Authentication setup](#authentication-google-via-supabase)
- [History setup](#history)
- [Configuration](#configuration)
- [Architecture](#architecture)
- [Scripts](#scripts)
- [Testing](#testing)
- [Building and deployment](#building-and-deployment)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)

## Features

- **Four writing tools** — paraphraser (four presets), summarizer, grammar
  checker, and translator.
- **Translation** across twelve languages, with automatic source detection and
  a one-tap language swap.
- **English dialect control** — US, UK, CA, or AU spelling, grammar, and idiom
  applied to generated English prose.
- **Custom instructions** — replace preset style guidance with your own, and
  save favourites to a device-local prompt library.
- **Google sign-in** via Supabase Auth (PKCE), gating the writing tools.
- **Synced history** — every result is saved to Supabase, grouped by day, and
  restorable with its original tool settings.
- **Text-to-speech** and **copy to clipboard** for results.
- **Optional backend proxy** so your AI key never ships inside the app bundle.
- **Accessible UI** with labels and roles on interactive elements.

## Security notice

Early development commits included a **Gemini API key in `App.js`**. The
repository history was rewritten on 2026-11-30 to replace that key with a
placeholder, and the current source reads credentials from the environment only.

If you cloned or forked this project **before that rewrite**, your copy still
contains the key in its object database. Treat it as compromised:

1. Revoke it at <https://aistudio.google.com/app/apikey>.
2. Create a new key and put it in a local `.env` file — never in source.
3. Before publishing your fork, purge your own history with
   [`git filter-repo`](https://github.com/newren/git-filter-repo) (see
   [SECURITY.md](SECURITY.md)).

`EXPO_PUBLIC_*` values are inlined into the app bundle, so even a key that was
never committed can be extracted from a shipped binary. To keep the key
entirely off-device, use the optional backend proxy described below.

## Requirements

- Node.js 22.13+ or 24.3+ (`.nvmrc` pins 24; Expo SDK 58 requires one of these)
- npm 9+
- The [Expo Go](https://expo.dev/go) app, or an Android/iOS emulator
- A Google AI Studio API key
- A Supabase project (for sign-in and history)

## Quick start

```bash
git clone https://github.com/Md-Ashikur-Rahman-Ashik/openquill.git
cd openquill
npm ci
cp .env.example .env   # then fill in EXPO_PUBLIC_GEMINI_API_KEY
npm start
```

The app starts without credentials and tells you what is missing, but the
writing tools stay locked until sign-in is configured. For the full experience,
complete the [authentication](#authentication-google-via-supabase) and
[history](#history) setup below.

## Environment variables

| Variable                        | Required | Purpose                                                      |
| ------------------------------- | :------: | ------------------------------------------------------------ |
| `EXPO_PUBLIC_GEMINI_API_KEY`    |    ✅    | Gemini API key. Not needed when a proxy URL is set.          |
| `EXPO_PUBLIC_SUPABASE_URL`      |    ✅    | Supabase project URL. Without it, sign-in is disabled.       |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` |    ✅    | Supabase anon/publishable key. Never the `service_role` key. |
| `EXPO_PUBLIC_API_PROXY_URL`     |          | Backend that proxies AI requests so the key never ships.     |
| `EXPO_PUBLIC_GEMINI_MODEL`      |          | Model override. Defaults to `gemini-3.1-flash-lite`.         |

Copy `.env.example` to `.env` and fill it in. `.env` is git-ignored. Restart the
dev server after changing values; Metro inlines them at bundle time.

The Supabase URL and anon key are public by design — they ship in the bundle,
and row level security, not secrecy, protects your data.

### Optional: keep the key off-device

Deploy a small endpoint that accepts `POST { "prompt": string }` and returns
`{ "text": string }`, holding the API key server-side, then set
`EXPO_PUBLIC_API_PROXY_URL` to its URL. When that variable is present the app
sends no AI key from the device and does not call Google directly.

## Authentication (Google via Supabase)

The app uses Supabase Auth with the Google provider and the PKCE flow. Sign-in
opens an in-app browser session and returns to the app through the `openquill://`
scheme configured in `app.json`.

### 1. Create a Supabase project

Create one at <https://database.new>, then copy the **Project URL** and the
**anon/publishable key** from Project Settings → API into `.env`:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

### 2. Create a Google OAuth client

In the [Google Cloud Console](https://console.cloud.google.com/apis/credentials):

1. Configure the OAuth consent screen (scopes `openid`, `userinfo.email`,
   `userinfo.profile`).
2. Create an **OAuth client ID** of type **Web application**.
3. Under **Authorized redirect URIs** add your Supabase callback URL, shown on
   the Supabase Google provider page:
   `https://<project-ref>.supabase.co/auth/v1/callback`

Save the generated **Client ID** and **Client Secret**.

### 3. Enable the Google provider in Supabase

Supabase Dashboard → Authentication → Providers → Google: enable it and paste
the Client ID and Client Secret from step 2.

### 4. Allow the app's redirect URLs

Supabase Dashboard → Authentication → URL Configuration → **Redirect URLs**,
and add every URL the app can return to:

| Where the app runs          | URL to allow                                   |
| --------------------------- | ---------------------------------------------- |
| Development / release build | `openquill://auth-callback`                    |
| Expo Go (dev server)        | the `exp://…/--/auth-callback` URL Expo prints |

Set the **Site URL** to `openquill://auth-callback` as well. The exact URL Expo
Go uses comes from `AuthSession.makeRedirectUri` (see `src/services/auth.js`);
the app logs nothing, so read it from the Expo QR/dev server output. Adding
`openquill://**` covers any path under the scheme.

### Notes

- Sessions are stored in `AsyncStorage` and refreshed only while the app is in
  the foreground.
- supabase-js builds its PKCE proof with the Web Crypto API, which React Native
  lacks. `src/services/webCryptoPolyfill.js` wires `expo-crypto` in so the app
  uses the strong S256 challenge rather than the `plain` fallback.
- Signing out is available from the account bar at the top of the main screen.

## History

Each successful result is stored in the `public.history` table and shown in a
history drawer opened from the menu button in the header. Entries are grouped by
day (Today / Yesterday / Previous 7 days / Older), newest first, and tapping one
restores the original input, the output, and the tool settings (mode and
translation languages) back into the editor. Individual entries can be deleted
and the whole list cleared. History lives with your account, so it is the same
on every device you sign in on.

### 1. Create the table

Run the migration in the Supabase SQL editor (or `supabase db push`):

```bash
# Supabase dashboard -> SQL Editor -> paste the file contents -> Run
cat supabase/migrations/20261010000000_create_history.sql
```

It creates `public.history` and enables row level security, so the anon key that
ships in the app can only ever read and write the signed-in user's own rows. No
`service_role` key is needed.

The columns are: `id`, `user_id` (defaults to `auth.uid()`), `tool`, `mode`,
`source_language`, `target_language`, `detected_language`, `input`, `output`, and
`created_at`.

### 2. Use it

Nothing else to configure — the drawer loads automatically once the user is
signed in. If the table is missing, the drawer explains that the migration needs
to be run.

## Configuration

### English dialect switcher (US / UK / CA / AU)

A selector under the tool tabs chooses the English variety used for the app's
English prose output: **US**, **UK**, **CA**, or **AU**. It applies to the
Paraphraser, Summarizer, and Grammar checker, and to translations whose target
language is English. The choice is remembered across app restarts (stored in
`AsyncStorage` under `openquill.dialect`).

Each variety carries its own spelling, grammar, and idiom instruction into the
prompt (for example `color`/`colour`, `analyze`/`analyse`, `traveled`/`travelled`),
so the output fits the target — IELTS (UK) or a US university submission. It
defaults to US. The catalog lives in `src/constants` (`DIALECTS`); the
model-facing wording lives in `src/services/prompts.js`.

### Custom paraphrase / summary mode

Choosing **Custom** in the mode selector reveals a free-text field where the
writer types their own instruction — for example "Rewrite this for a
10-year-old", "Make it sound like a news headline", or "Simplify the
vocabulary". The instruction is injected into the prompt as a
`<custom_instruction>` block and takes the place of the preset style guidance
for both the Paraphraser and the Summarizer (it overrides the summary's length
and format guidance, but the factual truthfulness rules still apply).

It is capped at 300 characters (`MAX_CUSTOM_INSTRUCTION_LENGTH`), remembered
across app restarts (`AsyncStorage`, key `openquill.customInstruction`), and the
primary action stays disabled until the writer types something.

### Prompt library

Under the custom-instruction field, the **Prompt library** keeps the instructions
you use most — e.g. "Make it sound like my professor" — and applies one with a
tap. Tap the **bookmark** button to save the instruction currently in the field,
tap a saved row to load it back, and use the trash icon to remove one.

The library is device-local (`AsyncStorage`, key `openquill.promptLibrary`),
keeps the most recent 20 prompts (`MAX_SAVED_PROMPTS`), is de-duplicated, and
degrades gracefully if the stored data is unreadable.

## Architecture

```
UI (App.js + src/components)
        │  user actions
        ▼
Hooks (src/hooks)  ──  useTextTools owns the request lifecycle
        │
        ├──▶ services/prompts.js   build the prompt
        ├──▶ services/geminiClient.js  call Gemini (direct or proxy)
        └──▶ services/history.js   persist results through Supabase
```

A request flows from `useTextTools` through a prompt builder into
`callGemini`. Superseded requests are aborted, late responses are dropped, and
only the newest result is applied. On success the same hook reports the result
through an `onResult` callback, which `App.js` uses to write history — so the
AI lifecycle has no dependency on Supabase.

Business logic lives in `services/` and `utils/` as pure, dependency-free
functions and is unit tested without rendering native components. Components are
presentational where practical.

[ARCHITECTURE.md](ARCHITECTURE.md) goes deeper: the full AI request lifecycle and
cancellation rules, the PKCE sign-in flow on device, and the row level security
policies that protect history.

### Project structure

```
App.js                     Thin root: wires hooks to components, owns UI state
index.js                   Expo entry point (registerRootComponent)
app.config.js              Dynamic Expo config; injects env-based secrets
src/
  components/              Presentational, reusable UI components
  constants/               Tools, modes, languages, dialects, limits, defaults
  hooks/                   useTextTools (AI lifecycle), useHistory, useAuth,
                           useDialectPreference, useTextToSpeech
  services/                Gemini client, prompt builders, config, Supabase +
                           Google auth, history reads/writes, dialect
                           preference storage, Web Crypto shim
  theme/                   Design tokens (colors, spacing, radii)
  utils/                   Pure helpers (word count, validation, parsing, dialect
                           lookup, OAuth redirect parsing, history formatting)
__tests__/                 App-level render tests
supabase/migrations/       SQL to run in your Supabase project
.github/                   CI, issue/PR templates, Dependabot
```

## Scripts

| Command                | Description                       |
| ---------------------- | --------------------------------- |
| `npm start`            | Start the Expo dev server         |
| `npm run android`      | Start and open on Android         |
| `npm run ios`          | Start and open on iOS             |
| `npm run web`          | Start and open in a browser       |
| `npm test`             | Run the Jest test suite           |
| `npm run test:watch`   | Run Jest in watch mode            |
| `npm run lint`         | Lint with ESLint                  |
| `npm run lint:fix`     | Apply safe ESLint fixes           |
| `npm run format`       | Format with Prettier              |
| `npm run format:check` | Verify formatting without writing |
| `npm run verify`       | Run lint, format check, and tests |

## Testing

The suite uses Jest with the `jest-expo` preset and
`@testing-library/react-native`.

```bash
npm test              # all suites
npm test -- path/to/file.test.js
```

Most tests cover pure helpers and hooks; `__tests__/App.test.js` renders the app
with Supabase and the AI client mocked. When adding behaviour, prefer a small
unit test over a full render. CI runs the same suite with `--ci`.

## Building and deployment

The repository does not carry maintainer-specific EAS identifiers. Running
`npx eas init` once links the project to your own Expo account and writes the
project ID into `app.json`; `eas.json` already defines `development`, `preview`,
and `production` profiles.

```bash
npx eas init
npx eas build --profile preview --platform android
```

Build profiles read `EXPO_PUBLIC_*` values from the EAS environment for the
selected profile (or from your shell when building locally). Do not put keys in
`app.json`.

## Troubleshooting

| Symptom                                                           | Fix                                                                                                                    |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| "No Gemini API key is configured"                                 | Set `EXPO_PUBLIC_GEMINI_API_KEY` in `.env`, then restart with `npx expo start -c` to clear the Metro cache.            |
| `The model "…" is not available for this API key`                 | Set `EXPO_PUBLIC_GEMINI_MODEL` to a model your key can access.                                                         |
| Sign-in opens the browser, returns to the app, but never signs in | Add the exact redirect URL from `makeRedirectUri` to Supabase → Authentication → URL Configuration.                    |
| "Sign in to continue" even though Supabase is configured          | Check the URL and anon key have no trailing spaces, and that Google is enabled in Supabase → Providers.                |
| "History is not set up yet"                                       | Run `supabase/migrations/20261010000000_create_history.sql` in the Supabase SQL editor.                                |
| Tests time out on a slow machine                                  | The Jest timeout is 15s; run `npx jest --runInBand` to reduce parallel load, or raise `testTimeout` in `package.json`. |

## Contributing

Contributions are welcome and reviewed. Read [CONTRIBUTING.md](CONTRIBUTING.md)
for setup, conventions, and the pull-request checklist, and
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community expectations. Good first
issues are labelled `good first issue`; anything larger should start as an
issue.

For setup help and usage questions, see [SUPPORT.md](SUPPORT.md).

## Security

Please report vulnerabilities privately via
[GitHub Security Advisories](https://github.com/Md-Ashikur-Rahman-Ashik/openquill/security/advisories/new),
not in a public issue. [SECURITY.md](SECURITY.md) documents the trust model,
what is intentionally public, and a hardening checklist for self-hosting.

## License

Released under the [MIT License](LICENSE). You may use, modify, and redistribute
this project, including commercially, provided the copyright notice is retained.
