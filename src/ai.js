const { setTimeout: pause } = require('node:timers/promises');

class AIError extends Error {
  constructor(code, status) {
    super(`AI request failed: ${code}`);
    this.name = 'AIError';
    this.code = code;
    this.status = status;
  }
}

function createAI(config, dependencies = {}) {
  const request = dependencies.fetch || globalThis.fetch;
  const wait = dependencies.pause || pause;
  const endpoint = `${config.aiBaseUrl.replace(/\/+$/, '')}/chat/completions`;

  return async function generate(messages) {
    const signal = AbortSignal.timeout(config.aiTimeoutMs);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await request(endpoint, {
          method: 'POST',
          redirect: 'error',
          headers: {
            Authorization: `Bearer ${config.aiApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: config.aiModel, messages, max_tokens: config.aiMaxTokens,
            temperature: 0.8, stream: false,
          }),
          signal,
        });
        if (!response.ok) {
          await response.body?.cancel();
          if (attempt === 0 && [429, 500, 502, 503, 504].includes(response.status)) {
            const retryAfter = Number(response.headers.get('retry-after'));
            const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : 750;
            await wait(delay, undefined, { signal });
            continue;
          }
          throw new AIError('http', response.status);
        }
        let data;
        try {
          data = await response.json();
        } catch {
          throw new AIError('invalid_response');
        }
        const text = data?.choices?.[0]?.message?.content;
        if (typeof text !== 'string' || !text.trim()) throw new AIError('empty_response');
        return text;
      } catch (error) {
        if (signal.aborted) throw new AIError('timeout');
        if (error instanceof AIError) throw error;
        throw new AIError('network');
      }
    }
  };
}

module.exports = { createAI, AIError };
