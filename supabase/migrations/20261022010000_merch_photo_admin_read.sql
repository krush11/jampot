-- Admins must be able to see merch photos through the storage API before
-- they can delete them: without a SELECT policy, `storage.remove()` matches
-- zero rows and silently leaves the files behind. Public image URLs are
-- unaffected (the bucket is public), so this does not widen anonymous access.

create policy merch_photos_admin_select
  on storage.objects for select to authenticated
  using (bucket_id = 'merch' and public.has_role(auth.uid(), 'admin'));
