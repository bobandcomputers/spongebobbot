# SPONGE BOB

A Persian Telegram bot that talks through FreeAI's `auto/chat:free` model. The AI writes the answers, jokes, and emojis. It has a SpongeBob personality, answers practical questions, and is honest about being an AI.

## Run locally

Use Node.js 22 or newer.

```bash
npm ci
cp .env.example .env
```

Set `TELEGRAM_TOKEN` and `AI_API_KEY` in `.env`, then run:

```bash
npm start
```

If `.env` already exists, edit it directly. Environment variables supplied by the host take precedence over `.env`.

| Variable | Purpose | Default |
| --- | --- | --- |
| `TELEGRAM_TOKEN` | Bot token from `@BotFather` | Required |
| `AI_API_KEY` | API key for the FreeAI account | Required |
| `AI_BASE_URL` | OpenAI-compatible base URL, without `/chat/completions` | `https://www.freeai.com/api/v1` |
| `AI_MODEL` | Model sent to the provider | `auto/chat:free` |
| `AI_TIMEOUT_MS` | Total request deadline, including a possible retry | `45000` |
| `AI_MAX_TOKENS` | Output token budget, including reasoning on models that use it | `4096` |

The provider and model can be changed using these variables. The bot calls the provider directly and does not need OpenCode installed on the hosting machine.

Keep the default output budget unless you have tested a lower value with your provider. FreeAI's automatic route can select a model that spends part of this budget on reasoning; a very small budget can end before it produces a final answer. The bot only sends the final answer to Telegram.

## Deploy to Botkeep or another Node.js host

1. Upload `spongebobbot.zip` as the source ZIP. `package.json` and `index.js` are at the ZIP root.
2. Select Node.js 22 or newer. Install dependencies with `npm ci`; use `npm start` as the start command.
3. Set `TELEGRAM_TOKEN` and `AI_API_KEY` in the hosting environment. If the host has no environment editor, create `.env` in its file manager using `.env.example` as the template. A locally prepared `.env` may already contain the FreeAI key; it is intentionally excluded from the source ZIP.
4. Stop the previous version before starting the replacement. Only one polling instance can use a Telegram token at a time.
5. Send `/start` in a private chat and ask a question in Persian. Then reply to the answer with a follow-up question to check memory.

This is a long-running polling process. It needs outbound access to Telegram and the AI provider; it does not need a public web address or an inbound port.

Rebuild the source ZIP on this development machine with:

```bash
npm run package
```

Packaging uses Python 3's standard library. It checks the hosting limit of 200 files and 5 MB uncompressed, rejects symlinks and binary content, and includes UTF-8 source only. `.env`, `node_modules`, old archives, and `index.js.fixed` are excluded.

## How conversation works

- In private chats, every text message goes to the AI. `/start` and `/help` are also answered by the AI.
- In groups, every received text message goes to the AI with recent conversation context. The model decides whether to join an unaddressed conversation or stay silent. There are no keyword replies or random response rules.
- A mention of the bot's Telegram username, a reply to its message, or a command requests an answer. A provider failure produces a short Persian error notice, rather than a pretend AI answer.
- Recent messages include sender names, message IDs, captions, and the text of the message being replied to. Private chats and forum topics have separate histories.
- `/reset` clears memory for the current chat or forum topic. Group resets require a group owner or administrator.
- Responses are sent as plain text. Names and answers containing `*`, `_`, `<`, or emojis do not trigger Telegram's Markdown parser. Long responses are split within Telegram's message limit.

To let the bot receive ordinary group messages, open `@BotFather`, choose `/setprivacy`, select the bot, and choose **Disable**. Remove and re-add the bot to existing groups after changing privacy mode. With privacy enabled, the bot only knows the messages Telegram delivers to it, typically commands, mentions, and replies.

Memory lives in the running process: up to 40 messages and roughly 24,000 characters per chat or topic, with a six-hour idle expiry and a maximum of 500 conversations. It clears on restart. Telegram does not provide earlier group history to the bot. Concurrent messages within one conversation are handled in order; pending work is bounded.

The current bot processes text and media captions. It does not read images, transcribe voice messages, browse the web, or retrieve live information. Conversation context is sent to the configured AI provider. The application does not write chat history to disk or print message text and credentials in its own error logs.

## Verify changes

```bash
npm test
```

Tests use the real Telegraf message handling and local HTTP endpoints for Telegram and the AI provider. They cover provider calls, group and quoted reply context, captions, separate histories, memory limits and expiry, concurrent messages, duplicate updates, reset permissions, plain-text delivery, long Unicode replies, request deadlines, and recovery from provider and delivery errors. They do not contact the deployed Telegram bot.

## Troubleshooting

- **Missing configuration:** set both `TELEGRAM_TOKEN` and `AI_API_KEY` on the host. Uploading the source ZIP does not upload credentials.
- **Telegram 401:** check the Telegram token. The FreeAI key belongs in `AI_API_KEY`, not `TELEGRAM_TOKEN`.
- **Telegram 409:** stop another local or hosted instance using the same Telegram token.
- **AI status 401 or 403 in logs:** check the AI key and access to the selected model.
- **AI status 429:** the provider is rate limiting requests. A transient failure is retried once within the total deadline.
- **No ordinary group context:** check BotFather privacy mode, re-add the bot, and send new messages. The bot cannot recover earlier group history.

The personality prompt is in `src/bot.js`; provider requests are in `src/ai.js`, memory is in `src/history.js`, and startup configuration is in `src/config.js`.
