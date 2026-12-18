-- 016_superadmin_and_private_pharmacy_docs.sql
-- Makes super-admin support explicit and locks pharmacy compliance docs behind private access.

alter table if exists profiles
  add column if not exists is_superadmin boolean not null default false;

insert into storage.buckets (id, name, public)
values ('pharmacy-docs', 'pharmacy-docs', false)
on conflict (id) do update set public = excluded.public;

drop policy if exists "Pharmacy docs are publicly viewable" on storage.objects;
drop policy if exists "Anyone can upload pharmacy docs" on storage.objects;
drop policy if exists "Users can update own pharmacy docs" on storage.objects;
drop policy if exists "Pharmacy owners can upload own docs" on storage.objects;
drop policy if exists "Pharmacy owners can update own docs" on storage.objects;
drop policy if exists "Pharmacy owners can view own docs" on storage.objects;
drop policy if exists "Admins can view pharmacy docs" on storage.objects;

create policy "Pharmacy owners can upload own docs"
  on storage.objects for insert
  with check (
    bucket_id = 'pharmacy-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Pharmacy owners can update own docs"
  on storage.objects for update
  using (
    bucket_id = 'pharmacy-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Pharmacy owners can view own docs"
  on storage.objects for select
  using (
    bucket_id = 'pharmacy-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Admins can view pharmacy docs"
  on storage.objects for select
  using (
    bucket_id = 'pharmacy-docs'
    and exists (
      select 1
      from profiles
      where profiles.id = auth.uid()
        and profiles.role = 'admin'
    )
  );
