-- 1. Ensure role column exists in profiles table
do $$ 
begin 
  if not exists (select 1 from information_schema.columns where table_name='profiles' and column_name='role') then 
    alter table profiles add column role text default 'customer' check (role in ('customer', 'pharmacy', 'admin'));
  end if;
end $$;

-- 2. Fix RLS for pharmacies table to allow registration before email confirmation
drop policy if exists "Users can manage their own pharmacy profile" on pharmacies;
drop policy if exists "Public view for pharmacies" on pharmacies;
drop policy if exists "Allow pharmacy registration" on pharmacies;
drop policy if exists "Manage own pharmacy" on pharmacies;
drop policy if exists "Admin manage all" on pharmacies;

-- Create new robust policies
create policy "Public view for pharmacies" on pharmacies for select using (true);
create policy "Allow pharmacy registration" on pharmacies for insert with check (status = 'pending');
create policy "Manage own pharmacy" on pharmacies for update using (auth.uid() = user_id);
create policy "Admin manage all" on pharmacies for all to authenticated using (
  exists (select 1 from profiles where id = auth.uid() and role = 'admin')
);
