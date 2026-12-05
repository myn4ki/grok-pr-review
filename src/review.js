// Pure helpers: diff parsing, filtering, prompt building and comment formatting.

export const MARKER = '<!-- grok-pr-review -->';

/** Split a unified git diff into per-file chunks. */
export function splitDiff(diff) {
  if (!diff) return [];
  const parts = diff.split(/^(?=diff --git )/m).filter((p) => p.startsWith('diff --git '));
  return parts.map((text) => {
    const header = text.slice(0, text.indexOf('\n') === -1 ? undefined : text.indexOf('\n'));
    const match = header.match(/^diff --git a\/(.+?) b\/(.+)$/);
    const path = match ? match[2] : header.replace('diff --git ', '');
    return { path, text };
  });
}

/** Convert a simple glob ("*.lock", "dist/**", "src/*.js") into a RegExp. */
export function globToRegExp(pattern) {
  let re = '';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '*') {
      if (pattern[i + 1] === '*') {
        re += '.*';
        i++;
        if (pattern[i + 1] === '/') i++;
      } else {
        re += '[^/]*';
      }
    } else if (c === '?') {
      re += '[^/]';
    } else {
      re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${re}$`);
}

/** True if the path matches any pattern. Patterns without "/" match the file name anywhere. */
export function isExcluded(path, patterns) {
  const base = path.split('/').pop();
  return patterns.some((p) => {
    const re = globToRegExp(p);
    return p.includes('/') ? re.test(path) : re.test(base) || re.test(path);
  });
}

export function parsePatterns(input) {
  return String(input || '')
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Filter excluded files and cap total size.
 * Returns { diff, reviewed, skipped, truncated }.
 */
export function prepareDiff(diff, { exclude = [], maxChars = 60000 } = {}) {
  const files = splitDiff(diff);
  const skipped = [];
  const reviewed = [];
  let out = '';
  let truncated = false;

  for (const file of files) {
    if (isExcluded(file.path, exclude)) {
      skipped.push(file.path);
      continue;
    }
    if (out.length + file.text.length > maxChars) {
      const room = maxChars - out.length;
      if (room > 500) {
        out += file.text.slice(0, room) + '\n[... diff truncated ...]\n';
        reviewed.push(file.path);
      } else {
        skipped.push(file.path);
      }
      truncated = true;
      continue;
    }
    out += file.text;
    reviewed.push(file.path);
  }
  return { diff: out, reviewed, skipped, truncated };
}

export function buildPrompt({ title = '', body = '', diff, language = 'English', extraInstructions = '' }) {
  const system = [
    'You are Grok, acting as a senior software engineer reviewing a GitHub pull request.',
    'Be specific, actionable and concise. Reference file paths and line context from the diff.',
    'Prioritise: bugs and correctness, security issues, performance, then readability.',
    'Do not invent code that is not in the diff. If the change looks good, say so briefly.',
    `Write the review in ${language}, formatted as GitHub Markdown.`,
  ].join('\n');

  const prompt = [
    `Pull request title: ${title || '(none)'}`,
    `Pull request description:\n${body ? body.slice(0, 4000) : '(none)'}`,
    extraInstructions ? `Team guidance:\n${extraInstructions}` : '',
    [
      'Respond with these sections:',
      '### Summary — 1-3 sentences on what the PR does.',
      '### Issues — a numbered list; prefix each item with 🔴 (must fix), 🟡 (should fix) or 🔵 (nit). Write "None found." if empty.',
      '### Suggestions — optional improvements, with short code snippets when useful.',
      '### Verdict — one of: ✅ Looks good, ⚠️ Needs changes, ❌ Blocking issues.',
    ].join('\n'),
    `Unified diff:\n\`\`\`diff\n${diff}\n\`\`\``,
  ]
    .filter(Boolean)
    .join('\n\n');

  return { system, prompt };
}

export function formatComment(review, { model, reviewed = [], skipped = [], truncated = false } = {}) {
  const meta = [
    `Model: \`${model}\``,
    `${reviewed.length} file(s) reviewed`,
    skipped.length ? `${skipped.length} skipped` : '',
    truncated ? 'diff truncated' : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return `${MARKER}\n## 🤖 Grok PR Review\n\n${review}\n\n---\n<sub>${meta} · powered by [grok-pr-review](https://github.com/myn4ki/grok-pr-review)</sub>\n`;
}
