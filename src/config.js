function invalid(message) {
  const error = new Error(message);
  error.name = 'ConfigError';
  throw error;
}

function loadConfig(env = process.env) {
  function required(name) {
    const value = env[name]?.trim();
    if (!value || /^(YOUR_|your_|replace[-_]|<)/.test(value)) {
      invalid(`Set ${name} in your hosting environment or .env file.`);
    }
    return value;
  }

  function integer(name, fallback, min, max) {
    const value = env[name]?.trim();
    if (!value) return fallback;
    if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max) {
      invalid(`${name} must be a whole number between ${min} and ${max}.`);
    }
    return Number(value);
  }

  const telegramToken = required('TELEGRAM_TOKEN');
  const aiApiKey = required('AI_API_KEY');
  let url;
  try {
    url = new URL(env.AI_BASE_URL?.trim() || 'https://www.freeai.com/api/v1');
  } catch {
    invalid('AI_BASE_URL must be a valid OpenAI-compatible base URL.');
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    invalid('AI_BASE_URL must use HTTP or HTTPS without credentials, a query, or a fragment.');
  }
  if (url.pathname.replace(/\/+$/, '').endsWith('/chat/completions')) {
    invalid('AI_BASE_URL must be the base URL, without /chat/completions.');
  }
  return {
    telegramToken,
    aiApiKey,
    aiBaseUrl: url.toString().replace(/\/+$/, ''),
    aiModel: env.AI_MODEL?.trim() || 'auto/chat:free',
    aiTimeoutMs: integer('AI_TIMEOUT_MS', 45000, 1000, 120000),
    aiMaxTokens: integer('AI_MAX_TOKENS', 4096, 64, 16384),
  };
}

module.exports = { loadConfig };
