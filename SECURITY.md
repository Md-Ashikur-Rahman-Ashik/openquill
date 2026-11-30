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
