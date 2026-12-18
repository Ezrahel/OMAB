-- 1. Correct Prescriptions Table to support multiple images
-- Only when the old column is still there, so this file can be re-run safely.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'prescriptions' and column_name = 'image_url'
  ) then
    alter table public.prescriptions rename column image_url to image_urls;
  end if;
end $$;
-- Change type to text to store comma-separated URLs or JSONB if preferred, 
-- but we'll stick to comma-separated text for consistency with pharmacies.
alter table if exists prescriptions alter column image_urls drop not null;

-- 2. Ensure Storage Buckets exist
insert into storage.buckets (id, name, public) 
values ('prescriptions', 'prescriptions', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public) 
values ('profiles', 'profiles', true)
on conflict (id) do nothing;

-- 3. Storage Policies for Prescriptions
-- Delete existing to avoid error 42710
drop policy if exists "Users can upload their own prescriptions" on storage.objects;
create policy "Users can upload their own prescriptions" on storage.objects for insert with check (
  bucket_id = 'prescriptions' AND (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Users can view their own prescriptions" on storage.objects;
create policy "Users can view their own prescriptions" on storage.objects for select using (
  bucket_id = 'prescriptions' AND (storage.foldername(name))[1] = auth.uid()::text
);

-- 4. Storage Policies for Profiles (Avatars) - Robustness Fix
drop policy if exists "Avatar images are publicly viewable" on storage.objects;
create policy "Avatar images are publicly viewable" on storage.objects for select using (bucket_id = 'profiles');

drop policy if exists "Users can upload their own avatar" on storage.objects;
create policy "Users can upload their own avatar" on storage.objects for insert with check (
  bucket_id = 'profiles' AND (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Users can update their own avatar" on storage.objects;
create policy "Users can update their own avatar" on storage.objects for update using (
  bucket_id = 'profiles' AND (storage.foldername(name))[1] = auth.uid()::text
);
