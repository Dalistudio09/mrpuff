import assert from "node:assert/strict";
import test from "node:test";
import { readBotToken, readRecipientIds, sanitizeTelegramText } from "./telegram.server.ts";

test("token accepts TELEGRAM_BOT_TOKEN or BOT_TOKEN and ignores wrapping quotes", () => {
  assert.equal(readBotToken({ TELEGRAM_BOT_TOKEN: " aaa ", BOT_TOKEN: "bbb" }), "aaa");
  assert.equal(readBotToken({ BOT_TOKEN: '"123:abc"' }), "123:abc");
  assert.equal(readBotToken({}), null);
});

test("admin chats stay in the recipient list when TELEGRAM_CHAT_ID is set", () => {
  assert.deepEqual(readRecipientIds({ TELEGRAM_CHAT_ID: "111, 222,111" }), [
    "743736933",
    "6269955180",
    "111",
    "222",
  ]);
  assert.deepEqual(readRecipientIds({ TELEGRAM_CHAT_ID: "@shop" }), ["743736933", "6269955180", "@shop"]);
});

test("without a chat id, orders go to the Mini App admin ids", () => {
  assert.deepEqual(readRecipientIds({}), ["743736933", "6269955180"]);
  assert.deepEqual(readRecipientIds({ TELEGRAM_ADMIN_IDS: "6269955180, 99, no" }), [
    "743736933",
    "6269955180",
    "99",
  ]);
});

test("telegram errors never keep a bot token", () => {
  const cleaned = sanitizeTelegramText("Unauthorized bot123456:AAExampleToken_secret in url");
  assert.equal(cleaned.includes("AAExampleToken"), false);
  assert.match(cleaned, /bot\[redacted\]/);
});
