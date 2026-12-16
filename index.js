require('dotenv').config({ quiet: true });
const { loadConfig } = require('./src/config');
const { createBot } = require('./src/bot');

async function main() {
  const bot = createBot(loadConfig());
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      try {
        bot.stop(signal);
      } catch {
        // A signal can arrive before Telegram polling has started.
      }
    });
  }
  console.log('Starting SPONGE BOB...');
  await bot.launch({ allowedUpdates: ['message'] }, () => {
    console.log(`Connected to Telegram as @${bot.botInfo.username}.`);
    if (!bot.botInfo.can_read_all_group_messages) {
      console.warn('For group context, disable Group Privacy in BotFather and re-add the bot to the group.');
    }
  });
}

if (require.main === module) {
  main().catch(error => {
    if (error.name === 'ConfigError') {
      console.error(error.message);
    } else {
      const status = error.response?.error_code;
      const reasons = {
        401: 'Telegram rejected TELEGRAM_TOKEN. Check the token in your hosting settings.',
        409: 'Another instance is polling this bot. Run only one instance per Telegram token.',
      };
      console.error(reasons[status] || 'Telegram connection failed. Check network access and hosting logs.');
    }
    process.exitCode = 1;
  });
}

module.exports = { main };
