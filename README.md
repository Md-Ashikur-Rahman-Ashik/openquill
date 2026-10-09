# OpenQuill

An Expo (React Native) app that paraphrases, summarizes, fixes grammar in, and
translates text using the Google Gemini API.

## ⚠️ Security notice

An earlier version of this repository had a Gemini API key **hardcoded in
`App.js` and committed to git history**. That key must be treated as
compromised:

1. Revoke it at <https://aistudio.google.com/app/apikey>.
2. Create a new key.
3. Store the new key in a local `.env` file (see below) — never in source.

The key is now read from the environment and is no longer in the code. Note
that `EXPO_PUBLIC_*` values are inlined into the app bundle, so they can still
be extracted from a shipped binary. To keep the key entirely off-device, use
the optional backend proxy described below.

## Requirements

- Node.js 18+
- The [Expo Go](https://expo.dev/go) app, or an Android/iOS emulator
- A Google AI Studio API key

## Setup

```bash
npm install
cp .env.example .env   # then fill in EXPO_PUBLIC_GEMINI_API_KEY
npm start
```

Environment variables (all optional except the key):

| Variable                     | Purpose                                                  |
| ---------------------------- | -------------------------------------------------------- |
| `EXPO_PUBLIC_GEMINI_API_KEY` | Gemini API key. Required unless a proxy URL is set.      |
| `EXPO_PUBLIC_API_PROXY_URL`  | Backend that proxies AI requests so the key never ships. |
| `EXPO_PUBLIC_GEMINI_MODEL`   | Model override. Defaults to `gemini-3.1-flash-lite`.     |

### Optional: keep the key off-device

Deploy a small endpoint that accepts `POST { "prompt": string }` and returns
`{ "text": string }`, holding the API key server-side, then set
`EXPO_PUBLIC_API_PROXY_URL` to its URL. When that variable is present the app
sends no key from the device.

## Scripts

| Command           | Description               |
| ----------------- | ------------------------- |
| `npm start`       | Start the Expo dev server |
| `npm run android` | Start and open on Android |
| `npm run ios`     | Start and open on iOS     |
| `npm test`        | Run the Jest test suite   |
| `npm run lint`    | Lint with ESLint          |
| `npm run format`  | Format with Prettier      |

## Project structure

```
App.js                     Thin root: wires hooks to components, owns UI state
index.js                   Expo entry point (registerRootComponent)
app.config.js              Dynamic Expo config; injects env-based secrets
src/
  components/              Presentational, reusable UI components
  constants/               Tools, modes, languages, limits, defaults
  hooks/                   useTextTools (AI lifecycle), useTextToSpeech
  services/                Gemini client + prompt builders + config
  theme/                   Design tokens (colors, spacing, radii)
  utils/                   Pure helpers (word count, validation, parsing)
__tests__/                 App-level render tests
```

Business logic is kept in `services/` and `utils/` as pure, dependency-free
functions so it can be unit tested without rendering native components.
