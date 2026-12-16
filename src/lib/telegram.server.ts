/**
 * Server-only Telegram Bot API notify. The token is read from the environment
 * at request time and is never embedded in client code.
 *
 * Same names as the Mini App (mrpuffapp): TELEGRAM_BOT_TOKEN or BOT_TOKEN.
 * Recipients: TELEGRAM_CHAT_ID when set, otherwise the Mini App admin ids
 * (the same constants, plus TELEGRAM_ADMIN_IDS).
 */
const MINI_APP_ADMIN_IDS = ["743736933", "6269955180"];

export function readBotToken(env: NodeJS.ProcessEnv = process.env): string | null {
  const token = env.TELEGRAM_BOT_TOKEN?.trim() || env.BOT_TOKEN?.trim();
  return token || null;
}

function splitList(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function readRecipientIds(env: NodeJS.ProcessEnv = process.env): string[] {
  const chat = splitList(env.TELEGRAM_CHAT_ID);
  if (chat.length > 0) return [...new Set(chat)];
  const extras = splitList(env.TELEGRAM_ADMIN_IDS).filter((id) => {
    const value = Number(id);
    return Number.isFinite(value) && value > 0;
  });
  return [...new Set([...MINI_APP_ADMIN_IDS, ...extras])];
}

async function sendOne(token: string, chatId: string, text: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new Error("Telegram request failed");
  }
  const payload = (await response.json().catch(() => null)) as { ok?: boolean } | null;
  if (!response.ok || !payload?.ok) {
    throw new Error(`Telegram request failed (${response.status})`);
  }
}

export async function sendTelegramMessage(text: string): Promise<void> {
  const token = readBotToken();
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN or BOT_TOKEN is not set");
  }
  const recipients = readRecipientIds();
  if (recipients.length === 0) {
    throw new Error("TELEGRAM_CHAT_ID or TELEGRAM_ADMIN_IDS is not set");
  }
  const errors: string[] = [];
  for (const chatId of recipients) {
    try {
      await sendOne(token, chatId, text);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : "Telegram request failed");
    }
  }
  if (errors.length === recipients.length) {
    throw new Error(errors[0] ?? "Telegram request failed");
  }
  if (errors.length > 0) {
    console.error(`[telegram] ${errors.length} of ${recipients.length} notifications failed`);
  }
}
