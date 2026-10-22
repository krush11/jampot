-- Two sample merch products for reviewing the shop. Safe to run more than once.
-- Not part of the migrations: run it manually, e.g.
--   npx supabase db query --linked -f supabase/seed_merch_samples.sql
-- Delete the products from the owner console (or SQL) when real stock is added.

insert into public.merch_products (slug, name, description, base_price, is_active, sort_order)
values (
  'jampot-classic-tee',
  'Jampot Classic Tee',
  'Soft cotton tee with the Jampot jar on the chest. Unisex fit.',
  499, true, 1
) on conflict (slug) do nothing;

insert into public.merch_variants (product_id, label, stock, sort_order)
select p.id, v.label, v.stock, v.sort_order
from public.merch_products p
cross join (values ('S', 8, 1), ('M', 5, 2), ('L', 1, 3), ('XL', 0, 4)) as v(label, stock, sort_order)
where p.slug = 'jampot-classic-tee'
on conflict (product_id, label) do nothing;

insert into public.merch_products (slug, name, description, base_price, is_active, allow_preorder, expected_arrival, arrival_note, sort_order)
values (
  'jampot-ceramic-mug',
  'Jampot Ceramic Mug',
  'A 300 ml glazed ceramic mug for your late-night chai.',
  299, true, true, date '2026-11-15', 'First batch is being glazed', 2
) on conflict (slug) do nothing;

insert into public.merch_variants (product_id, label, stock, sort_order)
select p.id, 'Default', 0, 1
from public.merch_products p
where p.slug = 'jampot-ceramic-mug'
on conflict (product_id, label) do nothing;
