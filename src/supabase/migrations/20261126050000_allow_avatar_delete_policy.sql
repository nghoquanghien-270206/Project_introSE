-- Allow authenticated users to delete only their own uploaded files in the 'avatars' bucket.
-- Aligns storage RLS with safe client-side cleanup of unreferenced avatar uploads after failed profile updates.
drop policy if exists "Authenticated users can delete avatars" on storage.objects;
create policy "Authenticated users can delete avatars"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'avatars'
  and name like (select auth.uid())::text || '/%'
);
