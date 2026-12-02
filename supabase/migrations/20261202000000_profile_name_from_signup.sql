-- Save the name a customer types when signing up.
--
-- With email confirmation on, the browser has no session right after sign-up, so it
-- cannot write the name to the profile itself. The sign-up form already sends the
-- name as user metadata (full_name); copy it into the profile when the account is
-- created. Staff sign-ups send no name and are unaffected.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 80), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
