# Security Policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 1.x     | ✅        |
| < 1.0   | ❌        |

OpenQuill is a mobile client. Fixes ship as new tags on `main`; there are no
maintained release branches yet.

## Reporting a vulnerability

Please **do not open a public issue** for a security problem.

Report privately through
[GitHub Security Advisories](https://github.com/Md-Ashikur-Rahman-Ashik/openquill/security/advisories/new).
Include the affected version or commit, reproduction steps, and the impact you
believe it has.

You can expect an acknowledgement within 72 hours and an initial assessment
within 7 days. We will coordinate a disclosure date with you and credit you in
the advisory unless you prefer to stay anonymous.

## Trust model — read this before deploying

OpenQuill is a bring-your-own-infrastructure app. Its threat model is
deliberately explicit:

### `EXPO_PUBLIC_*` values are public

Everything prefixed `EXPO_PUBLIC_` is inlined into the JavaScript bundle at
build time. It keeps secrets out of git, but **anyone can extract it from a
shipped binary**. That includes `EXPO_PUBLIC_GEMINI_API_KEY`.

If a leaked AI key is unacceptable for your deployment, set
`EXPO_PUBLIC_API_PROXY_URL` to a backend you control that holds the key
server-side. The client then sends `POST { "prompt": string }` to your proxy and
never sees a provider credential.

### The Supabase anon key is meant to be public

`EXPO_PUBLIC_SUPABASE_ANON_KEY` is shipped in the bundle by design. Row level
security — not secrecy — protects user data. The migration in
`supabase/migrations/` scopes `select`, `insert`, and `delete` to
`auth.uid() = user_id`.

**Never** place a Supabase `service_role` key in `EXPO_PUBLIC_*` or in
`app.json`/`app.config.js`. It bypasses row level security entirely.

### User data

Generated text and the original input are stored in `public.history` in your
Supabase project and are readable only by the owning user. Sign-in uses Google
OAuth through Supabase with the PKCE flow; sessions are stored in the device's
`AsyncStorage`, so a rooted or jailbroken device can read the session token.
Prompt library, dialect, and custom-instruction preferences are device-local.

## Hardening checklist for self-hosters

- [ ] Rotate your Gemini key if it has ever been committed, pasted in a
      screenshot, or shared in a chat.
- [ ] Use `EXPO_PUBLIC_API_PROXY_URL` for production builds so no AI key ships
      in the binary.
- [ ] Apply the Supabase migration and confirm row level security is enabled:
      `select relrowsecurity from pg_class where relname = 'history';`
- [ ] Keep the Supabase `service_role` key out of the app entirely.
- [ ] Set [budget alerts and API restrictions](https://aistudio.google.com/)
      on the AI project so a leaked key has a bounded blast radius.

## Dependency overrides for build and test tooling

`package.json` pins three transitive packages under `overrides` so build and
test tooling stays on patched releases. None of them ships in the app bundle:
`glob` and `test-exclude` come from Jest/istanbul, and `@expo/fingerprint` is
part of the Expo CLI. The pins exist because the parent versions shipped by
Expo SDK 58 and Jest 30 cannot reach a patched release on their own.

| Override                              | Why it is pinned                                                                                                                                                                                                                         | Remove when                                                                                        |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `glob: 14.0.6`                        | Jest requires `glob ^13.0.6`, and advisories cover `glob 9.0.0 - 14.0.5`.                                                                                                                                                                | Jest asks for `glob ^14`, or a range that resolves `>= 14.0.6`.                                    |
| `test-exclude: 8.0.0`                 | Jest's istanbul plugins require test-exclude `^6`/`^7`, which pull vulnerable `minimatch` 3/9. test-exclude 6 calls minimatch as a function, and minimatch 11 only exposes named exports, so the package and the leaf pin move together. | `babel-plugin-istanbul` requires test-exclude `^8`, or test-exclude 6/7 works with minimatch 11.   |
| `test-exclude.minimatch: 11.0.9`      | Paired with the pin above; current advisories cover `minimatch 7.0.0 - 11.0.7`.                                                                                                                                                          | test-exclude resolves `minimatch >= 11.0.8` without the override.                                  |
| `@expo/fingerprint.minimatch: 11.0.9` | `@expo/fingerprint@0.22.0` in Expo SDK 58 requires `minimatch ^10.2.6`, and `10.2.6` is still inside the advisory range.                                                                                                                 | `@expo/fingerprint` requires `minimatch >= 11.0.8`, or Expo SDK ships a newer fingerprint version. |

To test whether a pin is still needed, use a scratch clone, remove the
override, resolve from scratch, and check the result:

```sh
rm -rf node_modules package-lock.json
npm install
npm audit
npm run verify
```

An override can go only if the fresh tree reports zero advisories and
`npm run verify` still passes.

Note that npm does not record `overrides` in `package-lock.json`, so editing a
pin and running `npm install` can report "up to date" while keeping the old
version. Update the affected lock entries too, confirm with
`npm ls minimatch glob test-exclude`, and commit `package.json` and
`package-lock.json` together.

## Historical exposure

Early development commits published a Gemini API key in `App.js`. The
repository history was rewritten on 2026-11-30 to replace the key with a
placeholder; the currently published commits contain no credentials.

Copies cloned or forked **before that rewrite** still contain the key in their
object database. If you have one, treat the key as compromised:

1. Revoke it in [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Create a new key and store it only in `.env` (git-ignored).
3. If you publish your fork, purge its history with
   [`git filter-repo`](https://github.com/newren/git-filter-repo) or
   [BFG Repo-Cleaner](https://rtyley.github.io/bfg-repo-cleaner/), then
   force-push and ask collaborators to re-clone.

Note that a force-pushed rewrite does not guarantee immediate removal from
GitHub: cached views, pull-request refs, and forks may still serve the old
objects. Revoking the key is the only reliable remediation.
