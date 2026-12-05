import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askGrok, extractText } from '../src/grok.js';

const sample = {
  object: 'response',
  status: 'completed',
  output: [
    { type: 'reasoning', summary: [] },
    {
      type: 'message',
      role: 'assistant',
      content: [{ type: 'output_text', text: 'Hello from Grok', annotations: [] }],
    },
  ],
  error: null,
};

function fakeFetch(status, body, calls = []) {
  return async (url, init) => {
    calls.push({ url, init });
    return {
      ok: status >= 200 && status < 300,
      status,
      text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
    };
  };
}

test('extractText skips reasoning items and joins output_text parts', () => {
  assert.equal(extractText(sample), 'Hello from Grok');
  assert.equal(extractText({}), '');
  assert.equal(extractText(null), '');
});

test('askGrok sends a Responses API request and returns text', async () => {
  const calls = [];
  const text = await askGrok({
    apiKey: 'test-key',
    model: 'grok-test',
    system: 'sys',
    prompt: 'hi',
    fetchImpl: fakeFetch(200, sample, calls),
  });
  assert.equal(text, 'Hello from Grok');
  assert.equal(calls[0].url, 'https://api.x.ai/v1/responses');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer test-key');
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.model, 'grok-test');
  assert.deepEqual(body.input, [
    { role: 'system', content: 'sys' },
    { role: 'user', content: 'hi' },
  ]);
  assert.equal(body.store, false);
});

test('askGrok throws a readable error on API failure', async () => {
  await assert.rejects(
    askGrok({ apiKey: 'k', prompt: 'x', fetchImpl: fakeFetch(401, { error: { message: 'bad key' } }) }),
    /xAI API error \(401\): bad key/,
  );
});

test('askGrok requires an API key', async () => {
  await assert.rejects(askGrok({ apiKey: '', prompt: 'x', fetchImpl: fakeFetch(200, sample) }), /XAI_API_KEY/);
});
