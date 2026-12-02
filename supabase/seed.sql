-- Café Jampot starting data: menu categories, items, variants, add-ons, stock
-- switches, store settings and the merch catalogue, as they were live on 2026-10-24.
--
-- Apply it to a NEW project right after the baseline migration:
--   npx supabase db push --include-seed
-- It is not meant for an existing database (rows would clash with what is there).
-- The catalogue's merch photos ship with the website (public/merch/); photos
-- uploaded later in the owner console live in storage and are not copied.
-- Orders, customers, interest sign-ups and team roles are deliberately not included.

begin;

-- menu_categories
insert into public.menu_categories select * from json_populate_recordset(null::public.menu_categories, '[{"id":"coffee","name":"Coffee Bar","icon":"☕","menu":"bistro","station":"A","sort_order":1,"created_at":"2026-10-23T14:58:07.974277+00:00","updated_at":"2026-10-23T14:58:07.974277+00:00"}, 
 {"id":"desserts","name":"Desserts","icon":"🍰","menu":"bistro","station":"A","sort_order":2,"created_at":"2026-10-23T14:58:07.974277+00:00","updated_at":"2026-10-23T14:58:07.974277+00:00"}, 
 {"id":"fries-munchies","name":"Fries & Munchies","icon":"🍟","menu":"jampot","station":"B","sort_order":1,"created_at":"2026-10-23T14:58:07.974277+00:00","updated_at":"2026-10-23T14:58:07.974277+00:00"}, 
 {"id":"maggi-starters","name":"Maggi & Starters","icon":"🍜","menu":"jampot","station":"B","sort_order":2,"created_at":"2026-10-23T14:58:07.974277+00:00","updated_at":"2026-10-23T14:58:07.974277+00:00"}, 
 {"id":"eggs","name":"Eggs","icon":"🥚","menu":"jampot","station":"A","sort_order":3,"created_at":"2026-10-23T14:58:07.974277+00:00","updated_at":"2026-10-23T14:58:07.974277+00:00"}, 
 {"id":"grill","name":"From the Grill","icon":"🥪","menu":"jampot","station":"A","sort_order":4,"created_at":"2026-10-23T14:58:07.974277+00:00","updated_at":"2026-10-23T14:58:07.974277+00:00"}, 
 {"id":"pasta","name":"Pasta","icon":"🍝","menu":"jampot","station":"B","sort_order":5,"created_at":"2026-10-23T14:58:07.974277+00:00","updated_at":"2026-10-23T14:58:07.974277+00:00"}, 
 {"id":"chinese","name":"Chinese","icon":"🥡","menu":"jampot","station":"B","sort_order":6,"created_at":"2026-10-23T14:58:07.974277+00:00","updated_at":"2026-10-23T14:58:07.974277+00:00"}, 
 {"id":"momos","name":"Momos","icon":"🥟","menu":"jampot","station":"B","sort_order":7,"created_at":"2026-10-23T14:58:07.974277+00:00","updated_at":"2026-10-23T14:58:07.974277+00:00"}, 
 {"id":"hot-beverages","name":"Hot Beverages","icon":"🫖","menu":"jampot","station":"A","sort_order":8,"created_at":"2026-10-23T14:58:07.974277+00:00","updated_at":"2026-10-23T14:58:07.974277+00:00"}, 
 {"id":"cold-beverages","name":"Cold Beverages","icon":"🧊","menu":"jampot","station":"A","sort_order":9,"created_at":"2026-10-23T14:58:07.974277+00:00","updated_at":"2026-10-23T14:58:07.974277+00:00"}, 
 {"id":"mojitos","name":"Mojitos","icon":"🍹","menu":"jampot","station":"A","sort_order":10,"created_at":"2026-10-23T14:58:07.974277+00:00","updated_at":"2026-10-23T14:58:07.974277+00:00"}, 
 {"id":"burgers","name":"Burgers","icon":"🍔","menu":"jampot","station":"A","sort_order":11,"created_at":"2026-10-23T14:58:07.974277+00:00","updated_at":"2026-10-23T14:58:07.974277+00:00"}]');

-- menu_items
insert into public.menu_items select * from json_populate_recordset(null::public.menu_items, '[{"id":"00000000-0000-4000-8000-000000000099","name":"Chicken Burger","price":150,"category":"burgers","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000101","name":"Chicken Cheese Burger","price":170,"category":"burgers","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000098","name":"Veg Burger","price":120,"category":"burgers","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000100","name":"Veg Cheese Burger","price":140,"category":"burgers","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000058","name":"Chicken Chow Mein","price":170,"category":"chinese","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000067","name":"Chicken Fried Rice","price":170,"category":"chinese","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000061","name":"Chicken Garlic Chow Mein","price":180,"category":"chinese","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000070","name":"Chicken Garlic Fried Rice","price":180,"category":"chinese","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000064","name":"Chicken Schezwan Chow Mein","price":180,"category":"chinese","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000073","name":"Chicken Schezwan Fried Rice","price":180,"category":"chinese","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000057","name":"Egg Chow Mein","price":150,"category":"chinese","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000066","name":"Egg Fried Rice","price":150,"category":"chinese","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000060","name":"Egg Garlic Chow Mein","price":160,"category":"chinese","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000069","name":"Egg Garlic Fried Rice","price":160,"category":"chinese","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000063","name":"Egg Schezwan Chow Mein","price":160,"category":"chinese","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000072","name":"Egg Schezwan Fried Rice","price":160,"category":"chinese","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000056","name":"Veg Chow Mein","price":140,"category":"chinese","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000065","name":"Veg Fried Rice","price":140,"category":"chinese","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000059","name":"Veg Garlic Chow Mein","price":150,"category":"chinese","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000068","name":"Veg Garlic Fried Rice","price":150,"category":"chinese","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000062","name":"Veg Schezwan Chow Mein","price":150,"category":"chinese","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000071","name":"Veg Schezwan Fried Rice","price":150,"category":"chinese","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000007","name":"Affogato","price":70,"category":"coffee","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000011","name":"All Nighter Coffee","price":90,"category":"coffee","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000002","name":"Americano","price":30,"category":"coffee","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000005","name":"Café Latte","price":50,"category":"coffee","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000004","name":"Cappuccino","price":50,"category":"coffee","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000010","name":"Cold Coffee","price":70,"category":"coffee","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000001","name":"Espresso","price":30,"category":"coffee","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000009","name":"Hot Coffee","price":30,"category":"coffee","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000006","name":"Iced Americano","price":60,"category":"coffee","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000008","name":"Iced Latte","price":80,"category":"coffee","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000003","name":"Regular Coffee","price":40,"category":"coffee","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000088","name":"Cold Bournvita","price":50,"category":"cold-beverages","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000089","name":"Oreo Shake","price":80,"category":"cold-beverages","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000012","name":"Brownie","price":70,"category":"desserts","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000013","name":"Brownie with Ice Cream","price":100,"category":"desserts","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000014","name":"Choco Lava Cake","price":80,"category":"desserts","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000033","name":"Boiled Eggs","price":35,"category":"eggs","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000035","name":"Bread Omelette","price":80,"category":"eggs","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000036","name":"Egg Bhurji","price":60,"category":"eggs","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000037","name":"Egg Bhurji + Toast","price":80,"category":"eggs","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000034","name":"Omelette","price":60,"category":"eggs","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000017","name":"Cheesey Fries","price":150,"category":"fries-munchies","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000018","name":"Cheesey Peri Peri Fries","price":160,"category":"fries-munchies","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000021","name":"Crispy Corn","price":120,"category":"fries-munchies","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000019","name":"Honey Chilli Fries","price":150,"category":"fries-munchies","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000020","name":"Masala Peanuts","price":80,"category":"fries-munchies","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000016","name":"Peri Peri Fries","price":0,"category":"fries-munchies","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000015","name":"Salted Fries","price":0,"category":"fries-munchies","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000042","name":"Chicken Cheese Grill Sandwich","price":100,"category":"grill","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000040","name":"Chicken Grill Sandwich","price":80,"category":"grill","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000044","name":"Egg Sandwich","price":70,"category":"grill","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000043","name":"Paneer Grill Sandwich","price":100,"category":"grill","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000045","name":"Stuffed Garlic Bread","price":120,"category":"grill","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000041","name":"Veg Cheese Grill Sandwich","price":80,"category":"grill","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000039","name":"Veg Grill Sandwich","price":60,"category":"grill","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000085","name":"Bournvita","price":40,"category":"hot-beverages","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000084","name":"Ginger Tea","price":25,"category":"hot-beverages","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000086","name":"Haldi Doodh","price":40,"category":"hot-beverages","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000087","name":"Hot Chocolate","price":80,"category":"hot-beverages","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000025","name":"Cheese Maggi","price":80,"category":"maggi-starters","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000026","name":"Cheese Maggi with Egg","price":100,"category":"maggi-starters","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000032","name":"Chilli Chicken","price":220,"category":"maggi-starters","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000027","name":"Chilli Oil Maggi","price":80,"category":"maggi-starters","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000028","name":"Chilli Oil Maggi with Egg","price":100,"category":"maggi-starters","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000031","name":"Chilli Paneer","price":180,"category":"maggi-starters","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000022","name":"Plain Maggi","price":60,"category":"maggi-starters","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000023","name":"Plain Maggi with Egg","price":80,"category":"maggi-starters","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000024","name":"Vegetable Maggi","price":80,"category":"maggi-starters","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000030","name":"Wai Wai Bhel","price":80,"category":"maggi-starters","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000093","name":"Blue Lagoon","price":70,"category":"mojitos","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000097","name":"Cold Drink","price":0,"category":"mojitos","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000094","name":"Green Apple","price":70,"category":"mojitos","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000096","name":"Masala Coke","price":40,"category":"mojitos","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000090","name":"Nimbu Pani","price":30,"category":"mojitos","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000091","name":"Nimbu Soda","price":50,"category":"mojitos","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000095","name":"Peach Iced Tea","price":70,"category":"mojitos","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000092","name":"Virgin Mojito","price":70,"category":"mojitos","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000081","name":"Chicken Chilli Pan Fried Momos","price":130,"category":"momos","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000077","name":"Chicken Fried Momos","price":0,"category":"momos","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000083","name":"Chicken HRSC Special Momos","price":130,"category":"momos","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000079","name":"Chicken Kurkure Momos","price":130,"category":"momos","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000075","name":"Chicken Steamed Momos","price":0,"category":"momos","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000080","name":"Veg Chilli Pan Fried Momos","price":110,"category":"momos","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000076","name":"Veg Fried Momos","price":0,"category":"momos","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000082","name":"Veg HRSC Special Momos","price":110,"category":"momos","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000078","name":"Veg Kurkure Momos","price":110,"category":"momos","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000074","name":"Veg Steamed Momos","price":0,"category":"momos","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000054","name":"Chicken Pesto Pasta","price":210,"category":"pasta","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000052","name":"Chicken Pink Sauce Pasta","price":180,"category":"pasta","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000048","name":"Chicken Red Sauce Pasta","price":180,"category":"pasta","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000050","name":"Chicken White Sauce Pasta","price":180,"category":"pasta","is_veg":false,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000053","name":"Veg Pesto Pasta","price":180,"category":"pasta","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000051","name":"Veg Pink Sauce Pasta","price":150,"category":"pasta","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000047","name":"Veg Red Sauce Pasta","price":150,"category":"pasta","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}, 
 {"id":"00000000-0000-4000-8000-000000000049","name":"Veg White Sauce Pasta","price":150,"category":"pasta","is_veg":true,"is_available":true,"created_at":"2026-10-22T14:04:20.315323+00:00"}]');

-- menu_item_variants
insert into public.menu_item_variants select * from json_populate_recordset(null::public.menu_item_variants, '[{"id":"0586c039-c9b5-47d3-be82-bcf1bf682425","menu_item_id":"00000000-0000-4000-8000-000000000015","name":"Small","price":70.00,"sort_order":1,"created_at":"2026-10-23T14:25:32.670698+00:00","updated_at":"2026-10-23T14:25:32.670698+00:00"}, 
 {"id":"f5308cec-e1eb-44d3-ae8f-de64d5c2cba8","menu_item_id":"00000000-0000-4000-8000-000000000015","name":"Large","price":120.00,"sort_order":2,"created_at":"2026-10-23T14:25:32.670698+00:00","updated_at":"2026-10-23T14:25:32.670698+00:00"}, 
 {"id":"738afd42-bbe2-4f6d-8897-8cf546f87a32","menu_item_id":"00000000-0000-4000-8000-000000000016","name":"Small","price":90.00,"sort_order":1,"created_at":"2026-10-23T14:25:32.670698+00:00","updated_at":"2026-10-23T14:25:32.670698+00:00"}, 
 {"id":"0b18a167-179e-40bf-87ee-8acb151cd177","menu_item_id":"00000000-0000-4000-8000-000000000016","name":"Large","price":140.00,"sort_order":2,"created_at":"2026-10-23T14:25:32.670698+00:00","updated_at":"2026-10-23T14:25:32.670698+00:00"}, 
 {"id":"92e2829d-2441-4a0a-8789-76aea53d209f","menu_item_id":"00000000-0000-4000-8000-000000000074","name":"Small","price":70.00,"sort_order":1,"created_at":"2026-10-23T14:25:32.670698+00:00","updated_at":"2026-10-23T14:25:32.670698+00:00"}, 
 {"id":"20daac25-a317-4b2c-a2ec-1e991ee373ae","menu_item_id":"00000000-0000-4000-8000-000000000074","name":"Large","price":100.00,"sort_order":2,"created_at":"2026-10-23T14:25:32.670698+00:00","updated_at":"2026-10-23T14:25:32.670698+00:00"}, 
 {"id":"ae3181bf-ba62-4c32-854c-375e177dabd5","menu_item_id":"00000000-0000-4000-8000-000000000075","name":"Small","price":90.00,"sort_order":1,"created_at":"2026-10-23T14:25:32.670698+00:00","updated_at":"2026-10-23T14:25:32.670698+00:00"}, 
 {"id":"86160114-aff0-47e8-a276-2ed2457b34ca","menu_item_id":"00000000-0000-4000-8000-000000000075","name":"Large","price":130.00,"sort_order":2,"created_at":"2026-10-23T14:25:32.670698+00:00","updated_at":"2026-10-23T14:25:32.670698+00:00"}, 
 {"id":"634d7e57-c66f-4356-a500-f1ccc57b5414","menu_item_id":"00000000-0000-4000-8000-000000000076","name":"Small","price":90.00,"sort_order":1,"created_at":"2026-10-23T14:25:32.670698+00:00","updated_at":"2026-10-23T14:25:32.670698+00:00"}, 
 {"id":"7b956b73-c396-4d8b-8fae-c4ea93fb26e7","menu_item_id":"00000000-0000-4000-8000-000000000076","name":"Large","price":120.00,"sort_order":2,"created_at":"2026-10-23T14:25:32.670698+00:00","updated_at":"2026-10-23T14:25:32.670698+00:00"}, 
 {"id":"dd4624c0-806d-403d-893a-34a85fa6aa96","menu_item_id":"00000000-0000-4000-8000-000000000077","name":"Small","price":110.00,"sort_order":1,"created_at":"2026-10-23T14:25:32.670698+00:00","updated_at":"2026-10-23T14:25:32.670698+00:00"}, 
 {"id":"426645a7-8e23-4651-8290-cfd41fd76f01","menu_item_id":"00000000-0000-4000-8000-000000000077","name":"Large","price":150.00,"sort_order":2,"created_at":"2026-10-23T14:25:32.670698+00:00","updated_at":"2026-10-23T14:25:32.670698+00:00"}]');

-- menu_item_addons
insert into public.menu_item_addons select * from json_populate_recordset(null::public.menu_item_addons, '[{"id":"e97ad57e-a3e3-40ee-bbb6-cd206983ef44","menu_item_id":"00000000-0000-4000-8000-000000000022","name":"Egg","price":20.00,"is_veg":false,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:46:29.983568+00:00"}, 
 {"id":"7b67062d-8dd1-4a76-8bce-b7caf9adee8f","menu_item_id":"00000000-0000-4000-8000-000000000024","name":"Egg","price":20.00,"is_veg":false,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"3b1e3baa-fe38-4799-93dd-cbe7f28144a2","menu_item_id":"00000000-0000-4000-8000-000000000025","name":"Egg","price":20.00,"is_veg":false,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"f32bfe3e-5d43-4188-8a42-efa766866b65","menu_item_id":"00000000-0000-4000-8000-000000000027","name":"Egg","price":20.00,"is_veg":false,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"b3db746e-9780-4a5e-8d93-1b2f0d277130","menu_item_id":"00000000-0000-4000-8000-000000000034","name":"Extra 2 toasted bread","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"10f905d5-1a2d-490e-9491-e7abedb8f868","menu_item_id":"00000000-0000-4000-8000-000000000036","name":"Extra 2 toasted bread","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"d9c849bd-47b8-4e6d-b1ca-20981b890c70","menu_item_id":"00000000-0000-4000-8000-000000000037","name":"Extra 2 toasted bread","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"d7a49188-4b29-452f-b655-700c15cb0081","menu_item_id":"00000000-0000-4000-8000-000000000039","name":"Extra cheese","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"f24c9d76-37e2-4509-8da1-73a656f4fb0b","menu_item_id":"00000000-0000-4000-8000-000000000041","name":"Extra cheese","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"20ae3c7b-9ab5-465e-8c03-b6b4b1442bd8","menu_item_id":"00000000-0000-4000-8000-000000000042","name":"Extra cheese","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"ae08cfbc-eb95-4a80-ae16-c6b8d229783d","menu_item_id":"00000000-0000-4000-8000-000000000043","name":"Extra cheese","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"d0629b4c-65c5-4696-993b-e0452967d2ab","menu_item_id":"00000000-0000-4000-8000-000000000044","name":"Extra cheese","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"c0ef1fe3-04ab-4a53-94ca-17dc640a0b04","menu_item_id":"00000000-0000-4000-8000-000000000045","name":"Extra cheese","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"fdbc11ab-8642-4859-ae61-1b6424a4adb2","menu_item_id":"00000000-0000-4000-8000-000000000047","name":"Extra cheese","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"4e82e2db-ae96-4702-811b-b3697ac433dd","menu_item_id":"00000000-0000-4000-8000-000000000048","name":"Extra cheese","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"9b132532-4df0-4b51-83f7-027f4dc4dd11","menu_item_id":"00000000-0000-4000-8000-000000000049","name":"Extra cheese","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"563c9f9b-4c9f-4f4c-891e-c20bca4afa95","menu_item_id":"00000000-0000-4000-8000-000000000050","name":"Extra cheese","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"8dc2067a-b075-4431-8060-fe20a64e2ad1","menu_item_id":"00000000-0000-4000-8000-000000000051","name":"Extra cheese","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"06261d53-358e-4fb6-ba23-83cc56f337fd","menu_item_id":"00000000-0000-4000-8000-000000000052","name":"Extra cheese","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"6a270751-a1aa-4816-8d2a-2c42c2743488","menu_item_id":"00000000-0000-4000-8000-000000000053","name":"Extra cheese","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-22T18:34:42.591971+00:00"}, 
 {"id":"c34cc49f-c973-4670-8cf2-2bcceefdb856","menu_item_id":"00000000-0000-4000-8000-000000000054","name":"Extra cheese","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-22T18:34:42.591971+00:00","updated_at":"2026-10-23T14:23:54.399687+00:00"}, 
 {"id":"44a58d00-5533-48a0-9373-ad5fd98720a6","menu_item_id":"00000000-0000-4000-8000-000000000073","name":"Extra Cheese","price":20.00,"is_veg":true,"is_available":true,"sort_order":1,"created_at":"2026-10-23T14:41:04.346363+00:00","updated_at":"2026-10-23T14:41:15.506048+00:00"}]');

-- stock_status
insert into public.stock_status select * from json_populate_recordset(null::public.stock_status, '[{"id": "96f1593b-5448-4cee-9b17-cf8a68b88faf", "item_id": "00000000-0000-4000-8000-000000000011", "item_name": "All Nighter Coffee", "updated_at": "2026-10-23T15:06:12.044975+00:00", "is_available": true}, {"id": "3bafe7db-7ee1-48f3-8484-90973aaf1179", "item_id": "00000000-0000-4000-8000-000000000033", "item_name": "Boiled Eggs", "updated_at": "2026-10-22T16:44:12.525966+00:00", "is_available": true}, {"id": "87a77b4c-3422-4cb9-b687-424fb5d8f604", "item_id": "00000000-0000-4000-8000-000000000101", "item_name": "Chicken Cheese Burger", "updated_at": "2026-10-23T14:41:23.355496+00:00", "is_available": true}]');

-- delivery_settings
insert into public.delivery_settings select * from json_populate_recordset(null::public.delivery_settings, '[{"id": "6f507f54-efea-4908-a9ce-8e67c7daabd0", "is_open": true, "updated_at": "2026-10-22T14:09:37.290615+00:00", "dine_in_only": false, "admin_override": false}]');

-- merch_products (the final catalogue; same rows as supabase/merch_catalogue.sql)
insert into public.merch_products (id, slug, name, description, base_price, image_paths, is_active, sort_order) values
  ('58654240-b94d-5518-a10a-ac1b32414a47', 'xlri-sipper', 'XLRI Sipper', 'Matte black sipper with a flip lid and the XLRI crest. Photos are for reference; actual colours may vary.', 599, array['/merch/sipper.webp']::text[], true, 1),
  ('68bb02d8-55de-58eb-93b7-9f6a6814190a', 'xlri-ceramic-mug', 'XLRI Ceramic Mug', 'Ceramic mug with the XLRI logo and a line drawing of the campus. Choose white or black. Photos are for reference; actual colours may vary.', 300, array['/merch/mugs.webp', '/merch/mug-white.webp', '/merch/mug-black.webp']::text[], true, 2),
  ('1a5213df-0284-5667-9f6c-5f32ad3cf850', 'xlri-diary', 'XLRI Diary', 'Black hardbound diary with an elastic band, the XLRI logo on the cover and the campus drawn along the bottom. Photos are for reference; actual colours may vary.', 300, array['/merch/diary.webp']::text[], true, 3),
  ('7eb7f953-d22b-5b69-b2bd-796dee63e982', 'xlri-diary-pen-combo', 'Diary + Pen Combo', 'The XLRI diary together with the XLRI pen in its case. Photos are for reference; actual colours may vary.', 400, array['/merch/diary-pen-combo.webp', '/merch/diary.webp', '/merch/pen.webp']::text[], true, 4),
  ('4bad1d99-7101-541e-9ebb-29ac79dd6fc7', 'xlri-pen', 'XLRI Pen', 'Black ballpoint pen with the XLRI logo. Photos are for reference; actual colours may vary.', 150, array['/merch/pen.webp']::text[], true, 5),
  ('c8bea424-a282-5746-81bf-4bb05f6afeb7', 'xlri-keychain', 'XLRI Keychain', 'Round black metal keychain: the XLRI crest on the front and XLRI on the back. Photos are for reference; actual colours may vary.', 150, array['/merch/keychain.webp']::text[], true, 6);

-- Combos get their own section in the shop.
update public.merch_products set is_combo = true where slug = 'xlri-diary-pen-combo';

-- merch_variants (stock starts at 0)
insert into public.merch_variants (id, product_id, label, stock, is_active, sort_order) values
  ('974721d6-699a-5007-ac20-5a67b900828c', '58654240-b94d-5518-a10a-ac1b32414a47', 'Default', 0, true, 0),
  ('18aab762-dfa5-568c-b57d-375d78c59aa1', '68bb02d8-55de-58eb-93b7-9f6a6814190a', 'White', 0, true, 0),
  ('d8d34755-44a6-59db-8e28-e41606c927b3', '68bb02d8-55de-58eb-93b7-9f6a6814190a', 'Black', 0, true, 1),
  ('5d91fd40-eb0d-5d97-8aeb-202a5e87196a', '1a5213df-0284-5667-9f6c-5f32ad3cf850', 'Default', 0, true, 0),
  ('5f23ffb4-8cbd-5083-9a0d-ce9867e3fdfb', '7eb7f953-d22b-5b69-b2bd-796dee63e982', 'Default', 0, true, 0),
  ('09f2072d-523f-5b2c-b0ca-27f1e0160491', '4bad1d99-7101-541e-9ebb-29ac79dd6fc7', 'Default', 0, true, 0),
  ('64f699cf-1358-56c6-9a52-57d84705f1a1', 'c8bea424-a282-5746-81bf-4bb05f6afeb7', 'Default', 0, true, 0);

commit;
