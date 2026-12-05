<div align="center">

# 🤖 Grok PR Review

**AI code review for every pull request, powered by Grok.**

[![CI](https://github.com/myn4ki/grok-pr-review/actions/workflows/ci.yml/badge.svg)](https://github.com/myn4ki/grok-pr-review/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](LICENSE)
[![GitHub Action](https://img.shields.io/badge/GitHub-Action-2088FF.svg?logo=githubactions&logoColor=white)](action.yml)
[![Dependencies](https://img.shields.io/badge/dependencies-0-blue.svg)](package.json)
[![Powered by Grok](https://img.shields.io/badge/powered%20by-Grok-000000.svg)](https://x.ai/api)

[Quick start](#quick-start) ·
[Inputs](#inputs) ·
[How it works](#how-it-works) ·
[FAQ](#faq) ·
[Contributing](#contributing)

</div>

---

A GitHub Action that reviews every pull request with **Grok** (xAI) and posts one
clear, prioritised review comment, updated on every push instead of spamming the thread.

## Features

- **Zero dependencies.** Plain Node.js and `fetch`, nothing to build, nothing to audit.
- **Prioritised feedback.** 🔴 must fix · 🟡 should fix · 🔵 nit, plus an overall verdict.
- **One comment per PR.** The action edits its own previous comment.
- **Noise control.** Lock files, minified bundles and `dist/` are skipped by default, and large diffs are capped.
- **Any language.** Get reviews in English, Vietnamese, Japanese and more.

## Quick start

1. Create an API key in the [xAI console](https://console.x.ai).
2. Add it to your repository as a secret named `XAI_API_KEY`
   (*Settings → Secrets and variables → Actions*).
3. Add `.github/workflows/grok-review.yml`:

```yaml
name: Grok PR Review

on:
  pull_request:
    types: [opened, synchronize, reopened, ready_for_review]

permissions:
  contents: read
  pull-requests: write

jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: myn4ki/grok-pr-review@v1
        with:
          xai-api-key: ${{ secrets.XAI_API_KEY }}
```

Open a pull request, and the review appears as a comment within a few seconds.

## Example output

> ## 🤖 Grok PR Review
>
> ### Summary
> Adds rate limiting to the `/login` endpoint using an in-memory token bucket.
>
> ### Issues
> 1. 🔴 `src/auth/limiter.js`: the bucket map is never pruned, so memory grows with every unique IP.
> 2. 🟡 `src/auth/login.js`: the `429` response leaks the remaining attempt count to attackers.
> 3. 🔵 `limiter.js`: `MAX_TRIES` would read better as a named config value.
>
> ### Verdict
> ⚠️ Needs changes

## Inputs

| Input | Default | Description |
|---|---|---|
| `xai-api-key` | **required** | xAI API key |
| `github-token` | `${{ github.token }}` | Token used to read the diff and post the comment |
| `model` | `grok-4.7` | Grok model id |
| `language` | `English` | Language of the review |
| `max-diff-chars` | `60000` | Upper bound on diff size sent to Grok |
| `exclude` | lock files, `*.min.js`, `*.map`, `dist/**` | Comma-separated patterns to skip |
| `extra-instructions` | *(empty)* | Team conventions or focus areas, e.g. `Focus on SQL injection and error handling.` |

**Output:** `comment-url` is the URL of the review comment.

### Example: Vietnamese review with custom rules

```yaml
      - uses: myn4ki/grok-pr-review@v1
        with:
          xai-api-key: ${{ secrets.XAI_API_KEY }}
          language: Vietnamese
          exclude: "*.lock,generated/**,*.snap"
          extra-instructions: |
            We use TypeScript strict mode. Flag any `any`.
            Public functions must have JSDoc.
```

## How it works

1. Reads the pull request from the workflow event and downloads its unified diff.
2. Drops excluded files and caps the diff at `max-diff-chars`.
3. Sends the title, description and diff to the xAI **Responses API** (`POST /v1/responses`) with a reviewer prompt.
4. Creates or updates a single comment tagged with a hidden marker.

## FAQ

<details>
<summary><b>Does it work on pull requests from forks?</b></summary>

GitHub does not pass repository secrets to workflows triggered by forks, so the action
cannot call the API there. It runs on branches inside your repository.
</details>

<details>
<summary><b>What about draft pull requests?</b></summary>

Drafts are skipped. The review runs when the PR is marked *Ready for review*, as long as
`ready_for_review` is in your trigger types.
</details>

<details>
<summary><b>What data is sent to xAI?</b></summary>

Only the filtered diff, the PR title and the PR description, with `store: false`.
Check your organisation's data policy before enabling it on private code.
</details>

<details>
<summary><b>How do I pin a version?</b></summary>

Use `myn4ki/grok-pr-review@v1` for the latest 1.x, or a full tag such as `@v1.0.0`.
</details>

## Development

```bash
git clone https://github.com/myn4ki/grok-pr-review.git
cd grok-pr-review
npm test   # node --test, no install needed
```

Project layout:

```
action.yml        Action metadata and inputs
src/index.js      Entry point (reads event, orchestrates)
src/review.js     Pure logic: diff parsing, filtering, prompt, comment
src/github.js     Minimal GitHub REST client
src/grok.js       Minimal xAI Responses API client
test/             node:test suites
```

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and our
[Code of Conduct](CODE_OF_CONDUCT.md). To report a vulnerability, see [SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE).
