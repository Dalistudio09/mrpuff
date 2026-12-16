import assert from "node:assert/strict";
import test from "node:test";
import { buildOrderMessage } from "./order-text.ts";
import { chargePrice, discountedPrice, parseDiscount } from "./pricing.ts";

test("percent and amount discounts round to whole tenge", () => {
  assert.equal(discountedPrice(11000, { kind: "percent", value: 10 }), 9900);
  assert.equal(discountedPrice(10500, { kind: "percent", value: 10 }), 9450);
  assert.equal(discountedPrice(11000, { kind: "amount", value: 500 }), 10500);
  assert.equal(discountedPrice(400, { kind: "amount", value: 500 }), 0);
  assert.equal(discountedPrice(11000, { kind: "percent", value: 100 }), 0);
  assert.equal(discountedPrice(11000, null), 11000);
});

test("a product discount replaces the catalog discount", () => {
  const catalog = parseDiscount("percent", 10);
  const product = parseDiscount("amount", 500);
  assert.equal(chargePrice(11000, product, catalog), 10500);
  assert.equal(chargePrice(11000, null, catalog), 9900);
  assert.equal(parseDiscount("percent", 0), null);
  assert.equal(parseDiscount("percent", 101), null);
  assert.equal(parseDiscount("nope", 10), null);
});

test("order message keeps the WhatsApp details and the cash caption", () => {
  const text = buildOrderMessage({
    id: 6,
    name: "Алия",
    phone: "+7 (707) 111-22-33",
    address: "Абая 10",
    comment: "Домофон 12",
    items: [
      {
        productId: 1,
        brand: "WAKA",
        model: "LIGHT 8000",
        flavor: "Манго лёд",
        price: 9450,
        qty: 2,
      },
    ],
    total: 18900,
  });
  assert.match(text, /Заказ Mr\.Puff #6/);
  assert.match(text, /Имя: Алия/);
  assert.match(text, /Телефон: \+7 \(707\) 111-22-33/);
  assert.match(text, /Адрес: Абая 10/);
  assert.match(text, /Комментарий: Домофон 12/);
  assert.match(text, /WAKA LIGHT 8000 — Манго лёд × 2 — 18\s900 ₸/);
  assert.match(text, /Итого: 18\s900 ₸/);
  assert.match(text, /Оплата наличными/);
  assert.doesNotMatch(text, /только наличными/);
  assert.doesNotMatch(text, /WhatsApp/);
});
