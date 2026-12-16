const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadConfig } = require('../src/config');

const environment = { TELEGRAM_TOKEN: '12345:test', AI_API_KEY: 'test-key' };

test('defaults match the original provider and leave room for model reasoning', () => {
  const config = loadConfig(environment);
  assert.equal(config.aiModel, 'auto/chat:free');
  assert.equal(config.aiBaseUrl, 'https://www.freeai.com/api/v1');
  assert.equal(config.aiMaxTokens, 4096);
});

test('missing credentials fail before polling starts', () => {
  assert.throws(() => loadConfig({}), /TELEGRAM_TOKEN/);
  assert.throws(() => loadConfig({ TELEGRAM_TOKEN: '12345:test' }), /AI_API_KEY/);
  assert.throws(() => loadConfig({ ...environment, AI_API_KEY: 'YOUR_API_KEY' }), /AI_API_KEY/);
});

test('configuration rejects malformed URLs and invalid token budgets without echoing values', () => {
  for (const AI_BASE_URL of ['bad-url', 'https://host/v1/chat/completions/', 'https://name:secret@host/v1', 'file:///key']) {
    assert.throws(() => loadConfig({ ...environment, AI_BASE_URL }), error =>
      error.name === 'ConfigError' && !error.message.includes('secret')
    );
  }
  for (const AI_MAX_TOKENS of ['abc', '1.5', '-1', '0', '999999']) {
    assert.throws(() => loadConfig({ ...environment, AI_MAX_TOKENS }), /AI_MAX_TOKENS/);
  }
});
