-- Per-product and catalog discounts. A product discount replaces the catalog one.

alter table products add column if not exists discount_kind text;
alter table products add column if not exists discount_value integer not null default 0;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_discount_kind_chk') then
    alter table products add constraint products_discount_kind_chk
      check (discount_kind is null or discount_kind in ('amount', 'percent'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_discount_value_chk') then
    alter table products add constraint products_discount_value_chk
      check (discount_value >= 0 and discount_value <= 1000000);
  end if;
end $$;
