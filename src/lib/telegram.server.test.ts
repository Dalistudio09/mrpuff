import assert from "node:assert/strict";
import test from "node:test";
import { readBotToken, readRecipientIds } from "./telegram.server.ts";

test("token accepts TELEGRAM_BOT_TOKEN or BOT_TOKEN", () => {
  assert.equal(readBotToken({ TELEGRAM_BOT_TOKEN: " aaa ", BOT_TOKEN: "bbb" }), "aaa");
  assert.equal(readBotToken({ BOT_TOKEN: " bbb " }), "bbb");
  assert.equal(readBotToken({}), null);
});

test("TELEGRAM_CHAT_ID is the recipient list when it is set", () => {
  assert.deepEqual(readRecipientIds({ TELEGRAM_CHAT_ID: "111, 222,111" }), ["111", "222"]);
  assert.deepEqual(readRecipientIds({ TELEGRAM_CHAT_ID: "@shop" }), ["@shop"]);
});

test("without a chat id, orders go to the Mini App admin ids", () => {
  assert.deepEqual(readRecipientIds({}), ["743736933", "6269955180"]);
  assert.deepEqual(readRecipientIds({ TELEGRAM_ADMIN_IDS: "6269955180, 99, no" }), [
    "743736933",
    "6269955180",
    "99",
  ]);
});
