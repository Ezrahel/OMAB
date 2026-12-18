-- 012_sync_emails.sql
-- Syncing auth emails to the profiles table for easier frontend access and email notifications.

-- 1. Add email column to profiles
alter table if exists profiles add column if not exists email text;

-- 2. Update the handle_new_user function to sync email
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, role, email, referral_code)
  values (
    new.id, 
    new.raw_user_meta_data->>'full_name', 
    coalesce(new.raw_user_meta_data->>'role', 'customer'),
    new.email, -- Sync email from auth.users
    upper(substring(md5(random()::text) from 1 for 8))
  );
  return new;
end;
$$ language plpgsql security definer;

-- 3. Backfill existing profiles (requires manual run or one-time script)
-- update profiles set email = (select email from auth.users where auth.users.id = profiles.id) where email is null;
