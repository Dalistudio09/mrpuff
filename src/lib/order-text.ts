import { formatPrice } from "./format.ts";
import type { OrderItem } from "./types.ts";

export function buildOrderMessage(input: {
  id?: number;
  name: string;
  phone: string;
  address: string;
  comment: string;
  items: OrderItem[];
  total: number;
}): string {
  const lines = [
    input.id ? `Заказ Mr.Puff #${input.id}` : "Заказ Mr.Puff",
    `Имя: ${input.name}`,
    `Телефон: ${input.phone}`,
    `Адрес: ${input.address}`,
  ];
  if (input.comment) lines.push(`Комментарий: ${input.comment}`);
  lines.push("");
  for (const item of input.items) {
    lines.push(
      `• ${item.brand} ${item.model} — ${item.flavor} × ${item.qty} — ${formatPrice(item.price * item.qty)}`,
    );
  }
  lines.push("");
  lines.push(`Итого: ${formatPrice(input.total)}`);
  lines.push("Оплата наличными");
  return lines.join("\n");
}
