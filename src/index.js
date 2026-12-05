#!/usr/bin/env node
// GitHub Action entry point: review the current pull request with Grok.

import { readFileSync, appendFileSync } from 'node:fs';
import { askGrok, DEFAULT_MODEL } from './grok.js';
import { createGitHub } from './github.js';
import { MARKER, buildPrompt, formatComment, parsePatterns, prepareDiff } from './review.js';

function input(name, fallback = '') {
  const value = process.env[`INPUT_${name.replace(/ /g, '_').toUpperCase()}`];
  return value === undefined || value === '' ? fallback : value.trim();
}

function setOutput(name, value) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
}

async function run() {
  const apiKey = input('xai-api-key');
  const token = input('github-token');
  const model = input('model', DEFAULT_MODEL);
  const language = input('language', 'English');
  const maxChars = Number.parseInt(input('max-diff-chars', '60000'), 10) || 60000;
  const exclude = parsePatterns(input('exclude'));
  const extraInstructions = input('extra-instructions');

  if (!apiKey) throw new Error('Input "xai-api-key" is required. Add XAI_API_KEY as a repository secret.');
  if (!token) throw new Error('Input "github-token" is empty.');

  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const pr = event.pull_request;
  if (!pr) {
    console.log('::notice::Not a pull_request event — nothing to review.');
    return;
  }
  if (pr.draft) {
    console.log('::notice::Pull request is a draft — skipping review.');
    return;
  }

  const repo = process.env.GITHUB_REPOSITORY;
  const gh = createGitHub(token);

  console.log(`Fetching diff for ${repo}#${pr.number}...`);
  const rawDiff = await gh.getPullDiff(repo, pr.number);
  const prepared = prepareDiff(rawDiff, { exclude, maxChars });

  if (!prepared.diff.trim()) {
    console.log('::notice::No reviewable changes after filtering.');
    return;
  }

  console.log(`Asking ${model} to review ${prepared.reviewed.length} file(s)...`);
  const { system, prompt } = buildPrompt({
    title: pr.title,
    body: pr.body,
    diff: prepared.diff,
    language,
    extraInstructions,
  });
  const review = await askGrok({ apiKey, model, system, prompt });
  const body = formatComment(review, { model, ...prepared });

  const existing = await gh.findComment(repo, pr.number, MARKER);
  const comment = existing
    ? await gh.updateComment(repo, existing.id, body)
    : await gh.createComment(repo, pr.number, body);

  console.log(`Review posted: ${comment.html_url}`);
  setOutput('comment-url', comment.html_url);
}

run().catch((err) => {
  console.log(`::error::${err.message}`);
  process.exitCode = 1;
});
