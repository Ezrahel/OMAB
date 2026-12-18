-- 018_security_hardening.sql
--
-- Replaces the accumulated, overlapping RLS policies with one deliberate access model and
-- closes the privilege-escalation and payment-integrity holes found in the April 2026 audit:
--
--   * users could set their own profiles.role / is_superadmin
--   * sign-up metadata could request role = 'admin'
--   * pharmacy owners could approve themselves
--   * customers could mark their own prescriptions verified
--   * customers could edit payment_transactions (amount + line prices) before finalising
--   * customers could insert orders marked as paid
--   * finalize_paid_order could be called directly, creating paid orders without payment
--   * confirm_user_email let any user confirm any address
--   * every profile (including email) was readable anonymously
--
-- Access model
--   customer  : own profile, own prescriptions (create/delete while pending), own orders (read)
--   pharmacy  : once APPROVED — own inventory, orders placed with it, prescription review
--   admin     : read everything, catalog management, pharmacy approval (via RPC)
--   server    : service_role — checkout bookkeeping, order finalisation, registration, role changes
--
-- The migration is idempotent and safe to re-run.

begin;

-- ---------------------------------------------------------------------------
-- 1. Authorisation helpers
--    SECURITY DEFINER so they can be used inside RLS policies on the same tables
--    without recursive policy evaluation.
-- ---------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and (role = 'admin' or is_superadmin)
  );
$$;

create or replace function public.is_approved_pharmacy()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.pharmacies
    where user_id = auth.uid() and status = 'approved'
  );
$$;

create or replace function public.owns_pharmacy(p_pharmacy_id uuid, p_require_approved boolean default false)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.pharmacies
    where id = p_pharmacy_id
      and user_id = auth.uid()
      and (not p_require_approved or status = 'approved')
  );
$$;

-- A pharmacy may see a customer's profile only when it has a reason to:
-- the customer ordered from it, or (as an approved pharmacy) it reviews their prescriptions.
create or replace function public.pharmacy_can_view_customer(p_customer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
      select 1
      from public.orders o
      join public.pharmacies p on p.id = o.pharmacy_id
      where o.customer_id = p_customer_id and p.user_id = auth.uid()
    )
    or (
      public.is_approved_pharmacy()
      and exists (select 1 from public.prescriptions where customer_id = p_customer_id)
    );
$$;

-- True for the server (service_role JWT) and for direct database sessions
-- (SQL editor, migrations), which carry no request JWT at all.
create or replace function public.is_trusted_caller()
returns boolean
language sql
stable
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', 'service_role')
         = 'service_role';
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.is_approved_pharmacy() from public;
revoke all on function public.owns_pharmacy(uuid, boolean) from public;
revoke all on function public.pharmacy_can_view_customer(uuid) from public;
revoke all on function public.is_trusted_caller() from public;
grant execute on function public.is_admin() to authenticated, service_role;
grant execute on function public.is_approved_pharmacy() to authenticated, service_role;
grant execute on function public.owns_pharmacy(uuid, boolean) to authenticated, service_role;
grant execute on function public.pharmacy_can_view_customer(uuid) to authenticated, service_role;
grant execute on function public.is_trusted_caller() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Schema adjustments
-- ---------------------------------------------------------------------------

-- profiles.created_at powers signup analytics.
alter table public.profiles add column if not exists created_at timestamptz;
update public.profiles p
set created_at = coalesce(u.created_at, p.updated_at, now())
from auth.users u
where u.id = p.id and p.created_at is null;
update public.profiles set created_at = coalesce(updated_at, now()) where created_at is null;
alter table public.profiles alter column created_at set default now();
alter table public.profiles alter column created_at set not null;

-- Wholesale pricing belongs to each pharmacy's offer, not to the global catalog entry.
alter table public.pharmacy_inventory add column if not exists bulk_price numeric(12, 2);
alter table public.pharmacy_inventory add column if not exists bulk_min_quantity integer;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'pharmacy_inventory_bulk_tier_check') then
    alter table public.pharmacy_inventory add constraint pharmacy_inventory_bulk_tier_check check (
      (bulk_price is null and bulk_min_quantity is null)
      or (bulk_price > 0 and bulk_min_quantity >= 2)
    );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pharmacy_inventory_price_check') then
    alter table public.pharmacy_inventory add constraint pharmacy_inventory_price_check
      check (price >= 0 and stock_level >= 0) not valid;
  end if;
end $$;

-- Carry existing catalog-level bulk prices onto the inventory rows that stock them.
update public.pharmacy_inventory pi
set bulk_price = p.bulk_price,
    bulk_min_quantity = greatest(coalesce(p.bulk_min_quantity, 10), 2)
from public.products p
where pi.product_id = p.id
  and pi.bulk_price is null
  and p.is_bulk_available
  and p.bulk_price > 0;

comment on column public.products.is_bulk_available is 'DEPRECATED (018): wholesale tiers live on pharmacy_inventory.';
comment on column public.products.bulk_price is 'DEPRECATED (018): use pharmacy_inventory.bulk_price.';
comment on column public.products.bulk_min_quantity is 'DEPRECATED (018): use pharmacy_inventory.bulk_min_quantity.';

-- products.type is the single source of truth for prescription-only status.
update public.products set type = 'pom' where requires_prescription and coalesce(type, 'otc') <> 'pom';
update public.products set requires_prescription = (type = 'pom');

create or replace function public.sync_product_prescription_flag()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.type := coalesce(new.type, 'otc');
  new.requires_prescription := (new.type = 'pom');
  return new;
end;
$$;

drop trigger if exists products_sync_prescription_flag on public.products;
create trigger products_sync_prescription_flag
  before insert or update on public.products
  for each row execute function public.sync_product_prescription_flag();

-- notifications: 001 created `is_read`, 009 (and all application code) expects `read` + `link`.
-- Depending on which ran first a database has one or the other; converge on `read`.
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'notifications' and column_name = 'is_read')
     and not exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'notifications' and column_name = 'read') then
    alter table public.notifications rename column is_read to read;
  end if;
end $$;
alter table public.notifications add column if not exists read boolean not null default false;
alter table public.notifications add column if not exists link text;
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- Payment bookkeeping.
alter table public.payment_transactions add column if not exists failure_reason text;
alter table public.payment_transactions add column if not exists updated_at timestamptz not null default now();
update public.payment_transactions
set status = 'failed'
where status not in ('initiated', 'success', 'failed', 'abandoned', 'requires_attention');

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'payment_transactions_status_check') then
    alter table public.payment_transactions add constraint payment_transactions_status_check
      check (status in ('initiated', 'success', 'failed', 'abandoned', 'requires_attention'));
  end if;
end $$;

create index if not exists payment_transactions_user_idx on public.payment_transactions (user_id, created_at desc);
create index if not exists orders_customer_idx on public.orders (customer_id, created_at desc);
create index if not exists orders_pharmacy_idx on public.orders (pharmacy_id, created_at desc);
create index if not exists prescriptions_customer_idx on public.prescriptions (customer_id, status);
create index if not exists pharmacy_inventory_pharmacy_idx on public.pharmacy_inventory (pharmacy_id);
create index if not exists pharmacies_user_idx on public.pharmacies (user_id);

-- ---------------------------------------------------------------------------
-- 3. Sign-up trigger: never trust user-supplied role metadata with 'admin'.
--    Admin accounts are created by the server with app_metadata.role = 'admin'
--    (app_metadata is not writable by end users).
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  v_role := case
    when new.raw_app_meta_data ->> 'role' = 'admin' then 'admin'
    when new.raw_user_meta_data ->> 'role' = 'pharmacy' then 'pharmacy'
    else 'customer'
  end;

  insert into public.profiles (id, full_name, role, email, referral_code, created_at)
  values (
    new.id,
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    v_role,
    lower(trim(new.email)),
    upper(substring(md5(gen_random_uuid()::text) from 1 for 8)),
    coalesce(new.created_at, now())
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Column guards (defence in depth on top of RLS + column grants)
-- ---------------------------------------------------------------------------

create or replace function public.guard_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if public.is_trusted_caller() then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.role is distinct from old.role
     or new.is_superadmin is distinct from old.is_superadmin
     or new.email is distinct from old.email
     or new.referral_code is distinct from old.referral_code
     or new.referred_by is distinct from old.referred_by
     or new.created_at is distinct from old.created_at then
    raise exception using errcode = '42501', message = 'You cannot change these profile fields.';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard_privileged_columns on public.profiles;
create trigger profiles_guard_privileged_columns
  before update on public.profiles
  for each row execute function public.guard_profile_privileged_columns();

create or replace function public.guard_pharmacy_privileged_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if public.is_trusted_caller() or public.is_admin() then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.status is distinct from old.status
     or new.email is distinct from old.email
     or new.license_number is distinct from old.license_number
     or new.documents_url is distinct from old.documents_url then
    raise exception using errcode = '42501', message = 'Only an administrator can change these pharmacy fields.';
  end if;

  return new;
end;
$$;

drop trigger if exists pharmacies_guard_privileged_columns on public.pharmacies;
create trigger pharmacies_guard_privileged_columns
  before update on public.pharmacies
  for each row execute function public.guard_pharmacy_privileged_columns();

-- ---------------------------------------------------------------------------
-- 5. Row Level Security — drop every existing policy, then define the model once.
-- ---------------------------------------------------------------------------

do $$
declare
  r record;
begin
  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('profiles', 'pharmacies', 'products', 'pharmacy_inventory', 'orders',
                        'order_items', 'prescriptions', 'notifications', 'payment_transactions')
  loop
    execute format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

alter table public.profiles enable row level security;
alter table public.pharmacies enable row level security;
alter table public.products enable row level security;
alter table public.pharmacy_inventory enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.prescriptions enable row level security;
alter table public.notifications enable row level security;
alter table public.payment_transactions enable row level security;

-- profiles ------------------------------------------------------------------
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin() or public.pharmacy_can_view_customer(id));

create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name, username, avatar_url, updated_at) on public.profiles to authenticated;

-- pharmacies ----------------------------------------------------------------
create policy pharmacies_select on public.pharmacies for select to anon, authenticated
  using (status = 'approved' or user_id = auth.uid() or public.is_admin());

create policy pharmacies_update on public.pharmacies for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

create policy pharmacies_delete_admin on public.pharmacies for delete to authenticated
  using (public.is_admin());

revoke insert on public.pharmacies from anon, authenticated;

-- products (global catalog) -------------------------------------------------
create policy products_select on public.products for select to anon, authenticated
  using (true);

create policy products_insert on public.products for insert to authenticated
  with check (public.is_admin() or public.is_approved_pharmacy());

create policy products_update_admin on public.products for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy products_delete_admin on public.products for delete to authenticated
  using (public.is_admin());

-- pharmacy_inventory --------------------------------------------------------
create policy inventory_select on public.pharmacy_inventory for select to anon, authenticated
  using (
    exists (select 1 from public.pharmacies p where p.id = pharmacy_id and p.status = 'approved')
    or public.owns_pharmacy(pharmacy_id)
    or public.is_admin()
  );

create policy inventory_insert_owner on public.pharmacy_inventory for insert to authenticated
  with check (public.owns_pharmacy(pharmacy_id, true));

create policy inventory_update_owner on public.pharmacy_inventory for update to authenticated
  using (public.owns_pharmacy(pharmacy_id, true))
  with check (public.owns_pharmacy(pharmacy_id, true));

create policy inventory_delete_owner on public.pharmacy_inventory for delete to authenticated
  using (public.owns_pharmacy(pharmacy_id, true));

-- orders / order_items: read-only to clients; written only by finalize_paid_order -----
create policy orders_select on public.orders for select to authenticated
  using (customer_id = auth.uid() or public.owns_pharmacy(pharmacy_id) or public.is_admin());

revoke insert, update, delete on public.orders from anon, authenticated;

create policy order_items_select on public.order_items for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (o.customer_id = auth.uid() or public.owns_pharmacy(o.pharmacy_id) or public.is_admin())
    )
  );

revoke insert, update, delete on public.order_items from anon, authenticated;

-- prescriptions: customers submit; review happens only via review_prescription_and_notify ----
create policy prescriptions_select on public.prescriptions for select to authenticated
  using (customer_id = auth.uid() or public.is_approved_pharmacy() or public.is_admin());

create policy prescriptions_insert_own on public.prescriptions for insert to authenticated
  with check (
    customer_id = auth.uid()
    and status = 'pending'
    and verified_by is null
    and pharmacist_notes is null
  );

create policy prescriptions_delete_own_pending on public.prescriptions for delete to authenticated
  using (customer_id = auth.uid() and status = 'pending');

revoke update on public.prescriptions from anon, authenticated;

-- notifications -------------------------------------------------------------
create policy notifications_select_own on public.notifications for select to authenticated
  using (user_id = auth.uid());

create policy notifications_update_own on public.notifications for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy notifications_delete_own on public.notifications for delete to authenticated
  using (user_id = auth.uid());

revoke insert, update on public.notifications from anon, authenticated;
grant update (read) on public.notifications to authenticated;

-- payment_transactions: written only by the server ---------------------------
create policy payment_transactions_select on public.payment_transactions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

revoke insert, update, delete on public.payment_transactions from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Storage
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('pharmacy-docs', 'pharmacy-docs', false, 10485760, array[
     'application/pdf', 'application/msword',
     'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
     'image/jpeg', 'image/png']),
  ('prescriptions', 'prescriptions', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']),
  ('profiles', 'profiles', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

do $$
declare
  r record;
begin
  for r in
    select policyname from pg_policies where schemaname = 'storage' and tablename = 'objects'
  loop
    execute format('drop policy if exists %I on storage.objects', r.policyname);
  end loop;
end $$;

-- Avatars: public read, owner writes into <uid>/...
create policy avatars_read on storage.objects for select
  using (bucket_id = 'profiles');
create policy avatars_write_own on storage.objects for insert to authenticated
  with check (bucket_id = 'profiles' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_update_own on storage.objects for update to authenticated
  using (bucket_id = 'profiles' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'profiles' and (storage.foldername(name))[1] = auth.uid()::text);

-- Prescriptions: owner uploads; owner, approved pharmacies and admins read.
create policy prescription_files_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'prescriptions' and (storage.foldername(name))[1] = auth.uid()::text);
create policy prescription_files_read on storage.objects for select to authenticated
  using (
    bucket_id = 'prescriptions'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_approved_pharmacy() or public.is_admin())
  );
create policy prescription_files_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'prescriptions' and (storage.foldername(name))[1] = auth.uid()::text);

-- Pharmacy compliance documents: uploaded through server-issued signed URLs;
-- readable by the owner and admins only.
create policy pharmacy_docs_read on storage.objects for select to authenticated
  using (
    bucket_id = 'pharmacy-docs'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );
create policy pharmacy_docs_write_own on storage.objects for insert to authenticated
  with check (bucket_id = 'pharmacy-docs' and (storage.foldername(name))[1] = auth.uid()::text);

-- Product images: public read, admin writes.
create policy product_images_read on storage.objects for select
  using (bucket_id = 'product-images');
create policy product_images_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());
create policy product_images_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
create policy product_images_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

-- ---------------------------------------------------------------------------
-- 7. Business functions
-- ---------------------------------------------------------------------------

-- Any authenticated user could confirm any email address with this. Remove it.
drop function if exists public.confirm_user_email(text);

-- Folded into finalize_paid_order.
drop function if exists public.notify_new_order(uuid);

-- The old signature trusted auth.uid() and never saw the payment. Replace it.
drop function if exists public.finalize_paid_order(text, text);

-- Creates the order for a checkout whose payment the SERVER has already verified with Paystack.
-- Executable by service_role only. Idempotent per reference.
create or replace function public.finalize_paid_order(p_reference text, p_payment jsonb)
returns table (order_id uuid, created boolean)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_tx public.payment_transactions%rowtype;
  v_order_id uuid;
  v_item jsonb;
  v_inventory public.pharmacy_inventory%rowtype;
  v_pharmacy_id uuid;
  v_pharmacy_owner uuid;
  v_quantity integer;
  v_subtotal numeric(12, 2) := 0;
  v_total numeric(12, 2);
  v_requires_prescription boolean := false;
  v_address text;
begin
  select * into v_tx
  from public.payment_transactions
  where reference = p_reference
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Payment transaction not found.';
  end if;

  select o.id into v_order_id from public.orders o where o.payment_ref = p_reference;
  if v_order_id is not null then
    return query select v_order_id, false;
    return;
  end if;

  v_address := nullif(trim(v_tx.metadata ->> 'shipping_address'), '');
  if v_address is null then
    raise exception 'Shipping address is missing from this checkout.';
  end if;

  if jsonb_typeof(v_tx.metadata -> 'items') is distinct from 'array'
     or jsonb_array_length(v_tx.metadata -> 'items') = 0 then
    raise exception 'Checkout snapshot is missing.';
  end if;

  for v_item in select value from jsonb_array_elements(v_tx.metadata -> 'items')
  loop
    v_quantity := (v_item ->> 'quantity')::integer;
    if v_quantity is null or v_quantity <= 0 then
      raise exception 'Checkout contains an invalid quantity.';
    end if;

    if v_pharmacy_id is null then
      v_pharmacy_id := (v_item ->> 'pharmacy_id')::uuid;
    elsif v_pharmacy_id <> (v_item ->> 'pharmacy_id')::uuid then
      raise exception 'An order can only contain items from one pharmacy.';
    end if;

    select * into v_inventory
    from public.pharmacy_inventory
    where id = (v_item ->> 'inventory_id')::uuid
      and pharmacy_id = v_pharmacy_id
      and product_id = (v_item ->> 'product_id')::uuid
    for update;

    if not found then
      raise exception '% is no longer stocked by this pharmacy.', coalesce(v_item ->> 'product_name', 'An item');
    end if;

    if not coalesce(v_inventory.is_available, true) or coalesce(v_inventory.stock_level, 0) < v_quantity then
      raise exception 'Insufficient stock for %.', coalesce(v_item ->> 'product_name', 'an item');
    end if;

    if exists (select 1 from public.products where id = v_inventory.product_id and type = 'pom') then
      v_requires_prescription := true;
    end if;

    v_subtotal := v_subtotal + (v_item ->> 'unit_price')::numeric * v_quantity;
  end loop;

  select user_id into v_pharmacy_owner
  from public.pharmacies
  where id = v_pharmacy_id and status = 'approved';

  if v_pharmacy_owner is null then
    raise exception 'This pharmacy is not currently accepting orders.';
  end if;

  if v_requires_prescription and not exists (
    select 1 from public.prescriptions where customer_id = v_tx.user_id and status = 'verified'
  ) then
    raise exception 'A verified prescription is required for this order.';
  end if;

  v_total := v_subtotal + coalesce((v_tx.metadata ->> 'delivery_fee')::numeric, 0);
  if round(v_total, 2) <> round(v_tx.amount, 2) then
    raise exception 'Checkout total does not match the payment record.';
  end if;

  insert into public.orders (customer_id, pharmacy_id, total_amount, shipping_address, status, payment_status, payment_ref)
  values (v_tx.user_id, v_pharmacy_id, v_total, v_address, 'pending', 'paid', p_reference)
  returning id into v_order_id;

  insert into public.order_items (order_id, product_id, quantity, unit_price)
  select v_order_id, (e.item ->> 'product_id')::uuid, (e.item ->> 'quantity')::integer, (e.item ->> 'unit_price')::numeric
  from jsonb_array_elements(v_tx.metadata -> 'items') as e(item);

  update public.pharmacy_inventory pi
  set stock_level = pi.stock_level - (e.item ->> 'quantity')::integer,
      updated_at = now()
  from jsonb_array_elements(v_tx.metadata -> 'items') as e(item)
  where pi.id = (e.item ->> 'inventory_id')::uuid;

  update public.payment_transactions
  set status = 'success',
      order_id = v_order_id,
      gateway_response = p_payment,
      failure_reason = null,
      updated_at = now()
  where id = v_tx.id;

  insert into public.notifications (user_id, title, message, type, link, read)
  values
    (v_pharmacy_owner, 'New order received',
     format('Order #%s has been placed and paid for.', upper(left(v_order_id::text, 8))),
     'order', '/pharmacy/orders', false),
    (v_tx.user_id, 'Order confirmed',
     format('Your order #%s has been received.', upper(left(v_order_id::text, 8))),
     'order', '/customer/orders', false);

  return query select v_order_id, true;
end;
$$;

revoke all on function public.finalize_paid_order(text, jsonb) from public, anon, authenticated;
grant execute on function public.finalize_paid_order(text, jsonb) to service_role;

-- Order status changes: enforce the lifecycle and return stock on cancellation.
create or replace function public.update_order_status_and_notify(p_order_id uuid, p_new_status text)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_allowed text[];
begin
  if p_new_status not in ('pending', 'processing', 'dispatched', 'delivered', 'cancelled') then
    raise exception using errcode = '22023', message = 'Invalid order status.';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Order not found.';
  end if;

  if not (public.owns_pharmacy(v_order.pharmacy_id) or public.is_admin()) then
    raise exception using errcode = '42501', message = 'You are not allowed to update this order.';
  end if;

  if v_order.status = p_new_status then
    return v_order;
  end if;

  v_allowed := case v_order.status
    when 'pending' then array['processing', 'cancelled']
    when 'processing' then array['dispatched', 'cancelled']
    when 'dispatched' then array['delivered']
    else array[]::text[]
  end;

  if not (p_new_status = any (v_allowed)) then
    raise exception 'An order cannot move from % to %.', v_order.status, p_new_status;
  end if;

  update public.orders set status = p_new_status where id = p_order_id returning * into v_order;

  if p_new_status = 'cancelled' then
    update public.pharmacy_inventory pi
    set stock_level = pi.stock_level + oi.quantity,
        updated_at = now()
    from public.order_items oi
    where oi.order_id = p_order_id
      and pi.pharmacy_id = v_order.pharmacy_id
      and pi.product_id = oi.product_id;
  end if;

  insert into public.notifications (user_id, title, message, type, link, read)
  values (
    v_order.customer_id,
    'Order status updated',
    case when p_new_status = 'cancelled'
      then format('Your order #%s was cancelled. If you were charged, a refund will be arranged.', upper(left(v_order.id::text, 8)))
      else format('Your order #%s is now %s.', upper(left(v_order.id::text, 8)), p_new_status)
    end,
    'order', '/customer/orders', false
  );

  return v_order;
end;
$$;

revoke all on function public.update_order_status_and_notify(uuid, text) from public, anon;
grant execute on function public.update_order_status_and_notify(uuid, text) to authenticated, service_role;

create or replace function public.review_prescription_and_notify(
  p_prescription_id uuid,
  p_status text,
  p_pharmacist_notes text default ''
)
returns table (
  id uuid,
  customer_id uuid,
  customer_email text,
  customer_full_name text,
  status text,
  pharmacist_notes text
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_prescription public.prescriptions%rowtype;
  v_notes text := nullif(trim(coalesce(p_pharmacist_notes, '')), '');
begin
  if p_status not in ('verified', 'rejected') then
    raise exception using errcode = '22023', message = 'Invalid prescription status.';
  end if;

  if not (public.is_approved_pharmacy() or public.is_admin()) then
    raise exception using errcode = '42501', message = 'You are not allowed to review prescriptions.';
  end if;

  if p_status = 'rejected' and v_notes is null then
    raise exception 'Please explain why the prescription is rejected.';
  end if;

  if length(coalesce(v_notes, '')) > 2000 then
    raise exception 'Notes must be 2000 characters or fewer.';
  end if;

  update public.prescriptions
  set status = p_status,
      pharmacist_notes = v_notes,
      verified_by = auth.uid()
  where prescriptions.id = p_prescription_id
  returning * into v_prescription;

  if not found then
    raise exception using errcode = 'P0002', message = 'Prescription not found.';
  end if;

  insert into public.notifications (user_id, title, message, type, link, read)
  values (
    v_prescription.customer_id,
    case when p_status = 'verified' then 'Prescription verified' else 'Prescription rejected' end,
    case when p_status = 'verified'
      then 'Your prescription has been approved by a pharmacist.'
      else format('Your prescription was rejected. Note: %s', v_notes)
    end,
    'prescription', '/customer/prescriptions', false
  );

  return query
  select v_prescription.id, v_prescription.customer_id, pr.email, pr.full_name,
         v_prescription.status, coalesce(v_prescription.pharmacist_notes, '')
  from public.profiles pr
  where pr.id = v_prescription.customer_id;
end;
$$;

revoke all on function public.review_prescription_and_notify(uuid, text, text) from public, anon;
grant execute on function public.review_prescription_and_notify(uuid, text, text) to authenticated, service_role;

-- Pharmacy approval with owner notification.
create or replace function public.set_pharmacy_status(p_pharmacy_id uuid, p_status text)
returns public.pharmacies
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pharmacy public.pharmacies%rowtype;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Only administrators can change pharmacy status.';
  end if;

  if p_status not in ('pending', 'approved', 'rejected') then
    raise exception using errcode = '22023', message = 'Invalid pharmacy status.';
  end if;

  update public.pharmacies set status = p_status where id = p_pharmacy_id returning * into v_pharmacy;
  if not found then
    raise exception using errcode = 'P0002', message = 'Pharmacy not found.';
  end if;

  insert into public.notifications (user_id, title, message, type, link, read)
  values (
    v_pharmacy.user_id,
    case p_status when 'approved' then 'Pharmacy approved' when 'rejected' then 'Application not approved' else 'Application under review' end,
    case p_status
      when 'approved' then 'Your pharmacy has been approved. You can now list inventory and receive orders.'
      when 'rejected' then 'Your pharmacy application was not approved. Please contact support for details.'
      else 'Your pharmacy application is being reviewed again.'
    end,
    'system', '/pharmacy', false
  );

  return v_pharmacy;
end;
$$;

revoke all on function public.set_pharmacy_status(uuid, text) from public, anon;
grant execute on function public.set_pharmacy_status(uuid, text) to authenticated;

-- Aggregated metrics for the admin dashboard (keeps raw rows off the wire).
create or replace function public.admin_dashboard_metrics(p_days integer default 14)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 14), 1), 90);
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrators only.';
  end if;

  select jsonb_build_object(
    'totals', jsonb_build_object(
      'revenue', coalesce((select sum(total_amount) from public.orders where payment_status = 'paid' and status <> 'cancelled'), 0),
      'orders', (select count(*) from public.orders),
      'customers', (select count(*) from public.profiles where role = 'customer'),
      'admins', (select count(*) from public.profiles where role = 'admin'),
      'superadmins', (select count(*) from public.profiles where is_superadmin),
      'pharmacy_accounts', (select count(*) from public.profiles where role = 'pharmacy'),
      'approved_pharmacies', (select count(*) from public.pharmacies where status = 'approved'),
      'pending_pharmacies', (select count(*) from public.pharmacies where status = 'pending'),
      'pending_prescriptions', (select count(*) from public.prescriptions where status = 'pending'),
      'payments_requiring_attention', (select count(*) from public.payment_transactions where status = 'requires_attention')
    ),
    'revenue_by_month', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'month', to_char(m.month, 'YYYY-MM'),
               'revenue', coalesce(r.revenue, 0),
               'orders', coalesce(r.orders, 0)) order by m.month), '[]'::jsonb)
      from generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), interval '1 month') as m(month)
      left join (
        select date_trunc('month', created_at) as month,
               sum(total_amount) filter (where payment_status = 'paid' and status <> 'cancelled') as revenue,
               count(*) as orders
        from public.orders
        where created_at >= date_trunc('month', now()) - interval '11 months'
        group by 1
      ) r on r.month = m.month
    ),
    'signups_by_day', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'day', to_char(d.day, 'YYYY-MM-DD'),
               'customers', coalesce(c.n, 0),
               'pharmacies', coalesce(ph.n, 0)) order by d.day), '[]'::jsonb)
      from generate_series(date_trunc('day', now()) - make_interval(days => v_days - 1), date_trunc('day', now()), interval '1 day') as d(day)
      left join (
        select date_trunc('day', created_at) as day, count(*) as n
        from public.profiles where role = 'customer' group by 1
      ) c on c.day = d.day
      left join (
        select date_trunc('day', created_at) as day, count(*) as n
        from public.pharmacies group by 1
      ) ph on ph.day = d.day
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.admin_dashboard_metrics(integer) from public, anon;
grant execute on function public.admin_dashboard_metrics(integer) to authenticated;

commit;
