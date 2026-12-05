# Security Policy

## Supported versions

| Version | Supported |
|---|---|
| 1.x | ✅ |
| < 1.0 | ❌ |

## Reporting a vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

Report them privately via
[**Security → Report a vulnerability**](https://github.com/myn4ki/grok-pr-review/security/advisories/new).

Please include:

- a description of the issue and its impact,
- steps to reproduce or a proof of concept,
- affected versions and configuration.

You can expect an acknowledgement within **72 hours** and a status update within **7 days**.
Once a fix is released, we will credit you in the advisory unless you prefer to stay anonymous.

## Handling API keys

- grok-pr-review reads your key only from the `XAI_API_KEY` environment variable or the `xai-api-key` input, which should always come from `secrets`.
- The key is sent only to the xAI API (`https://api.x.ai`, or `XAI_BASE_URL` if you set it) and is never logged.
- Requests are made with `store: false`, so inputs and outputs are not stored for later retrieval.
- If a key is exposed, revoke it immediately in the [xAI console](https://console.x.ai).
