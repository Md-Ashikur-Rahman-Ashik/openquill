# OpenQuill

An Expo (React Native) app that paraphrases, summarizes, fixes grammar in, and
translates text using the Google Gemini API. Sign-in is handled by Supabase Auth
with Google, and the writing tools stay locked until the user is signed in.
Every generated result is saved to Supabase and browsable from a history drawer.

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

Environment variables:

| Variable                        | Purpose                                                        |
| ------------------------------- | -------------------------------------------------------------- |
| `EXPO_PUBLIC_GEMINI_API_KEY`    | Gemini API key. Required unless a proxy URL is set.            |
| `EXPO_PUBLIC_API_PROXY_URL`     | Backend that proxies AI requests so the key never ships.       |
| `EXPO_PUBLIC_GEMINI_MODEL`      | Model override. Defaults to `gemini-3.1-flash-lite`.           |
| `EXPO_PUBLIC_SUPABASE_URL`      | Supabase project URL. Required — without it sign-in is off.    |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/publishable key. Required. Never `service_role`. |

The two Supabase values are public (they ship in the bundle); row level security,
not secrecy, is what protects your data. When they are missing the app still
starts and shows the sign-in screen with a configuration hint.

### Optional: keep the key off-device

Deploy a small endpoint that accepts `POST { "prompt": string }` and returns
`{ "text": string }`, holding the API key server-side, then set
`EXPO_PUBLIC_API_PROXY_URL` to its URL. When that variable is present the app
sends no key from the device.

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
Go uses comes from `AuthSession.makeRedirectUri` (see
`src/services/auth.js`); the app logs nothing, so read it from the Expo QR/dev
server output. Adding `openquill://**` covers any path under the scheme.

### 5. Run

```bash
npm start
```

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

## English dialect switcher (US / UK / CA / AU)

A selector under the tool tabs chooses the English variety used for the app's
English prose output: **US**, **UK**, **CA**, or **AU**. It applies to the
Paraphraser, Summarizer, and Grammar checker, and to translations whose target
language is English. The choice is remembered across app restarts (stored in
`AsyncStorage` under `openquill.dialect`).

Each variety carries its own spelling, grammar, and idiom instruction into the
prompt (for example `color`/`colour`, `analyze`/`analyse`, `traveled`/
`travelled`), so the output fits the target — IELTS (UK) or a US university
submission. It defaults to US. The catalog lives in `src/constants`
(`DIALECTS`); the model-facing wording lives in `src/services/prompts.js`.

## Custom paraphrase / summary mode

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

## Prompt library

Under the custom-instruction field, the **Prompt library** keeps the instructions
you use most — e.g. "Make it sound like my professor" — and applies one with a
tap. Tap the **bookmark** button to save the instruction currently in the field,
tap a saved row to load it back, and use the trash icon to remove one.

The library is device-local (`AsyncStorage`, key `openquill.promptLibrary`),
keeps the most recent 20 prompts (`MAX_SAVED_PROMPTS`), is de-duplicated, and
degrades gracefully if the stored data is unreadable.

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
```

Business logic is kept in `services/` and `utils/` as pure, dependency-free
functions so it can be unit tested without rendering native components.
