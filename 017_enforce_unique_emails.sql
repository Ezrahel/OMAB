-- 017_enforce_unique_emails.sql
-- Normalizes and enforces case-insensitive unique emails across public identity tables.

update profiles
set email = lower(trim(email))
where email is not null
  and email <> lower(trim(email));

update pharmacies
set email = lower(trim(email))
where email is not null
  and email <> lower(trim(email));

do $$
begin
  if exists (
    select lower(trim(email))
    from profiles
    where email is not null
    group by lower(trim(email))
    having count(*) > 1
  ) then
    raise exception 'Duplicate emails already exist in profiles. Resolve them before applying 017_enforce_unique_emails.sql';
  end if;

  if exists (
    select lower(trim(email))
    from pharmacies
    where email is not null
    group by lower(trim(email))
    having count(*) > 1
  ) then
    raise exception 'Duplicate emails already exist in pharmacies. Resolve them before applying 017_enforce_unique_emails.sql';
  end if;
end $$;

create unique index if not exists profiles_email_lower_unique_idx
  on profiles (lower(email))
  where email is not null;

create unique index if not exists pharmacies_email_lower_unique_idx
  on pharmacies (lower(email))
  where email is not null;

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, role, email, referral_code)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    coalesce(new.raw_user_meta_data->>'role', 'customer'),
    lower(trim(new.email)),
    upper(substring(md5(random()::text) from 1 for 8))
  );
  return new;
end;
$$ language plpgsql security definer;
