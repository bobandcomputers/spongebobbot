const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createAI } = require('../src/ai');

const config = {
  aiBaseUrl: 'https://example.test/v1', aiApiKey: 'private-test-key',
  aiModel: 'auto/chat:free', aiMaxTokens: 4096, aiTimeoutMs: 100,
};

test('only the final answer is returned; provider reasoning stays private', async () => {
  const generate = createAI(config, {
    fetch: async (url, options) => {
      assert.equal(url, 'https://example.test/v1/chat/completions');
      assert.equal(options.headers.Authorization, 'Bearer private-test-key');
      assert.equal(JSON.parse(options.body).max_tokens, 4096);
      return Response.json({ choices: [{ message: { content: '۴۲ 🍍', reasoning: 'private reasoning' } }] });
    },
  });
  assert.equal(await generate([{ role: 'user', content: '۱۳ + ۲۹؟' }]), '۴۲ 🍍');
});

test('an empty final answer is an error even if reasoning exists', async () => {
  const generate = createAI(config, {
    fetch: async () => Response.json({ choices: [{ finish_reason: 'length', message: { content: '', reasoning: 'private reasoning' } }] }),
  });
  await assert.rejects(generate([]), error => error.code === 'empty_response' && !error.message.includes('private'));
});

test('a slow provider is aborted within the configured deadline', async () => {
  const generate = createAI({ ...config, aiTimeoutMs: 10 }, {
    fetch: async (_url, options) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => resolve(Response.json({})), 500);
      options.signal.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(options.signal.reason);
      }, { once: true });
    }),
  });
  await assert.rejects(generate([]), error => error.code === 'timeout');
});

test('malformed provider data produces an actionable error without leaking the body', async () => {
  const generate = createAI(config, { fetch: async () => new Response('private provider detail') });
  await assert.rejects(generate([]), error => error.code === 'invalid_response' && !error.message.includes('private'));
});
