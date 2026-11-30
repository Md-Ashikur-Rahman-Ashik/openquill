# Architecture

OpenQuill is a single-screen Expo app with three external dependencies: Google
Gemini for generation, Supabase Auth for identity, and Supabase Postgres for
history. This document explains how a request travels through the app, how the
OAuth flow works on a device, and what actually protects stored history.

Read it before changing `App.js`, the hooks, or the SQL migration.

## Principles

- **Pure logic lives outside React.** Prompt building, validation, parsing, and
  formatting are plain functions in `src/services` and `src/utils`, so they are
  unit tested without native modules.
- **The AI lifecycle never imports Supabase.** `useTextTools` reports results
  through an `onResult` callback; `App.js` decides to persist them. History
  failures cannot break generation.
- **Configuration is resolved once, at module load.** `src/services/config.js`
  reads `EXPO_PUBLIC_*` values and `Constants.expoConfig.extra`; nothing else
  reads `process.env`.
- **Missing configuration degrades, never crashes.** The Supabase client is
  `null` when unset, and the UI explains what to add.

## Layers

```
App.js                     Orchestration: auth gate, tool selection, submit
  ├── src/hooks/           Stateful behaviour (useAuth, useTextTools,
  │                        useHistory, useDialectPreference, ...)
  ├── src/components/      Presentational UI
  ├── src/services/        I/O and integrations (Gemini, Supabase, storage)
  ├── src/utils/           Pure helpers
  └── src/constants/       Tools, modes, languages, limits, defaults
```

`App.js` is thin by design: it owns which tool is active and the text in the
editor, then delegates every effect to a hook.

## AI request lifecycle

### Sequence

```
User taps the primary action
        │
        ▼
App.handleSubmit                    snapshots tool/input/mode/languages
        │                           into requestContextRef (for history)
        ▼
useTextTools.paraphrase|summarize|fixGrammar|translate
        │
        ├─ getInputValidationError()  empty or > 8000 chars → inline error
        ▼
run(feature, buildPrompt, transform)
        │
        ├─ abort previous AbortController   (newest request always wins)
        ├─ loading = true, result = "", error = ""
        ▼
buildPrompt()                       pure string assembly (src/services/prompts)
        │
        ▼
callGemini(prompt, { signal })
        │
        ├─ proxy configured?  POST { prompt }            → { text }
        └─ otherwise          POST Gemini generateContent → candidates[0]…
        │
        ▼
transform(output)                   translate+auto-detect splits the markers
        │
        ├─ still mounted and not aborted?
        ▼
setResult / setDetectedLanguage / loading = false
        │
        ▼
onResult({ feature, result, detectedLanguage })
        │
        ▼
App.handleAiResult → useHistory.addEntry → saveHistoryEntry (INSERT)
```

### Cancellation and staleness

Each `run()` call aborts the previous controller before starting. A response is
applied only if the component is still mounted and `controller.signal.aborted`
is false. Aborted requests never surface an error — `err.code === "aborted"` is
swallowed. `reset()` and `restore()` also abort, so clearing the editor or
reopening a history entry cannot be overwritten by an in-flight reply.

Only the controller that is still current clears `isLoading`, so a late
`finally` block cannot end the loading state of a newer request.

### Configuration and transport

`src/services/config.js` resolves:

| Value     | Default                 | Notes                                |
| --------- | ----------------------- | ------------------------------------ |
| Model     | `gemini-3.1-flash-lite` | `EXPO_PUBLIC_GEMINI_MODEL` overrides |
| Timeout   | 30 s                    | `REQUEST_TIMEOUT_MS`                 |
| Input cap | 8000 characters         | `MAX_INPUT_LENGTH`                   |
| Proxy     | unset                   | `EXPO_PUBLIC_API_PROXY_URL`          |

When a proxy URL is set, `callGemini` sends `{ "prompt": string }` and accepts
`{ "text": string }` (a Gemini-shaped `candidates` response also works). No
Gemini key is attached, so a proxy deployment keeps the credential server-side.

When calling Google directly, the key travels in the `x-goog-api-key` header.
The key is deliberately **not** a query parameter: query strings end up in
proxy logs and crash reports.

### Error taxonomy

`GeminiError` carries a stable `code`; the UI shows `message` and tests assert
on the code.

| Code              | Cause                                 | User-facing outcome       |
| ----------------- | ------------------------------------- | ------------------------- |
| `missing_key`     | No key and no proxy                   | Prompt to set the env var |
| `invalid_request` | Empty prompt                          | Programming error         |
| `timeout`         | 30 s elapsed                          | "Request timed out"       |
| `aborted`         | Superseded, cleared, unmounted        | Silently ignored          |
| `network`         | `fetch` rejected                      | Connectivity message      |
| `http`            | Non-2xx response (`status` set)       | Mapped per status         |
| `api`             | `{ error }` body                      | API message               |
| `blocked`         | Safety block / `finishReason: SAFETY` | Declined message          |
| `malformed`       | Unreadable or empty completion        | Retry message             |

HTTP status mapping lives in `messageForStatus` (400, 401/403, 404, 429, 5xx).

### Prompt assembly

Prompt builders in `src/services/prompts.js` are pure and return one string.
Paraphrase and summarize wrap the input in `<input_text>` / `<custom_instruction>`
blocks; custom mode replaces the preset style directive but not the
truthfulness and structure rules. Every builder appends a `DIALECT REQUIREMENT`
line when a dialect is supplied, which is why dialect switching needs no extra
model call.

Translation with auto-detect asks the model to answer with `<<<SOURCE>>>` and
`<<<TRANSLATION>>>` markers; `parseTranslationOutput` splits them, and the
detected language is kept for the label and history row.

## Authentication flow

Google sign-in runs through Supabase Auth using the **PKCE** flow. No OAuth
client secret exists in the app.

### Sequence

```
useAuth (mount)
  ├─ supabase.auth.getSession()          restore from AsyncStorage
  └─ onAuthStateChange()                 keep session in sync
        │
User taps "Continue with Google"
        ▼
signInWithGoogle()
  ├─ getAuthRedirectUri()                openquill://auth-callback
  ├─ signInWithOAuth({ provider: "google",
  │                    skipBrowserRedirect: true })
  │      → Supabase authorize URL
  ├─ WebBrowser.openAuthSessionAsync(url, redirectTo)
  │      → user completes Google consent in an in-app browser
  └─ redirect back with ?code=…
        ▼
parseAuthRedirect(result.url)            query or fragment
  ├─ error present?  → friendly AuthError
  └─ code present?
        ▼
exchangeCodeForSession(code)             verifies the PKCE verifier
        ▼
Session stored under "openquill-auth"     AsyncStorage
```

### Native specifics

- **PKCE needs Web Crypto.** `@supabase/supabase-js` derives the code challenge
  with `crypto.subtle.digest`, `getRandomValues`, and `btoa`; React Native
  provides none of them. `src/services/webCryptoPolyfill.js` installs
  `expo-crypto`-backed implementations before the client is created in
  `src/services/supabase.js`. Without it, supabase-js silently falls back to a
  weaker `plain` challenge. The shim is idempotent and leaves runtimes that
  already have Web Crypto untouched (Node under Jest, web).
- **No URL-based sessions.** `detectSessionInUrl: false` because the app
  exchanges the code explicitly; there is no page load to parse.
- **Refresh only in the foreground.** `AppState` starts and stops auto-refresh,
  so Android does not keep a refresh timer alive in the background.
- **Redirect URLs must be allowlisted.** In a standalone build the redirect is
  `openquill://auth-callback`. Under Expo Go it is the `exp://…/--/auth-callback`
  URL for the running dev server. Supabase rejects redirects that are not in
  the dashboard allowlist, which is the most common setup failure.

Auth errors use their own codes (`not_configured`, `oauth_start`, `cancelled`,
`incomplete`, `missing_code`, `exchange_failed`, `sign_out_failed`). A cancelled
flow is treated as a normal outcome and shows no error.

`useAuth` gates the entire app: `App.js` renders a loading state while the
session is restored and `SignInScreen` when there is none.

## Data model and row level security

### Schema

`supabase/migrations/20261010000000_create_history.sql` creates:

| Column                                                    | Type          | Notes                                                            |
| --------------------------------------------------------- | ------------- | ---------------------------------------------------------------- |
| `id`                                                      | `uuid`        | `gen_random_uuid()`                                              |
| `user_id`                                                 | `uuid`        | **defaults to `auth.uid()`**, FK to `auth.users`, cascade delete |
| `tool`                                                    | `text`        | `paraphrase` / `summarize` / `grammar` / `translator`            |
| `mode`                                                    | `text`        | null for grammar and translation                                 |
| `source_language`, `target_language`, `detected_language` | `text`        | translation metadata                                             |
| `input`, `output`                                         | `text`        | the text that was sent and returned                              |
| `created_at`                                              | `timestamptz` | `now()`                                                          |

Index: `(user_id, created_at desc)` — the drawer's only query shape.

### Policies

RLS is enabled, and there are three policies:

| Operation | Rule                                |
| --------- | ----------------------------------- |
| `select`  | `using (auth.uid() = user_id)`      |
| `insert`  | `with check (auth.uid() = user_id)` |
| `delete`  | `using (auth.uid() = user_id)`      |

There is **no `update` policy**, so rows are append-only for clients. History
entries are written once and only deleted.

### Why the anon key can ship

The anon key identifies the project, not the user; every request also carries
the signed-in user's JWT. Postgres evaluates `auth.uid()` from that JWT, so:

- an unauthenticated request has `auth.uid() = null` and matches no row;
- an authenticated request can only read, insert, or delete rows whose
  `user_id` equals its own id;
- the client cannot attribute a row to another user — the column default and
  the insert check both enforce it.

The `service_role` key bypasses RLS and **must never** appear in the app, in
`.env.example`, or in EAS build profiles. Nothing in this codebase uses it.

`fetchHistory()` deliberately omits a `user_id` filter: RLS is the boundary, so
adding one would be redundant. `clearHistory()` does filter by `user_id`, which
is defense in depth rather than a requirement.

### History writes are best-effort

`useHistory.addEntry` inserts and, on success, prepends the row returned by
`.select().single()`. On failure it records `historyError` for the drawer and
returns `null`; the generated text stays on screen. Deletes are optimistic and
roll back by re-sorting the removed entry if the request fails.

History loads when `user?.id` changes, and clears to `[]` on sign-out.

Postgres errors are translated rather than echoed: `42P01` becomes "run the
migration", `42501` becomes "check the RLS policies", and JWT/session errors
become "sign in again".

## Trust boundaries

| Data                        | Where it lives                                                            | Protection                                       |
| --------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------ |
| Gemini API key              | `.env` or EAS env; inlined if `EXPO_PUBLIC_*`                             | Extractable from a shipped binary; use the proxy |
| Supabase URL + anon key     | App bundle                                                                | Public by design; RLS enforces access            |
| Supabase `service_role` key | Nowhere in this repo                                                      | Must never be added                              |
| User text                   | Sent to Google (or your proxy); stored in `public.history` when signed in | TLS in transit; RLS at rest                      |
| Session JWT                 | `AsyncStorage` under `openquill-auth`                                     | Device storage, not encrypted by the app         |
| Custom prompts, dialect     | `AsyncStorage` (device-local)                                             | Not synced, not sent anywhere except the prompt  |

## Changing things

- **New writing tool:** add a `FEATURES` entry and tab, a prompt builder, a
  `useTextTools` method, and a branch in `App.handleSubmit`.
- **New persisted table:** add a migration that enables RLS and defines the
  policies in the same file. A table without RLS is readable by the anon key.
- **New network call:** keep it in `src/services`, accept an `AbortSignal`, and
  return a typed error with a stable code. Never throw raw `fetch` errors into
  the UI.
