-- Order modes (pickup / dine-in / delivery), scheduling, GST, and kitchen ETA.
-- Safe to run multiple times.

alter table public.orders
  add column if not exists order_mode text not null default 'pickup',
  add column if not exists scheduled_for timestamptz,
  add column if not exists gst numeric not null default 0,
  add column if not exists kitchen_eta integer;

comment on column public.orders.order_mode is 'pickup | dine_in | delivery';
comment on column public.orders.scheduled_for is 'If set, the slot the customer wants it for. Released to the kitchen 1h before.';
comment on column public.orders.gst is 'GST (5%) charged on the order.';
comment on column public.orders.kitchen_eta is 'Rough prep estimate in minutes at order time.';
