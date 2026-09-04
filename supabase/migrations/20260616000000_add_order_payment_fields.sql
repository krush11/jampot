-- Add customer email + UPI payment tracking to orders.
-- Safe to run multiple times.

alter table public.orders
  add column if not exists customer_email text,
  add column if not exists payment_method text,
  add column if not exists payment_ref text,
  add column if not exists payment_status text not null default 'unpaid';

comment on column public.orders.customer_email is 'Email of the customer (from OTP login or guest entry).';
comment on column public.orders.payment_method is 'How the order is being paid, e.g. upi, cash.';
comment on column public.orders.payment_ref is 'UPI reference / UTR number the customer entered after paying.';
comment on column public.orders.payment_status is 'unpaid | paid_unverified | paid | failed';
