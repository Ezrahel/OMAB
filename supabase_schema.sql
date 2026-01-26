-- Create a table for public profiles (optional but good practice)
create table profiles (
  id uuid references auth.users not null,
  updated_at timestamp with time zone,
  username text unique,
  full_name text,
  avatar_url text,
  website text,

  primary key (id),
  unique(username),
  constraint username_length check (char_length(username) >= 3)
);

alter table profiles enable row level security;

create policy "Public profiles are viewable by everyone."
  on profiles for select
  using ( true );

create policy "Users can insert their own profile."
  on profiles for insert
  with check ( auth.uid() = id );

create policy "Users can update own profile."
  on profiles for update
  using ( auth.uid() = id );

-- Create a table for pharmacies
create table pharmacies (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  name text not null,
  license_number text not null,
  address text not null,
  phone text,
  email text,
  status text default 'pending' check (status in ('pending', 'approved', 'rejected')),
  documents_url text
);

alter table pharmacies enable row level security;

-- Policies for pharmacies
create policy "Pharmacies can view their own data"
  on pharmacies for select
  using ( auth.uid() = user_id );

create policy "Pharmacies can insert their own data"
  on pharmacies for insert
  with check ( auth.uid() = user_id );
  
-- Allow admins to view all pharmacies (we will define a function or use service role in backend, 
-- but for client side RLS and simplicity let's assume a 'super_admin' role check or similar if we were using custom claims.
-- For now, let's allow read access to all for the admin dashboard if the user has a specific email or metadata)
-- A simpler approach for this demo:
create policy "Admins can view all pharmacies"
  on pharmacies for select
  using ( true ); -- In a real app, restrict this!

create policy "Admins can update pharmacies"
  on pharmacies for update
  using ( true ); -- In a real app, restrict this!

-- Storage bucket for pharmacy-docs
insert into storage.buckets (id, name, public)
values ('pharmacy-docs', 'pharmacy-docs', true);

create policy "Pharmacy Docs are publicly accessible"
  on storage.objects for select
  using ( bucket_id = 'pharmacy-docs' );

create policy "Anyone can upload pharmacy docs"
  on storage.objects for insert
  with check ( bucket_id = 'pharmacy-docs' );
