# Maintainer checklist

One-time repository settings that code cannot enforce. A repository admin does
these in the GitHub UI. Revisit when the CI workflow or maintainer team changes.

## 1. Protect `main`

**Settings → Rules → Rulesets → New branch ruleset** (or **Settings → Branches →
Add branch protection rule** on older plans), targeting `main`:

- [ ] **Require a pull request before merging**, with at least **1 approval**.
- [ ] **Dismiss stale approvals** when new commits are pushed.
- [ ] **Require review from Code Owners** — `.github/CODEOWNERS` already names
      the maintainer.
- [ ] **Require status checks to pass** and select **Lint, format and test**
      (job `verify` in `.github/workflows/ci.yml`). Tick **Require branches to
      be up to date** so the check runs against the merge commit.
- [ ] **Block force pushes** and **restrict deletions**.
- [ ] Optionally **Do not allow bypassing the above settings**, so admins are
      bound too.

Order matters: a ruleset that blocks force pushes will reject the one-time
history rewrite. Land that push first, then enable protection.

## 2. Turn on private vulnerability reporting

**Settings → Code security → Private vulnerability reporting → Enable.**

- [ ] Enabled. This creates the private advisory form that
      [SECURITY.md](../SECURITY.md) links to; without it that link 404s.
- [ ] **Dependabot alerts** and **Dependabot security updates** enabled, so
      `.github/dependabot.yml` can open update PRs.
- [ ] **Secret scanning** and **Push protection** enabled, to catch keys like
      the one that was purged from history before they land again.
- [ ] **Code scanning** runs from `.github/workflows/codeql.yml` (advanced
      setup). Do not also enable **Default setup** under Settings → Code
      security — the two configurations conflict.
- [ ] **Dependency graph** enabled, which the dependency review workflow on
      pull requests requires.

Check the **Security** tab periodically for open Dependabot, code-scanning, and
dependency-review alerts.

## 3. Enable Discussions

**Settings → General → Features → Discussions → Set up.**

- [ ] Enabled, with categories for **Announcements**, **Q&A**, and **Ideas**.
- [ ] Pin a welcome post that points newcomers to
      [CONTRIBUTING.md](../CONTRIBUTING.md) and asks bug reports to use the
      issue forms instead of Discussions.
- [ ] Add a link from the README or issue template config if Discussions
      becomes the main support channel.

## 4. Verify

- [ ] Open a trivial PR: it should show the CI check and refuse to merge before
      approval.
- [ ] **Security → Advisories → Report a vulnerability** opens the private
      form.
- [ ] The **Discussions** tab appears in the repository navigation.
- [ ] `main` rejects a direct push and a force push.

## 5. Release hygiene

- [ ] Tag the first release once the checks above are green:
      `git tag -a v1.0.0 -m "v1.0.0" && git push origin v1.0.0`.
- [ ] Keep [CHANGELOG.md](../CHANGELOG.md) updated before each tag.
- [ ] Create the labels the templates and release notes rely on: `bug`,
      `enhancement`, `needs triage`, `good first issue`, `documentation`,
      `dependencies`, `breaking change`, `skip-changelog`.
- [ ] Create the GitHub Release with **Generate release notes**;
      `.github/release.yml` groups entries by label. Add the labels it
      references (`breaking change`, `enhancement`, `bug`, `documentation`,
      `dependencies`) so grouping works.
