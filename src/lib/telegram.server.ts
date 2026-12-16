/**
 * Server-only Telegram Bot API notify. The token is read from the environment
 * at request time and is never embedded in client code or logs.
 *
 * Recipients are the same admin chats the Mini App notifies, plus any
 * TELEGRAM_CHAT_ID / TELEGRAM_ADMIN_IDS values. A chat id does not replace
 * the admin list: one bad chat must not block the others.
 */
const MINI_APP_ADMIN_IDS = ["743736933", "6269955180"];

export type TokenSource = "TELEGRAM_BOT_TOKEN" | "BOT_TOKEN";

export type TelegramSendResult = {
  chatId: string;
  ok: boolean;
  error: string | null;
};

export type TelegramProbe = {
  tokenPresent: boolean;
  tokenSource: TokenSource | null;
  recipients: string[];
  getMe: { ok: boolean; username: string | null; error: string | null };
  sends: TelegramSendResult[];
};

function cleanEnv(raw: string | undefined): string {
  let value = raw?.trim() ?? "";
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }
  return value;
}

export function sanitizeTelegramText(text: string): string {
  return text.replace(/bot\d+:[A-Za-z0-9_-]+/gi, "bot[redacted]").slice(0, 180);
}

export function readBotToken(env: NodeJS.ProcessEnv = process.env): string | null {
  return readToken(env).token;
}

export function readToken(env: NodeJS.ProcessEnv = process.env): {
  token: string | null;
  source: TokenSource | null;
} {
  const primary = cleanEnv(env.TELEGRAM_BOT_TOKEN);
  if (primary) return { token: primary, source: "TELEGRAM_BOT_TOKEN" };
  const fallback = cleanEnv(env.BOT_TOKEN);
  if (fallback) return { token: fallback, source: "BOT_TOKEN" };
  return { token: null, source: null };
}

function splitList(raw: string | undefined): string[] {
  return cleanEnv(raw)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function numericIds(raw: string | undefined): string[] {
  return splitList(raw).filter((id) => {
    const value = Number(id);
    return /^-?\d+$/.test(id) && Number.isFinite(value) && value !== 0;
  });
}

export function readRecipientIds(env: NodeJS.ProcessEnv = process.env): string[] {
  return [...new Set([...MINI_APP_ADMIN_IDS, ...numericIds(env.TELEGRAM_ADMIN_IDS), ...splitList(env.TELEGRAM_CHAT_ID)])];
}

function chatIdValue(chatId: string): string | number {
  return /^-?\d+$/.test(chatId) ? Number(chatId) : chatId;
}

type TelegramCall = {
  ok: boolean;
  status: number;
  description: string | null;
  result: { username?: string } | null;
};

async function callTelegram(token: string, method: string, body: Record<string, unknown>): Promise<TelegramCall> {
  let response: Response;
  try {
    response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return { ok: false, status: 0, description: "Telegram request failed", result: null };
  }
  const text = await response.text();
  let description: string | null = null;
  let result: { username?: string } | null = null;
  let ok = false;
  try {
    const json = JSON.parse(text) as { ok?: boolean; description?: string; result?: { username?: string } };
    ok = response.ok && json.ok === true;
    description = typeof json.description === "string" ? json.description : null;
    result = json.result ?? null;
  } catch {
    description = text.trim() || null;
  }
  return {
    ok,
    status: response.status,
    description: description ? sanitizeTelegramText(description) : null,
    result,
  };
}

function formatCall(call: TelegramCall): string {
  const detail = call.description ? `: ${call.description}` : "";
  return `Telegram ${call.status || "network"}${detail}`;
}

async function sendOne(token: string, chatId: string, text: string): Promise<TelegramSendResult> {
  const call = await callTelegram(token, "sendMessage", {
    chat_id: chatIdValue(chatId),
    text,
  });
  if (!call.ok) {
    const error = formatCall(call);
    console.error(`[telegram] sendMessage ${chatId} ${error}`);
    return { chatId, ok: false, error };
  }
  return { chatId, ok: true, error: null };
}

export async function sendTelegramMessage(text: string): Promise<void> {
  const { token } = readToken();
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN or BOT_TOKEN is not set");
  const recipients = readRecipientIds();
  if (recipients.length === 0) throw new Error("No Telegram recipients");
  const results: TelegramSendResult[] = [];
  for (const chatId of recipients) results.push(await sendOne(token, chatId, text));
  const failed = results.filter((item) => !item.ok);
  if (failed.length === results.length) {
    throw new Error(failed.map((item) => `${item.chatId} ${item.error}`).join("; "));
  }
  if (failed.length > 0) {
    console.error(`[telegram] ${failed.length} of ${results.length} notifications failed`);
  }
}

export async function probeTelegram(): Promise<TelegramProbe> {
  const { token, source } = readToken();
  const recipients = readRecipientIds();
  if (!token) {
    return {
      tokenPresent: false,
      tokenSource: null,
      recipients,
      getMe: { ok: false, username: null, error: "TELEGRAM_BOT_TOKEN or BOT_TOKEN is not set" },
      sends: [],
    };
  }
  const me = await callTelegram(token, "getMe", {});
  const sends: TelegramSendResult[] = [];
  for (const chatId of recipients) {
    sends.push(await sendOne(token, chatId, "Mr.Puff: проверка связи"));
  }
  return {
    tokenPresent: true,
    tokenSource: source,
    recipients,
    getMe: {
      ok: me.ok,
      username: me.result?.username ?? null,
      error: me.ok ? null : formatCall(me),
    },
    sends,
  };
}
