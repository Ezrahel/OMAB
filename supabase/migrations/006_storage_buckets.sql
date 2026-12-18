-- SQL for Pharmacy Documents Storage
insert into storage.buckets (id, name, public) 
values ('pharmacy-docs', 'pharmacy-docs', true)
on conflict (id) do nothing;

-- Ensure policies are created cleanly
drop policy if exists "Pharmacy docs are publicly viewable" on storage.objects;
create policy "Pharmacy docs are publicly viewable" on storage.objects for select using (bucket_id = 'pharmacy-docs');

drop policy if exists "Anyone can upload pharmacy docs" on storage.objects;
create policy "Anyone can upload pharmacy docs" on storage.objects for insert with check (bucket_id = 'pharmacy-docs');

drop policy if exists "Users can update own pharmacy docs" on storage.objects;
create policy "Users can update own pharmacy docs" on storage.objects for update using (bucket_id = 'pharmacy-docs');
