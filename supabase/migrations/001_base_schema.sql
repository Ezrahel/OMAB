-- Enable Row Level Security
alter table if exists profiles enable row level security;
alter table if exists pharmacies enable row level security;
alter table if exists products enable row level security;
alter table if exists pharmacy_inventory enable row level security;
alter table if exists orders enable row level security;
alter table if exists order_items enable row level security;
alter table if exists prescriptions enable row level security;
alter table if exists notifications enable row level security;

-- 1. Profiles Table
create table if not exists profiles (
  id uuid references auth.users not null primary key,
  updated_at timestamp with time zone default timezone('utc'::text, now()),
  username text unique,
  full_name text,
  avatar_url text,
  role text default 'customer' check (role in ('customer', 'pharmacy', 'admin')),
  referral_code text unique,
  referred_by uuid references profiles(id),
  constraint username_length check (char_length(username) >= 3)
);

drop policy if exists "Public profiles are viewable by everyone" on profiles;
create policy "Public profiles are viewable by everyone" on profiles for select using (true);
drop policy if exists "Users can update own profile" on profiles;
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);

-- 2. Pharmacies Table
create table if not exists pharmacies (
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

drop policy if exists "Pharmacies viewable by everyone" on pharmacies;
create policy "Pharmacies viewable by everyone" on pharmacies for select using (true);
drop policy if exists "Users can manage their own pharmacy profile" on pharmacies;
create policy "Users can manage their own pharmacy profile" on pharmacies for all using (auth.uid() = user_id);

-- 3. Products Table (Global Catalog)
create table if not exists products (
  id uuid default uuid_generate_v4() primary key,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  name text not null,
  generic_name text,
  brand_name text,
  category text,
  description text,
  image_url text,
  dosage_form text,
  strength text,
  requires_prescription boolean default false,
  type text default 'otc' check (type in ('otc', 'pom')),
  is_bulk_available boolean default false,
  bulk_price decimal(12,2),
  bulk_min_quantity int default 10,
  unique(name)
);

drop policy if exists "Products are viewable by everyone" on products;
create policy "Products are viewable by everyone" on products for select using (true);

-- 4. Pharmacy Inventory
create table if not exists pharmacy_inventory (
  id uuid default uuid_generate_v4() primary key,
  pharmacy_id uuid references pharmacies(id) on delete cascade not null,
  product_id uuid references products(id) on delete cascade not null,
  stock_level int default 0,
  price decimal(12,2) not null,
  is_available boolean default true,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(pharmacy_id, product_id)
);

drop policy if exists "Inventory viewable by everyone" on pharmacy_inventory;
create policy "Inventory viewable by everyone" on pharmacy_inventory for select using (true);
drop policy if exists "Pharmacies manage own inventory" on pharmacy_inventory;
create policy "Pharmacies manage own inventory" on pharmacy_inventory for all 
  using (auth.uid() in (select user_id from pharmacies where id = pharmacy_id));

-- 5. Orders Table
create table if not exists orders (
  id uuid default uuid_generate_v4() primary key,
  customer_id uuid references profiles(id) not null,
  pharmacy_id uuid references pharmacies(id) not null,
  total_amount decimal(12,2) not null,
  status text default 'pending' check (status in ('pending', 'processing', 'dispatched', 'delivered', 'cancelled')),
  payment_status text default 'unpaid' check (payment_status in ('unpaid', 'paid', 'refunded')),
  shipping_address text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

drop policy if exists "Users view own orders" on orders;
create policy "Users view own orders" on orders for select 
  using (auth.uid() = customer_id OR auth.uid() in (select user_id from pharmacies where id = pharmacy_id));
drop policy if exists "Customers place orders" on orders;
create policy "Customers place orders" on orders for insert with check (auth.uid() = customer_id);

-- 6. Order Items
create table if not exists order_items (
  id uuid default uuid_generate_v4() primary key,
  order_id uuid references orders(id) on delete cascade not null,
  product_id uuid references products(id) not null,
  quantity int not null,
  unit_price decimal(12,2) not null
);

drop policy if exists "Order items viewable by participants" on order_items;
create policy "Order items viewable by participants" on order_items for select 
  using (exists (select 1 from orders where id = order_id AND (customer_id = auth.uid() OR pharmacy_id in (select id from pharmacies where user_id = auth.uid()))));

-- 7. Prescriptions
create table if not exists prescriptions (
  id uuid default uuid_generate_v4() primary key,
  customer_id uuid references profiles(id) not null,
  image_url text not null,
  status text default 'pending' check (status in ('pending', 'verified', 'rejected')),
  notes text,
  verified_by uuid references profiles(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

drop policy if exists "Users manage own prescriptions" on prescriptions;
create policy "Users manage own prescriptions" on prescriptions for all using (auth.uid() = customer_id);

-- 8. Notifications
create table if not exists notifications (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  title text not null,
  message text not null,
  type text,
  is_read boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

drop policy if exists "Users manage own notifications" on notifications;
create policy "Users manage own notifications" on notifications for all using (auth.uid() = user_id);

-- 9. Storage & Triggers
insert into storage.buckets (id, name, public) 
values ('prescriptions', 'prescriptions', false), ('product-images', 'product-images', true), ('profiles', 'profiles', true)
on conflict (id) do nothing;

-- Storage Policies for Profiles (Avatars)
drop policy if exists "Avatar images are publicly viewable" on storage.objects;
create policy "Avatar images are publicly viewable" on storage.objects for select using (bucket_id = 'profiles');
drop policy if exists "Users can upload their own avatar" on storage.objects;
create policy "Users can upload their own avatar" on storage.objects for insert with check (bucket_id = 'profiles' AND (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users can update their own avatar" on storage.objects;
create policy "Users can update their own avatar" on storage.objects for update using (bucket_id = 'profiles' AND (storage.foldername(name))[1] = auth.uid()::text);

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, role, referral_code)
  values (
    new.id, 
    new.raw_user_meta_data->>'full_name', 
    coalesce(new.raw_user_meta_data->>'role', 'customer'),
    upper(substring(md5(random()::text) from 1 for 8))
  );
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
