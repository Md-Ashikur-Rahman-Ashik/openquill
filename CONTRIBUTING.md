# Contributing to OpenQuill

Thanks for taking the time to contribute. This guide covers everything you
need to get a change merged: setting up, finding work, coding conventions, and
what a good pull request looks like.

By participating, you agree to follow our [Code of Conduct](CODE_OF_CONDUCT.md).
By submitting a contribution, you agree that it is licensed under the
[MIT License](LICENSE), the same terms as the rest of the project.

## Ways to contribute

- **Report a bug** using the [bug report form](https://github.com/Md-Ashikur-Rahman-Ashik/openquill/issues/new?template=bug_report.yml).
- **Suggest a feature** with the [feature request form](https://github.com/Md-Ashikur-Rahman-Ashik/openquill/issues/new?template=feature_request.yml).
- **Improve docs** — setup friction is a bug.
- **Send code** — bug fixes, tests, accessibility, and translations are all
  welcome.

For anything larger than a small fix, open an issue first so we can agree on
the approach before you invest time. For security problems, do **not** open a
public issue — follow [SECURITY.md](SECURITY.md).

## Development setup

Requirements: Node.js 22.13+ or 24.3+ (`.nvmrc` pins 24) and npm. Expo SDK
58 does not support older Node releases.

```bash
git clone https://github.com/Md-Ashikur-Rahman-Ashik/openquill.git
cd openquill
npm ci
cp .env.example .env
npm start
```

The app boots without any credentials, but signing in and generating text
require the environment variables described in the [README](README.md#setup).
You can develop most of the UI and all of the unit tests without them.

## Project layout

| Path                   | What lives there                                           |
| ---------------------- | ---------------------------------------------------------- |
| `App.js`               | Root component: wires hooks to components, owns UI state   |
| `src/components/`      | Presentational, reusable UI                                |
| `src/constants/`       | Tools, modes, languages, dialects, limits, defaults        |
| `src/hooks/`           | Feature state and side effects                             |
| `src/services/`        | Gemini client, prompts, config, Supabase auth and storage  |
| `src/theme/`           | Design tokens                                              |
| `src/utils/`           | Pure helpers, unit tested without rendering native modules |
| `supabase/migrations/` | SQL applied to your own Supabase project                   |

Keep business logic in `services/` and `utils/` as pure functions. Components
should stay presentational where practical; that is what makes the suite fast.

## Making a change

1. Fork the repository and create a topic branch from `main`:
   `git switch -c fix/history-drawer-scroll`.
2. Make the smallest change that solves the problem. Avoid unrelated
   refactors in the same pull request.
3. Add or update tests. Bug fixes should include a test that fails without the
   fix.
4. Run the checks locally (see below).
5. Open a pull request against `main` and fill in the template.

### Commit messages

Use short, imperative subjects that describe the change ("Fix history reload
after sign-out"), optionally in [Conventional Commits](https://www.conventionalcommits.org/)
style. Explain _why_ in the body when the reason is not obvious from the diff.

## Checks

Run these before pushing — CI runs the same commands and will block the merge:

```bash
npm run lint          # ESLint
npm run format:check  # Prettier
npm test              # Jest
```

`npm run format` fixes formatting for you, and `npm run lint:fix` applies safe
ESLint fixes.

Please add tests for behaviour changes. The suite is unit-focused: prefer
testing pure functions over rendering; App-level tests use
`@testing-library/react-native` with the Expo preset.

## Code style

- Formatting is enforced by Prettier (`.prettierrc`) and linting by ESLint
  (`.eslintrc.js`). Do not hand-format; run the tools.
- Prefer small, dependency-free functions with JSDoc types. The project is
  plain JavaScript, not TypeScript.
- Avoid new runtime dependencies unless they are clearly necessary. Every
  dependency is something every contributor has to install.
- Never commit secrets. Configuration belongs in `.env` (git-ignored), and
  only `EXPO_PUBLIC_*` values may reach the client. See
  [SECURITY.md](SECURITY.md) for the trust model.
- Preserve accessibility: interactive elements need `accessibilityRole` and a
  meaningful `accessibilityLabel`, and new UI should be reachable by screen
  readers.

## Review and merge

- A maintainer reviews every pull request; expect questions about tests and
  edge cases.
- Keep the branch up to date with `main` by rebasing where possible.
- Squash-merge is used by default, so the pull request title should read like
  a commit subject.
- Merged contributions land under the MIT License and are credited in git
  history.

Maintainers: the one-time repository settings (branch protection, private
vulnerability reporting, Discussions) are listed in
[docs/MAINTAINERS.md](docs/MAINTAINERS.md).
