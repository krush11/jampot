-- Café Jampot merch catalogue (The Stitch Hut, "CAFE JAMPOT XLRI_FINAL.pdf").
--
-- Loads the final catalogue into an EXISTING database and removes any other merch
-- products (the old samples). Safe to run more than once: names, prices, photos
-- and order are updated, stock counts are left as they are.
-- Run it with:  npx supabase db query --remote -f supabase/merch_catalogue.sql
-- New projects get the same rows from seed.sql (db push --include-seed).
--
-- Photos ship with the website (public/merch/), so nothing needs uploading.
-- Stock starts at 0: customers can show interest until you record stock arriving
-- (owner console -> Merch -> Products -> Receive stock).

begin;

-- Removing a product also removes its sizes. This stops (and changes nothing) if an
-- unpaid or unfinished order still uses one of the old products.
delete from public.merch_products where id not in ('58654240-b94d-5518-a10a-ac1b32414a47', '68bb02d8-55de-58eb-93b7-9f6a6814190a', '1a5213df-0284-5667-9f6c-5f32ad3cf850', '7eb7f953-d22b-5b69-b2bd-796dee63e982', '4bad1d99-7101-541e-9ebb-29ac79dd6fc7', 'c8bea424-a282-5746-81bf-4bb05f6afeb7');

insert into public.merch_products (id, slug, name, description, base_price, image_paths, is_active, sort_order) values
  ('58654240-b94d-5518-a10a-ac1b32414a47', 'xlri-sipper', 'XLRI Sipper', 'Matte black sipper with a flip lid and the XLRI crest. Photos are for reference; actual colours may vary.', 599, array['/merch/sipper.webp']::text[], true, 1),
  ('68bb02d8-55de-58eb-93b7-9f6a6814190a', 'xlri-ceramic-mug', 'XLRI Ceramic Mug', 'Ceramic mug with the XLRI logo and a line drawing of the campus. Choose white or black. Photos are for reference; actual colours may vary.', 300, array['/merch/mugs.webp', '/merch/mug-white.webp', '/merch/mug-black.webp']::text[], true, 2),
  ('1a5213df-0284-5667-9f6c-5f32ad3cf850', 'xlri-diary', 'XLRI Diary', 'Black hardbound diary with an elastic band, the XLRI logo on the cover and the campus drawn along the bottom. Photos are for reference; actual colours may vary.', 300, array['/merch/diary.webp']::text[], true, 3),
  ('7eb7f953-d22b-5b69-b2bd-796dee63e982', 'xlri-diary-pen-combo', 'Diary + Pen Combo', 'The XLRI diary together with the XLRI pen in its case. Photos are for reference; actual colours may vary.', 400, array['/merch/diary-pen-combo.webp', '/merch/diary.webp', '/merch/pen.webp']::text[], true, 4),
  ('4bad1d99-7101-541e-9ebb-29ac79dd6fc7', 'xlri-pen', 'XLRI Pen', 'Black ballpoint pen with the XLRI logo. Photos are for reference; actual colours may vary.', 150, array['/merch/pen.webp']::text[], true, 5),
  ('c8bea424-a282-5746-81bf-4bb05f6afeb7', 'xlri-keychain', 'XLRI Keychain', 'Round black metal keychain: the XLRI crest on the front and XLRI on the back. Photos are for reference; actual colours may vary.', 150, array['/merch/keychain.webp']::text[], true, 6)
on conflict (id) do update set
  slug = excluded.slug,
  name = excluded.name,
  description = excluded.description,
  base_price = excluded.base_price,
  image_paths = excluded.image_paths,
  is_active = excluded.is_active,
  sort_order = excluded.sort_order;

-- Combos get their own section in the shop.
update public.merch_products set is_combo = true where slug = 'xlri-diary-pen-combo';

insert into public.merch_variants (id, product_id, label, stock, is_active, sort_order) values
  ('974721d6-699a-5007-ac20-5a67b900828c', '58654240-b94d-5518-a10a-ac1b32414a47', 'Default', 0, true, 0),
  ('18aab762-dfa5-568c-b57d-375d78c59aa1', '68bb02d8-55de-58eb-93b7-9f6a6814190a', 'White', 0, true, 0),
  ('d8d34755-44a6-59db-8e28-e41606c927b3', '68bb02d8-55de-58eb-93b7-9f6a6814190a', 'Black', 0, true, 1),
  ('5d91fd40-eb0d-5d97-8aeb-202a5e87196a', '1a5213df-0284-5667-9f6c-5f32ad3cf850', 'Default', 0, true, 0),
  ('5f23ffb4-8cbd-5083-9a0d-ce9867e3fdfb', '7eb7f953-d22b-5b69-b2bd-796dee63e982', 'Default', 0, true, 0),
  ('09f2072d-523f-5b2c-b0ca-27f1e0160491', '4bad1d99-7101-541e-9ebb-29ac79dd6fc7', 'Default', 0, true, 0),
  ('64f699cf-1358-56c6-9a52-57d84705f1a1', 'c8bea424-a282-5746-81bf-4bb05f6afeb7', 'Default', 0, true, 0)
on conflict (id) do update set
  label = excluded.label,
  is_active = excluded.is_active,
  sort_order = excluded.sort_order;

commit;
