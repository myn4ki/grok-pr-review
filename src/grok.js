// Minimal, dependency-free client for the xAI Responses API.
// Docs: https://docs.x.ai/developers/rest-api-reference/inference/responses

export const DEFAULT_BASE_URL = 'https://api.x.ai/v1';
export const DEFAULT_MODEL = 'grok-4.7';

/**
 * Collect every `output_text` part from the `message` items of a Responses API result.
 * The output array may also contain `reasoning` items, so never assume output[0].
 */
export function extractText(data) {
  if (!data || !Array.isArray(data.output)) return '';
  return data.output
    .filter((item) => item && item.type === 'message' && Array.isArray(item.content))
    .flatMap((item) => item.content)
    .filter((part) => part && part.type === 'output_text' && typeof part.text === 'string')
    .map((part) => part.text)
    .join('');
}

/**
 * Send one prompt to Grok and return the generated text.
 */
export async function askGrok({
  prompt,
  system,
  apiKey = process.env.XAI_API_KEY,
  model = process.env.GROK_MODEL || DEFAULT_MODEL,
  baseUrl = process.env.XAI_BASE_URL || DEFAULT_BASE_URL,
  temperature = 0.2,
  maxOutputTokens = 4096,
  fetchImpl = globalThis.fetch,
} = {}) {
  if (!apiKey) {
    throw new Error('Missing XAI_API_KEY. Create a key in the xAI console (https://console.x.ai) and export it.');
  }
  if (!prompt) throw new Error('askGrok: prompt is required');

  const input = [];
  if (system) input.push({ role: 'system', content: system });
  input.push({ role: 'user', content: prompt });

  const res = await fetchImpl(`${baseUrl.replace(/\/+$/, '')}/responses`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      input,
      temperature,
      max_output_tokens: maxOutputTokens,
      store: false,
    }),
  });

  const raw = await res.text();
  let data = null;
  try {
    data = JSON.parse(raw);
  } catch {
    // Non-JSON body; handled below.
  }

  if (!res.ok || (data && data.error)) {
    const err = data && data.error;
    const detail = typeof err === 'string' ? err : err?.message || raw.slice(0, 500);
    throw new Error(`xAI API error (${res.status}): ${detail}`);
  }

  const text = extractText(data);
  if (!text) throw new Error('xAI API returned no text output.');
  return text.trim();
}
