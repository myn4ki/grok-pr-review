// Tiny GitHub REST helper using the built-in fetch.

const API = process.env.GITHUB_API_URL || 'https://api.github.com';

export function createGitHub(token, { fetchImpl = globalThis.fetch } = {}) {
  async function request(path, { method = 'GET', body, accept = 'application/vnd.github+json' } = {}) {
    const res = await fetchImpl(`${API}${path}`, {
      method,
      headers: {
        Accept: accept,
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'grok-pr-review',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`GitHub API ${method} ${path} failed (${res.status}): ${text.slice(0, 300)}`);
    }
    return accept.includes('diff') ? res.text() : res.json();
  }

  return {
    getPullDiff: (repo, number) =>
      request(`/repos/${repo}/pulls/${number}`, { accept: 'application/vnd.github.v3.diff' }),

    async findComment(repo, number, marker) {
      const comments = await request(`/repos/${repo}/issues/${number}/comments?per_page=100`);
      return comments.find((c) => typeof c.body === 'string' && c.body.includes(marker)) || null;
    },

    createComment: (repo, number, body) =>
      request(`/repos/${repo}/issues/${number}/comments`, { method: 'POST', body: { body } }),

    updateComment: (repo, id, body) =>
      request(`/repos/${repo}/issues/comments/${id}`, { method: 'PATCH', body: { body } }),
  };
}
