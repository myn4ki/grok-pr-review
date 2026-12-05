import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MARKER, buildPrompt, formatComment, isExcluded, parsePatterns, prepareDiff, splitDiff } from '../src/review.js';

const diff = [
  'diff --git a/src/app.js b/src/app.js',
  'index 111..222 100644',
  '--- a/src/app.js',
  '+++ b/src/app.js',
  '@@ -1 +1 @@',
  '-const a = 1',
  '+const a = 2',
  'diff --git a/package-lock.json b/package-lock.json',
  '--- a/package-lock.json',
  '+++ b/package-lock.json',
  '@@ -1 +1 @@',
  '-{}',
  '+{"x":1}',
  'diff --git a/dist/bundle.js b/dist/bundle.js',
  '+minified',
  '',
].join('\n');

test('splitDiff returns one entry per file', () => {
  assert.deepEqual(
    splitDiff(diff).map((f) => f.path),
    ['src/app.js', 'package-lock.json', 'dist/bundle.js'],
  );
  assert.deepEqual(splitDiff(''), []);
});

test('isExcluded matches file names and directory globs', () => {
  const patterns = parsePatterns('package-lock.json, *.min.js, dist/**');
  assert.ok(isExcluded('package-lock.json', patterns));
  assert.ok(isExcluded('web/vendor/lib.min.js', patterns));
  assert.ok(isExcluded('dist/a/b.js', patterns));
  assert.ok(!isExcluded('src/dist.js', patterns));
});

test('prepareDiff filters excluded files', () => {
  const out = prepareDiff(diff, { exclude: parsePatterns('package-lock.json,dist/**') });
  assert.deepEqual(out.reviewed, ['src/app.js']);
  assert.deepEqual(out.skipped, ['package-lock.json', 'dist/bundle.js']);
  assert.equal(out.truncated, false);
  assert.match(out.diff, /const a = 2/);
});

test('prepareDiff respects maxChars', () => {
  const big = `diff --git a/a.txt b/a.txt\n${'+x\n'.repeat(2000)}`;
  const out = prepareDiff(big, { maxChars: 1000 });
  assert.equal(out.truncated, true);
  assert.ok(out.diff.length < 1100);
});

test('buildPrompt includes title, language and diff', () => {
  const { system, prompt } = buildPrompt({ title: 'Fix bug', diff: '+x', language: 'Vietnamese' });
  assert.match(system, /Vietnamese/);
  assert.match(prompt, /Fix bug/);
  assert.match(prompt, /```diff\n\+x\n```/);
});

test('formatComment embeds the marker and metadata', () => {
  const body = formatComment('LGTM', { model: 'grok-4.7', reviewed: ['a'], skipped: ['b'] });
  assert.ok(body.startsWith(MARKER));
  assert.match(body, /grok-4\.7/);
  assert.match(body, /1 file\(s\) reviewed · 1 skipped/);
});
