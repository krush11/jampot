-- Release expired payment holds every minute.
--
-- Until now an unpaid hold only gave its stock back when something happened to
-- call expire_stale_merch_orders() (a new order, or the owner opening the
-- console), so the shop could show items as unavailable long after the
-- customer's 30 minutes ran out. A scheduled job makes it prompt.

create extension if not exists pg_cron with schema pg_catalog;

-- Re-running this migration must not create a second job.
select cron.unschedule(jobid) from cron.job where jobname = 'expire-merch-holds';

select cron.schedule(
  'expire-merch-holds',
  '* * * * *',
  $$select public.expire_stale_merch_orders()$$
);
