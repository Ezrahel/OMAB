-- 019_fulfilment_contact_crm_consent.sql
--
--   1. Pickup or delivery per order, optional recipient ("order for someone else"),
--      and a `ready_for_pickup` status with a method-aware lifecycle.
--   2. contact_requests: messages from the public Contact page, handled in an admin inbox.
--   3. pharmacy_customer_notes: a pharmacy's private notes on customers who ordered from it.
--   4. Terms/Privacy consent recorded on profiles at sign-up.
--
-- Idempotent; depends on 018 (helpers is_admin, owns_pharmacy, is_trusted_caller).

begin;

-- ---------------------------------------------------------------------------
-- 1. Orders: fulfilment method and recipient
-- ---------------------------------------------------------------------------

alter table public.orders add column if not exists fulfillment_method text not null default 'delivery';
alter table public.orders add column if not exists recipient_name text;
alter table public.orders add column if not exists recipient_phone text;
alter table public.orders alter column shipping_address drop not null;

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('pending', 'processing', 'dispatched', 'ready_for_pickup', 'delivered', 'cancelled'));

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'orders_fulfillment_method_check') then
    alter table public.orders add constraint orders_fulfillment_method_check
      check (fulfillment_method in ('delivery', 'pickup'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_delivery_address_check') then
    alter table public.orders add constraint orders_delivery_address_check
      check (fulfillment_method = 'pickup' or nullif(trim(shipping_address), '') is not null);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_recipient_check') then
    alter table public.orders add constraint orders_recipient_check
      check ((recipient_name is null) = (recipient_phone is null));
  end if;
end $$;

-- Re-created with fulfilment method, recipient, and a zero delivery fee for pickup.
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
  v_delivery_fee numeric(12, 2);
  v_requires_prescription boolean := false;
  v_method text;
  v_address text;
  v_recipient_name text;
  v_recipient_phone text;
begin
  select * into v_tx from public.payment_transactions where reference = p_reference for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Payment transaction not found.';
  end if;

  select o.id into v_order_id from public.orders o where o.payment_ref = p_reference;
  if v_order_id is not null then
    return query select v_order_id, false;
    return;
  end if;

  v_method := coalesce(v_tx.metadata ->> 'fulfillment_method', 'delivery');
  if v_method not in ('delivery', 'pickup') then
    raise exception 'Unknown fulfilment method.';
  end if;

  v_address := nullif(trim(v_tx.metadata ->> 'shipping_address'), '');
  if v_method = 'delivery' and v_address is null then
    raise exception 'Delivery address is missing from this checkout.';
  end if;

  v_recipient_name := nullif(trim(v_tx.metadata -> 'recipient' ->> 'name'), '');
  v_recipient_phone := nullif(trim(v_tx.metadata -> 'recipient' ->> 'phone'), '');
  if (v_recipient_name is null) <> (v_recipient_phone is null) then
    raise exception 'Recipient details are incomplete.';
  end if;

  v_delivery_fee := coalesce((v_tx.metadata ->> 'delivery_fee')::numeric, 0);
  if v_method = 'pickup' and v_delivery_fee <> 0 then
    raise exception 'Pickup orders cannot carry a delivery fee.';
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

  select user_id into v_pharmacy_owner from public.pharmacies where id = v_pharmacy_id and status = 'approved';
  if v_pharmacy_owner is null then
    raise exception 'This pharmacy is not currently accepting orders.';
  end if;

  if v_requires_prescription and not exists (
    select 1 from public.prescriptions where customer_id = v_tx.user_id and status = 'verified'
  ) then
    raise exception 'A verified prescription is required for this order.';
  end if;

  v_total := v_subtotal + v_delivery_fee;
  if round(v_total, 2) <> round(v_tx.amount, 2) then
    raise exception 'Checkout total does not match the payment record.';
  end if;

  insert into public.orders (
    customer_id, pharmacy_id, total_amount, shipping_address, status, payment_status, payment_ref,
    fulfillment_method, recipient_name, recipient_phone
  )
  values (
    v_tx.user_id, v_pharmacy_id, v_total, v_address, 'pending', 'paid', p_reference,
    v_method, v_recipient_name, v_recipient_phone
  )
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
  set status = 'success', order_id = v_order_id, gateway_response = p_payment, failure_reason = null, updated_at = now()
  where id = v_tx.id;

  insert into public.notifications (user_id, title, message, type, link, read)
  values
    (v_pharmacy_owner, 'New order received',
     format('Order #%s (%s) has been placed and paid for.', upper(left(v_order_id::text, 8)),
            case v_method when 'pickup' then 'pickup' else 'delivery' end),
     'order', '/pharmacy/orders', false),
    (v_tx.user_id, 'Order confirmed',
     format('Your order #%s has been received.', upper(left(v_order_id::text, 8))),
     'order', '/customer/orders', false);

  return query select v_order_id, true;
end;
$$;

revoke all on function public.finalize_paid_order(text, jsonb) from public, anon, authenticated;
grant execute on function public.finalize_paid_order(text, jsonb) to service_role;

-- Lifecycle:
--   delivery: pending -> processing -> dispatched       -> delivered
--   pickup:   pending -> processing -> ready_for_pickup -> delivered (collected)
--   cancel from pending, processing or ready_for_pickup (uncollected); stock is returned.
create or replace function public.update_order_status_and_notify(p_order_id uuid, p_new_status text)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_allowed text[];
  v_pharmacy_name text;
  v_ref text;
  v_message text;
begin
  if p_new_status not in ('pending', 'processing', 'dispatched', 'ready_for_pickup', 'delivered', 'cancelled') then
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
    when 'processing' then
      case v_order.fulfillment_method when 'pickup' then array['ready_for_pickup', 'cancelled'] else array['dispatched', 'cancelled'] end
    when 'dispatched' then array['delivered']
    when 'ready_for_pickup' then array['delivered', 'cancelled']
    else array[]::text[]
  end;

  if not (p_new_status = any (v_allowed)) then
    raise exception 'An order cannot move from % to %.', v_order.status, p_new_status;
  end if;

  update public.orders set status = p_new_status where id = p_order_id returning * into v_order;

  if p_new_status = 'cancelled' then
    update public.pharmacy_inventory pi
    set stock_level = pi.stock_level + oi.quantity, updated_at = now()
    from public.order_items oi
    where oi.order_id = p_order_id and pi.pharmacy_id = v_order.pharmacy_id and pi.product_id = oi.product_id;
  end if;

  select name into v_pharmacy_name from public.pharmacies where id = v_order.pharmacy_id;
  v_ref := upper(left(v_order.id::text, 8));
  v_message := case
    when p_new_status = 'cancelled' then format('Your order #%s was cancelled. If you were charged, a refund will be arranged.', v_ref)
    when p_new_status = 'ready_for_pickup' then format('Your order #%s is ready to collect at %s.', v_ref, coalesce(v_pharmacy_name, 'the pharmacy'))
    when p_new_status = 'delivered' and v_order.fulfillment_method = 'pickup' then format('Your order #%s has been collected.', v_ref)
    else format('Your order #%s is now %s.', v_ref, p_new_status)
  end;

  insert into public.notifications (user_id, title, message, type, link, read)
  values (
    v_order.customer_id,
    case p_new_status when 'ready_for_pickup' then 'Ready for pickup' else 'Order status updated' end,
    v_message, 'order', '/customer/orders', false
  );

  return v_order;
end;
$$;

revoke all on function public.update_order_status_and_notify(uuid, text) from public, anon;
grant execute on function public.update_order_status_and_notify(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Contact requests (written by the server, handled by admins)
-- ---------------------------------------------------------------------------

create table if not exists public.contact_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) between 3 and 254),
  phone text check (phone is null or char_length(phone) <= 30),
  topic text not null check (topic in ('order', 'prescription', 'pharmacy', 'wholesale', 'other')),
  message text not null check (char_length(message) between 10 and 5000),
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id) on delete set null
);

create index if not exists contact_requests_status_idx on public.contact_requests (status, created_at desc);
create index if not exists contact_requests_email_idx on public.contact_requests (lower(email), created_at desc);

alter table public.contact_requests enable row level security;

drop policy if exists contact_requests_admin_select on public.contact_requests;
create policy contact_requests_admin_select on public.contact_requests for select to authenticated
  using (public.is_admin());

revoke insert, update, delete on public.contact_requests from anon, authenticated;

create or replace function public.set_contact_request_status(p_request_id uuid, p_status text)
returns public.contact_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.contact_requests%rowtype;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrators only.';
  end if;
  if p_status not in ('open', 'resolved') then
    raise exception using errcode = '22023', message = 'Invalid status.';
  end if;

  update public.contact_requests
  set status = p_status,
      resolved_at = case when p_status = 'resolved' then now() end,
      resolved_by = case when p_status = 'resolved' then auth.uid() end
  where id = p_request_id
  returning * into v_request;

  if not found then
    raise exception using errcode = 'P0002', message = 'Request not found.';
  end if;
  return v_request;
end;
$$;

revoke all on function public.set_contact_request_status(uuid, text) from public, anon;
grant execute on function public.set_contact_request_status(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Pharmacy customer notes (private to the pharmacy)
-- ---------------------------------------------------------------------------

create table if not exists public.pharmacy_customer_notes (
  pharmacy_id uuid not null references public.pharmacies (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  is_chronic boolean not null default false,
  note text check (note is null or char_length(note) <= 2000),
  updated_at timestamptz not null default now(),
  primary key (pharmacy_id, customer_id)
);

alter table public.pharmacy_customer_notes enable row level security;

-- A pharmacy may only annotate people who have actually ordered from it.
create or replace function public.pharmacy_has_customer(p_pharmacy_id uuid, p_customer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.orders where pharmacy_id = p_pharmacy_id and customer_id = p_customer_id);
$$;

revoke all on function public.pharmacy_has_customer(uuid, uuid) from public;
grant execute on function public.pharmacy_has_customer(uuid, uuid) to authenticated, service_role;

do $$
declare
  r record;
begin
  for r in select policyname from pg_policies where schemaname = 'public' and tablename = 'pharmacy_customer_notes'
  loop
    execute format('drop policy if exists %I on public.pharmacy_customer_notes', r.policyname);
  end loop;
end $$;

create policy customer_notes_select on public.pharmacy_customer_notes for select to authenticated
  using (public.owns_pharmacy(pharmacy_id, true));
create policy customer_notes_insert on public.pharmacy_customer_notes for insert to authenticated
  with check (public.owns_pharmacy(pharmacy_id, true) and public.pharmacy_has_customer(pharmacy_id, customer_id));
create policy customer_notes_update on public.pharmacy_customer_notes for update to authenticated
  using (public.owns_pharmacy(pharmacy_id, true))
  with check (public.owns_pharmacy(pharmacy_id, true) and public.pharmacy_has_customer(pharmacy_id, customer_id));
create policy customer_notes_delete on public.pharmacy_customer_notes for delete to authenticated
  using (public.owns_pharmacy(pharmacy_id, true));

-- ---------------------------------------------------------------------------
-- 4. Terms / Privacy consent
-- ---------------------------------------------------------------------------

alter table public.profiles add column if not exists terms_version text;
alter table public.profiles add column if not exists terms_accepted_at timestamptz;

-- The version comes from sign-up metadata; the timestamp is the server's clock, not the client's.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_terms_version text := nullif(trim(new.raw_user_meta_data ->> 'terms_version'), '');
begin
  v_role := case
    when new.raw_app_meta_data ->> 'role' = 'admin' then 'admin'
    when new.raw_user_meta_data ->> 'role' = 'pharmacy' then 'pharmacy'
    else 'customer'
  end;

  insert into public.profiles (id, full_name, role, email, referral_code, created_at, terms_version, terms_accepted_at)
  values (
    new.id,
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    v_role,
    lower(trim(new.email)),
    upper(substring(md5(gen_random_uuid()::text) from 1 for 8)),
    coalesce(new.created_at, now()),
    v_terms_version,
    case when v_terms_version is not null then now() end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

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
     or new.created_at is distinct from old.created_at
     or new.terms_version is distinct from old.terms_version
     or new.terms_accepted_at is distinct from old.terms_accepted_at then
    raise exception using errcode = '42501', message = 'You cannot change these profile fields.';
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Admin metrics: include unanswered contact requests
-- ---------------------------------------------------------------------------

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
      'payments_requiring_attention', (select count(*) from public.payment_transactions where status = 'requires_attention'),
      'open_contact_requests', (select count(*) from public.contact_requests where status = 'open')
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
      left join (select date_trunc('day', created_at) as day, count(*) as n from public.profiles where role = 'customer' group by 1) c on c.day = d.day
      left join (select date_trunc('day', created_at) as day, count(*) as n from public.pharmacies group by 1) ph on ph.day = d.day
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.admin_dashboard_metrics(integer) from public, anon;
grant execute on function public.admin_dashboard_metrics(integer) to authenticated;

commit;
