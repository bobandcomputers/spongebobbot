const assert = require('node:assert/strict');
const { test } = require('node:test');
const { History, roomKey } = require('../src/history');

function message(id, text, chat = 1) {
  return {
    message_id: id, date: 1700000000,
    chat: { id: chat, type: 'private' },
    from: { id: 42, first_name: 'آزمایش' }, text,
  };
}

test('long conversations retain recent messages within both memory budgets', () => {
  const history = new History({ maxMessages: 3, maxCharacters: 1000 });
  for (let id = 1; id <= 20; id++) history.remember('1:0', message(id, `پیام ${id}`), 900);
  assert.deepEqual(history.messages('1:0').map(entry => JSON.parse(entry.content).text), ['پیام 18', 'پیام 19', 'پیام 20']);
  history.remember('1:0', message(21, '🍍'.repeat(350)), 900);
  const recent = history.messages('1:0');
  assert.ok(recent.reduce((size, entry) => size + entry.content.length, 0) <= 1000);
  assert.equal(JSON.parse(recent.at(-1).content).text, '🍍'.repeat(350));
});

test('inactive conversations expire and an active conversation keeps its context', () => {
  let now = 0;
  const history = new History({ ttlMs: 100, now: () => now });
  history.remember('1:0', message(1, 'قدیمی'), 900);
  history.remember('2:0', message(2, 'فعال', 2), 900);
  now = 80;
  history.messages('2:0');
  now = 120;
  assert.match(history.messages('2:0')[0].content, /فعال/);
  assert.deepEqual(history.messages('1:0'), []);
});

test('the conversation limit evicts the least recently used room', () => {
  const history = new History({ maxRooms: 2 });
  history.remember('1:0', message(1, 'اول'), 900);
  history.remember('2:0', message(2, 'دوم', 2), 900);
  history.messages('1:0');
  history.remember('3:0', message(3, 'سوم', 3), 900);
  assert.match(history.messages('1:0')[0].content, /اول/);
  assert.match(history.messages('3:0')[0].content, /سوم/);
  assert.deepEqual(history.messages('2:0'), []);
});

test('replies from another chat never enter the conversation context', () => {
  const history = new History();
  const current = { ...message(1, 'سلام'), reply_to_message: message(2, 'متن خصوصی دیگر', 2) };
  history.remember(roomKey(current), current, 900);
  assert.doesNotMatch(history.messages(roomKey(current))[0].content, /متن خصوصی دیگر/);
});
