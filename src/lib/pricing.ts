import type { DiscountKind } from "./types.ts";

export type { DiscountKind };

export type Discount = {
  kind: DiscountKind;
  value: number;
};

export function parseDiscount(kind: unknown, value: unknown): Discount | null {
  if (kind !== "amount" && kind !== "percent") return null;
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(amount) || amount < 1 || amount > 1_000_000) return null;
  if (kind === "percent" && amount > 100) return null;
  return { kind, value: amount };
}

/** A product discount replaces the catalog discount. They do not stack. */
export function effectiveDiscount(product: Discount | null, catalog: Discount | null): Discount | null {
  if (product) return product;
  return catalog;
}

export function discountedPrice(price: number, discount: Discount | null): number {
  if (!discount || !Number.isInteger(price) || price <= 0) return Math.max(0, price);
  if (discount.kind === "percent") {
    const percent = Math.min(100, discount.value);
    const off = Math.round((price * percent) / 100);
    return Math.max(0, price - off);
  }
  return Math.max(0, price - discount.value);
}

export function chargePrice(price: number, product: Discount | null, catalog: Discount | null): number {
  return discountedPrice(price, effectiveDiscount(product, catalog));
}
