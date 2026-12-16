function roomKey(message) {
  return `${message.chat.id}:${message.message_thread_id || 0}`;
}

function describe(message) {
  const author = message.sender_chat || message.from || {};
  const result = {
    message_id: message.message_id,
    date: message.date,
    sender: {
      id: author.id,
      name: (author.title || [author.first_name, author.last_name].filter(Boolean).join(' ')).slice(0, 200),
      username: author.username,
    },
    text: (message.text || message.caption || '').slice(0, 6000),
  };
  if (!message.text) result.attachment = 'Only the caption is available; the attachment has not been read.';
  return result;
}

function toEntry(message, botId) {
  if (message.from?.id === botId && !message.sender_chat) {
    return { id: message.message_id, role: 'assistant', content: message.text || '' };
  }
  const data = describe(message);
  const reply = message.reply_to_message;
  if (reply && roomKey(reply) === roomKey(message)) {
    data.reply_to = describe(reply);
    if (message.quote?.text) data.quoted_text = message.quote.text.slice(0, 6000);
  }
  return { id: message.message_id, role: 'user', content: JSON.stringify(data) };
}

class History {
  constructor({ maxRooms = 500, maxMessages = 40, maxCharacters = 24000, ttlMs = 6 * 60 * 60 * 1000, now = Date.now } = {}) {
    this.rooms = new Map();
    this.limits = { maxRooms, maxMessages, maxCharacters, ttlMs };
    this.now = now;
  }

  room(key) {
    const now = this.now();
    for (const [id, room] of this.rooms) {
      if (now - room.touched > this.limits.ttlMs) this.rooms.delete(id);
    }
    const room = this.rooms.get(key) || { messages: [] };
    this.rooms.delete(key);
    room.touched = now;
    this.rooms.set(key, room);
    if (this.rooms.size > this.limits.maxRooms) this.rooms.delete(this.rooms.keys().next().value);
    return room;
  }

  has(key, id) {
    return this.room(key).messages.some(message => message.id === id);
  }

  remember(key, message, botId) {
    const room = this.room(key);
    if (room.messages.some(entry => entry.id === message.message_id)) return;
    room.messages.push(toEntry(message, botId));
    while (room.messages.length > this.limits.maxMessages) room.messages.shift();
    let size = room.messages.reduce((sum, entry) => sum + entry.content.length, 0);
    while (size > this.limits.maxCharacters && room.messages.length > 1) {
      size -= room.messages.shift().content.length;
    }
  }

  messages(key) {
    return this.room(key).messages.map(({ role, content }) => ({ role, content }));
  }

  clear(key) {
    this.rooms.delete(key);
  }
}

module.exports = { History, roomKey };
