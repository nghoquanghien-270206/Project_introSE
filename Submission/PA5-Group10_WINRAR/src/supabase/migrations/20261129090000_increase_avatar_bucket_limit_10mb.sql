-- Increase public 'avatars' bucket server-side file size limit from 2 MB to 10 MB
-- Aligns avatar upload ceiling with tutor-credentials and insurance-evidence buckets while
-- preserving strict image/png and image/jpeg MIME filtering.

update storage.buckets
set
  file_size_limit = 10485760,
  allowed_mime_types = array['image/png', 'image/jpeg']
where id = 'avatars';
