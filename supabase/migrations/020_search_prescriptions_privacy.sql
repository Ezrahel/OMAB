-- 020_search_prescriptions_privacy.sql
--
--   1. Typo-tolerant search (pg_trgm) for pharmacies, the shop and the catalogue.
--   2. Prescriptions cover specific medicines and quantities, expire, record the prescriber,
--      and are consumed by the orders dispensed against them (released again on cancellation).
--   3. Narrower prescription access: a pharmacy sees the review queue, what it reviewed, and
--      prescriptions dispensed through its own orders. Files are only served through the API.
--   4. prescription_access_log: who opened or reviewed which prescription.
--   5. erase_customer_account: self-service account deletion (NDPA right to erasure),
--      keeping only the records pharmacy, tax and payment rules require.
--   6. Approved pharmacies may add a missing catalogue image (never replace one).
--
-- Idempotent; depends on 018 and 019.

begin;

-- ---------------------------------------------------------------------------
-- 1. Search
-- ---------------------------------------------------------------------------

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- Searched below; normally added by 013, repeated here for databases that skipped it.
alter table public.products add column if not exists indications text[] default '{}';

-- Lowercased, trimmed, single-spaced. Search terms and searched text go through this.
create or replace function public.search_normalize(p_text text)
returns text
language sql
immutable
parallel safe
as $$
  select lower(trim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g')));
$$;

-- 0..1 relevance of p_text for an already-normalised query.
--   1.0  text starts with the query
--   0.9  text contains the query
--   0.8  text contains every word of the query
--   else trigram similarity, so "paracetmol" still finds "Paracetamol 500mg"
create or replace function public.fuzzy_score(p_query text, p_text text)
returns real
language sql
immutable
parallel safe
set search_path = public, extensions
as $$
  select case
    when p_text is null or coalesce(p_query, '') = '' then 0::real
    when starts_with(public.search_normalize(p_text), p_query) then 1::real
    when strpos(public.search_normalize(p_text), p_query) > 0 then 0.9::real
    when not exists (
      select 1 from unnest(string_to_array(p_query, ' ')) as w(word)
      where w.word <> '' and strpos(public.search_normalize(p_text), w.word) = 0
    ) then 0.8::real
    else greatest(
      word_similarity(p_query, public.search_normalize(p_text)),
      similarity(p_query, public.search_normalize(p_text))
    )::real
  end;
$$;

-- Approved pharmacies by name or area. Runs as the caller, so RLS still applies.
create or replace function public.search_pharmacies(p_query text, p_limit integer default 50)
returns table (id uuid, name text, address text, phone text, score real)
language sql
stable
set search_path = public, extensions
as $$
  with q as (select public.search_normalize(p_query) as term)
  select p.id, p.name, p.address, p.phone, s.score
  from public.pharmacies p
  cross join q
  cross join lateral (
    select greatest(public.fuzzy_score(q.term, p.name), 0.9 * public.fuzzy_score(q.term, p.address))::real as score
  ) s
  where p.status = 'approved'
    and length(q.term) > 0
    and s.score >= 0.35
  order by s.score desc, p.name
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

-- In-stock offers across all approved pharmacies (or one), matched on the medicine,
-- its generic/brand name, the pharmacy, the category or the conditions it treats.
create or replace function public.search_inventory(
  p_query text,
  p_pharmacy_id uuid default null,
  p_category text default null,
  p_type text default null,
  p_limit integer default 60
)
returns table (inventory_id uuid, score real)
language sql
stable
set search_path = public, extensions
as $$
  with q as (select public.search_normalize(p_query) as term)
  select i.id, s.score
  from public.pharmacy_inventory i
  join public.products pr on pr.id = i.product_id
  join public.pharmacies ph on ph.id = i.pharmacy_id
  cross join q
  cross join lateral (
    select greatest(
      public.fuzzy_score(q.term, pr.name),
      0.95 * public.fuzzy_score(q.term, pr.generic_name),
      0.9 * public.fuzzy_score(q.term, pr.brand_name),
      0.8 * public.fuzzy_score(q.term, ph.name),
      0.7 * public.fuzzy_score(q.term, pr.category),
      0.6 * public.fuzzy_score(q.term, array_to_string(pr.indications, ' ')),
      case when strpos(public.search_normalize(pr.description), q.term) > 0 then 0.5 else 0 end
    )::real as score
  ) s
  where ph.status = 'approved'
    and coalesce(i.is_available, true)
    and coalesce(i.stock_level, 0) > 0
    and (p_pharmacy_id is null or i.pharmacy_id = p_pharmacy_id)
    and (p_category is null or pr.category = p_category)
    and (p_type is null or pr.type = p_type)
    and length(q.term) > 0
    and s.score >= 0.35
  order by s.score desc, pr.name
  limit least(greatest(coalesce(p_limit, 60), 1), 200);
$$;

-- The shared catalogue (used by pharmacists to record what a prescription covers).
create or replace function public.search_products(p_query text, p_type text default null, p_limit integer default 20)
returns table (id uuid, name text, generic_name text, strength text, dosage_form text, type text, score real)
language sql
stable
set search_path = public, extensions
as $$
  with q as (select public.search_normalize(p_query) as term)
  select pr.id, pr.name, pr.generic_name, pr.strength, pr.dosage_form, pr.type, s.score
  from public.products pr
  cross join q
  cross join lateral (
    select greatest(
      public.fuzzy_score(q.term, pr.name),
      0.95 * public.fuzzy_score(q.term, pr.generic_name),
      0.9 * public.fuzzy_score(q.term, pr.brand_name)
    )::real as score
  ) s
  where (p_type is null or pr.type = p_type)
    and length(q.term) > 0
    and s.score >= 0.35
  order by s.score desc, pr.name
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

revoke all on function public.search_pharmacies(text, integer) from public;
revoke all on function public.search_inventory(text, uuid, text, text, integer) from public;
revoke all on function public.search_products(text, text, integer) from public;
grant execute on function public.search_normalize(text) to anon, authenticated, service_role;
grant execute on function public.fuzzy_score(text, text) to anon, authenticated, service_role;
grant execute on function public.search_pharmacies(text, integer) to anon, authenticated, service_role;
grant execute on function public.search_inventory(text, uuid, text, text, integer) to anon, authenticated, service_role;
grant execute on function public.search_products(text, text, integer) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Prescriptions: prescriber, validity, covered medicines, dispensing
-- ---------------------------------------------------------------------------

-- Prescriptions are dated in Nigerian time, not the database's UTC.
create or replace function public.lagos_today()
returns date
language sql
stable
as $$
  select (now() at time zone 'Africa/Lagos')::date;
$$;

grant execute on function public.lagos_today() to anon, authenticated, service_role;

alter table public.prescriptions add column if not exists prescriber_name text;
alter table public.prescriptions add column if not exists prescriber_license text;
alter table public.prescriptions add column if not exists prescriber_facility text;
alter table public.prescriptions add column if not exists issued_on date;
alter table public.prescriptions add column if not exists valid_until date;
alter table public.prescriptions add column if not exists reviewed_at timestamptz;

create table if not exists public.prescription_items (
  id uuid primary key default gen_random_uuid(),
  prescription_id uuid not null references public.prescriptions (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  quantity_approved integer not null check (quantity_approved between 1 and 10000),
  quantity_dispensed integer not null default 0 check (quantity_dispensed >= 0),
  created_at timestamptz not null default now(),
  constraint prescription_items_dispensed_check check (quantity_dispensed <= quantity_approved),
  constraint prescription_items_unique_product unique (prescription_id, product_id)
);

create index if not exists prescription_items_product_idx on public.prescription_items (product_id);

-- Which prescription lines each order drew on, so a cancellation can give them back.
create table if not exists public.order_prescription_items (
  order_id uuid not null references public.orders (id) on delete cascade,
  prescription_item_id uuid not null references public.prescription_items (id) on delete restrict,
  quantity integer not null check (quantity > 0),
  released_at timestamptz,
  primary key (order_id, prescription_item_id)
);

create index if not exists order_prescription_items_item_idx on public.order_prescription_items (prescription_item_id);

-- Prescriptions verified before this migration cover nothing specific. Send them back to the
-- review queue so a pharmacist records the medicines, quantities, prescriber and expiry.
with requeued as (
  update public.prescriptions p
  set status = 'pending', verified_by = null, reviewed_at = null
  where p.status = 'verified'
    and p.valid_until is null
    and not exists (select 1 from public.prescription_items pi where pi.prescription_id = p.id)
  returning p.customer_id
)
insert into public.notifications (user_id, title, message, type, link, read)
select distinct customer_id,
  'Prescription being re-checked',
  'We now record which medicines each prescription covers and until when. A pharmacist will re-check yours shortly; you don''t need to upload it again.',
  'prescription', '/customer/prescriptions', false
from requeued;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'prescriptions_verified_details_check') then
    alter table public.prescriptions add constraint prescriptions_verified_details_check check (
      status <> 'verified'
      or (prescriber_name is not null and issued_on is not null and valid_until is not null)
    );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'prescriptions_validity_check') then
    alter table public.prescriptions add constraint prescriptions_validity_check check (
      valid_until is null or issued_on is null
      or (valid_until >= issued_on and valid_until <= issued_on + 365)
    );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'prescriptions_text_lengths_check') then
    alter table public.prescriptions add constraint prescriptions_text_lengths_check check (
      coalesce(char_length(prescriber_name), 0) <= 120
      and coalesce(char_length(prescriber_license), 0) <= 60
      and coalesce(char_length(prescriber_facility), 0) <= 160
      and coalesce(char_length(notes), 0) <= 2000
    );
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Prescription access
-- ---------------------------------------------------------------------------

-- True when the calling pharmacy dispensed this prescription through one of its orders.
create or replace function public.pharmacy_dispensed_prescription(p_prescription_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.order_prescription_items opi
    join public.prescription_items pi on pi.id = opi.prescription_item_id
    join public.orders o on o.id = opi.order_id
    join public.pharmacies ph on ph.id = o.pharmacy_id
    where pi.prescription_id = p_prescription_id and ph.user_id = auth.uid()
  );
$$;

create or replace function public.can_view_prescription(p_prescription_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.prescriptions p
    where p.id = p_prescription_id
      and (
        p.customer_id = auth.uid()
        or public.is_admin()
        or (public.is_approved_pharmacy() and (p.status = 'pending' or p.verified_by = auth.uid()))
        or public.pharmacy_dispensed_prescription(p.id)
      )
  );
$$;

revoke all on function public.pharmacy_dispensed_prescription(uuid) from public;
revoke all on function public.can_view_prescription(uuid) from public;
grant execute on function public.pharmacy_dispensed_prescription(uuid) to authenticated, service_role;
grant execute on function public.can_view_prescription(uuid) to authenticated, service_role;

drop policy if exists prescriptions_select on public.prescriptions;
create policy prescriptions_select on public.prescriptions for select to authenticated
  using (
    customer_id = auth.uid()
    or public.is_admin()
    or (public.is_approved_pharmacy() and (status = 'pending' or verified_by = auth.uid()))
    or public.pharmacy_dispensed_prescription(id)
  );

-- A pharmacy sees a customer's profile when it serves them: an order, or a prescription it may see.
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
      and exists (
        select 1 from public.prescriptions
        where customer_id = p_customer_id and (status = 'pending' or verified_by = auth.uid())
      )
    );
$$;

alter table public.prescription_items enable row level security;
alter table public.order_prescription_items enable row level security;

drop policy if exists prescription_items_select on public.prescription_items;
create policy prescription_items_select on public.prescription_items for select to authenticated
  using (exists (select 1 from public.prescriptions p where p.id = prescription_id));

drop policy if exists order_prescription_items_select on public.order_prescription_items;
create policy order_prescription_items_select on public.order_prescription_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));

revoke insert, update, delete on public.prescription_items from anon, authenticated;
revoke insert, update, delete on public.order_prescription_items from anon, authenticated;
grant select on public.prescription_items, public.order_prescription_items to authenticated;

-- Customers may describe the prescription when uploading; review fields stay server-side.
drop policy if exists prescriptions_insert_own on public.prescriptions;
create policy prescriptions_insert_own on public.prescriptions for insert to authenticated
  with check (
    customer_id = auth.uid()
    and status = 'pending'
    and verified_by is null
    and pharmacist_notes is null
    and valid_until is null
    and reviewed_at is null
  );

-- Files: owners read their own; pharmacies and admins get short-lived links from the API,
-- which checks can_view_prescription and writes the access log.
drop policy if exists prescription_files_read on storage.objects;
create policy prescription_files_read on storage.objects for select to authenticated
  using (bucket_id = 'prescriptions' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- 4. Access log
-- ---------------------------------------------------------------------------

create table if not exists public.prescription_access_log (
  id bigint generated always as identity primary key,
  prescription_id uuid not null references public.prescriptions (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  actor_role text,
  action text not null check (action in ('view_files', 'review')),
  created_at timestamptz not null default now()
);

create index if not exists prescription_access_log_rx_idx on public.prescription_access_log (prescription_id, created_at desc);

alter table public.prescription_access_log enable row level security;

drop policy if exists prescription_access_log_select on public.prescription_access_log;
create policy prescription_access_log_select on public.prescription_access_log for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.prescriptions p where p.id = prescription_id and p.customer_id = auth.uid())
  );

revoke insert, update, delete on public.prescription_access_log from anon, authenticated;
grant select on public.prescription_access_log to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Review: record what the prescription covers
-- ---------------------------------------------------------------------------

drop function if exists public.review_prescription_and_notify(uuid, text, text);

-- p_details (required to verify):
--   { prescriber_name, prescriber_license?, prescriber_facility?, issued_on: 'YYYY-MM-DD',
--     valid_until: 'YYYY-MM-DD', items: [{ product_id, quantity }] }
create or replace function public.review_prescription_and_notify(
  p_prescription_id uuid,
  p_status text,
  p_pharmacist_notes text default '',
  p_details jsonb default '{}'::jsonb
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
  v_rx public.prescriptions%rowtype;
  v_notes text := nullif(trim(coalesce(p_pharmacist_notes, '')), '');
  v_details jsonb := coalesce(p_details, '{}'::jsonb);
  v_today date := public.lagos_today();
  v_prescriber text;
  v_license text;
  v_facility text;
  v_issued date;
  v_valid date;
  v_item jsonb;
  v_product public.products%rowtype;
  v_quantity integer;
  v_item_count integer := 0;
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

  select * into v_rx from public.prescriptions where prescriptions.id = p_prescription_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Prescription not found.';
  end if;

  -- Another pharmacy's decision stands; only the reviewer or an admin may revise it.
  if not public.is_admin() and v_rx.status <> 'pending' and v_rx.verified_by is distinct from auth.uid() then
    raise exception using errcode = '42501', message = 'This prescription was reviewed by another pharmacist.';
  end if;

  if exists (select 1 from public.prescription_items pi where pi.prescription_id = v_rx.id and pi.quantity_dispensed > 0) then
    raise exception 'This prescription has already been dispensed against an order and can no longer be changed.';
  end if;

  if p_status = 'verified' then
    v_prescriber := nullif(trim(v_details ->> 'prescriber_name'), '');
    v_license := nullif(trim(v_details ->> 'prescriber_license'), '');
    v_facility := nullif(trim(v_details ->> 'prescriber_facility'), '');

    if v_prescriber is null or char_length(v_prescriber) < 2 then
      raise exception 'Record the prescriber''s name before verifying.';
    end if;
    if char_length(v_prescriber) > 120 or coalesce(char_length(v_license), 0) > 60 or coalesce(char_length(v_facility), 0) > 160 then
      raise exception 'Prescriber details are too long.';
    end if;

    begin
      v_issued := (v_details ->> 'issued_on')::date;
      v_valid := (v_details ->> 'valid_until')::date;
    exception when others then
      raise exception 'Dates must be valid calendar dates.';
    end;

    if v_issued is null then
      raise exception 'Record the date the prescription was written.';
    end if;
    if v_issued > v_today then
      raise exception 'The prescription date cannot be in the future.';
    end if;
    if v_valid is null then
      raise exception 'Choose until when the prescription can be used.';
    end if;
    if v_valid < v_today then
      raise exception 'This prescription would already be expired. Reject it instead and ask for a current one.';
    end if;
    if v_valid < v_issued or v_valid > v_issued + 365 then
      raise exception 'A prescription can be valid for at most 12 months from the date it was written.';
    end if;

    if jsonb_typeof(v_details -> 'items') is distinct from 'array' or jsonb_array_length(v_details -> 'items') = 0 then
      raise exception 'List the prescription-only medicines this prescription covers.';
    end if;
    if jsonb_array_length(v_details -> 'items') > 20 then
      raise exception 'A prescription can list at most 20 medicines.';
    end if;

    delete from public.prescription_items pi where pi.prescription_id = v_rx.id;

    for v_item in select value from jsonb_array_elements(v_details -> 'items')
    loop
      begin
        select * into v_product from public.products pr where pr.id = (v_item ->> 'product_id')::uuid;
        v_quantity := (v_item ->> 'quantity')::integer;
      exception when others then
        raise exception 'Each medicine needs a product and a whole-number quantity.';
      end;
      if v_product.id is null then
        raise exception 'One of the medicines is not in the catalogue.';
      end if;
      if v_product.type <> 'pom' then
        raise exception '% is sold over the counter and does not need to be listed.', v_product.name;
      end if;
      if v_quantity is null or v_quantity < 1 or v_quantity > 10000 then
        raise exception 'Enter a quantity between 1 and 10,000 for %.', v_product.name;
      end if;

      begin
        insert into public.prescription_items (prescription_id, product_id, quantity_approved)
        values (v_rx.id, v_product.id, v_quantity);
      exception when unique_violation then
        raise exception '% is listed twice.', v_product.name;
      end;
      v_item_count := v_item_count + 1;
      v_product := null;
    end loop;

    update public.prescriptions
    set status = 'verified',
        pharmacist_notes = v_notes,
        verified_by = auth.uid(),
        reviewed_at = now(),
        prescriber_name = v_prescriber,
        prescriber_license = v_license,
        prescriber_facility = v_facility,
        issued_on = v_issued,
        valid_until = v_valid
    where prescriptions.id = v_rx.id
    returning * into v_rx;
  else
    delete from public.prescription_items pi where pi.prescription_id = v_rx.id;

    update public.prescriptions
    set status = 'rejected',
        pharmacist_notes = v_notes,
        verified_by = auth.uid(),
        reviewed_at = now(),
        valid_until = null
    where prescriptions.id = v_rx.id
    returning * into v_rx;
  end if;

  insert into public.prescription_access_log (prescription_id, actor_id, actor_role, action)
  values (v_rx.id, auth.uid(), case when public.is_admin() then 'admin' else 'pharmacy' end, 'review');

  insert into public.notifications (user_id, title, message, type, link, read)
  values (
    v_rx.customer_id,
    case when p_status = 'verified' then 'Prescription verified' else 'Prescription rejected' end,
    case when p_status = 'verified'
      then format('A pharmacist verified your prescription for %s medicine%s. You can use it until %s.',
                  v_item_count, case when v_item_count = 1 then '' else 's' end, to_char(v_rx.valid_until, 'FMDD Mon YYYY'))
      else format('Your prescription was rejected. Note: %s', v_notes)
    end,
    'prescription', '/customer/prescriptions', false
  );

  return query
  select v_rx.id, v_rx.customer_id, pr.email, pr.full_name, v_rx.status, coalesce(v_rx.pharmacist_notes, '')
  from public.profiles pr
  where pr.id = v_rx.customer_id;
end;
$$;

revoke all on function public.review_prescription_and_notify(uuid, text, text, jsonb) from public, anon;
grant execute on function public.review_prescription_and_notify(uuid, text, text, jsonb) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Checkout: draw each prescription-only line from the customer's verified prescriptions
-- ---------------------------------------------------------------------------

-- Re-created from 019. The only change is the prescription step: instead of "any verified
-- prescription", every POM line must be covered by unexpired, unused prescription quantity,
-- which is then consumed (earliest expiry first) and linked to the order.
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
  v_method text;
  v_address text;
  v_recipient_name text;
  v_recipient_phone text;
  v_need record;
  v_rx_item record;
  v_remaining integer;
  v_take integer;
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

    v_subtotal := v_subtotal + (v_item ->> 'unit_price')::numeric * v_quantity;
  end loop;

  select user_id into v_pharmacy_owner from public.pharmacies where id = v_pharmacy_id and status = 'approved';
  if v_pharmacy_owner is null then
    raise exception 'This pharmacy is not currently accepting orders.';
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

  -- Prescription-only lines: consume verified, unexpired prescription quantity.
  for v_need in
    select (e.item ->> 'product_id')::uuid as product_id,
           sum((e.item ->> 'quantity')::integer)::integer as quantity,
           max(coalesce(e.item ->> 'product_name', p.name)) as product_name
    from jsonb_array_elements(v_tx.metadata -> 'items') as e(item)
    join public.products p on p.id = (e.item ->> 'product_id')::uuid
    where p.type = 'pom'
    group by 1
  loop
    v_remaining := v_need.quantity;

    for v_rx_item in
      select pi.id, pi.quantity_approved - pi.quantity_dispensed as available
      from public.prescription_items pi
      join public.prescriptions rx on rx.id = pi.prescription_id
      where rx.customer_id = v_tx.user_id
        and rx.status = 'verified'
        and rx.valid_until >= public.lagos_today()
        and pi.product_id = v_need.product_id
        and pi.quantity_dispensed < pi.quantity_approved
      order by rx.valid_until, rx.created_at
      for update of pi
    loop
      exit when v_remaining = 0;
      v_take := least(v_remaining, v_rx_item.available);
      update public.prescription_items set quantity_dispensed = quantity_dispensed + v_take where id = v_rx_item.id;
      insert into public.order_prescription_items (order_id, prescription_item_id, quantity)
      values (v_order_id, v_rx_item.id, v_take);
      v_remaining := v_remaining - v_take;
    end loop;

    if v_remaining > 0 then
      raise exception 'Your verified prescriptions do not cover % (% more needed).', v_need.product_name, v_remaining;
    end if;
  end loop;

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

-- Re-created from 019; cancellation now also returns the prescription quantity it used.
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

    update public.prescription_items pi
    set quantity_dispensed = pi.quantity_dispensed - opi.quantity
    from public.order_prescription_items opi
    where opi.order_id = p_order_id and opi.released_at is null and pi.id = opi.prescription_item_id;

    update public.order_prescription_items
    set released_at = now()
    where order_id = p_order_id and released_at is null;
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
-- 7. Account erasure (customers)
-- ---------------------------------------------------------------------------

alter table public.profiles add column if not exists deleted_at timestamptz;

-- Erases a customer's personal data. Called by the server after it has re-authenticated
-- the customer; the server then removes the returned storage files and the auth user.
--
-- Kept, because pharmacy, tax and payment rules require it:
--   orders and order lines (address and recipient removed), successful payment records
--   (address and recipient removed from the snapshot), and prescriptions that were
--   dispensed against an order (the pharmacy's dispensing record).
-- Removed: profile details, prescriptions never dispensed (with their files), notifications,
--   unpaid checkouts, contact messages and pharmacies' private notes about the customer.
--
-- Returns { storage_paths: { bucket: [paths] }, hard_delete: bool }.
-- hard_delete = nothing references the account any more, so the auth user can be removed
-- outright; otherwise the server soft-deletes it.
create or replace function public.erase_customer_account(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles%rowtype;
  v_rx_paths text[];
  v_hard boolean;
begin
  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Account not found.';
  end if;

  if v_profile.role <> 'customer' or v_profile.is_superadmin then
    raise exception using errcode = '42501',
      message = 'Pharmacy and admin accounts are closed by our team, because their records must be handed over. Please contact support.';
  end if;

  if exists (
    select 1 from public.orders
    where customer_id = p_user_id and status in ('pending', 'processing', 'dispatched', 'ready_for_pickup')
  ) then
    raise exception 'You have orders in progress. You can delete your account once they are delivered, collected or cancelled.';
  end if;

  if exists (select 1 from public.payment_transactions where user_id = p_user_id and status = 'requires_attention') then
    raise exception 'We are still resolving a payment on your account. Please contact support before deleting it.';
  end if;

  -- Prescriptions never dispensed: delete them and hand their files back for removal.
  select coalesce(array_agg(trim(path)), '{}')
  into v_rx_paths
  from public.prescriptions rx
  cross join lateral unnest(string_to_array(coalesce(rx.image_urls, ''), ',')) as path
  where rx.customer_id = p_user_id
    and trim(path) <> ''
    and trim(path) !~ '^https?://'
    and not exists (
      select 1 from public.prescription_items pi
      join public.order_prescription_items opi on opi.prescription_item_id = pi.id
      where pi.prescription_id = rx.id
    );

  delete from public.prescriptions rx
  where rx.customer_id = p_user_id
    and not exists (
      select 1 from public.prescription_items pi
      join public.order_prescription_items opi on opi.prescription_item_id = pi.id
      where pi.prescription_id = rx.id
    );

  delete from public.notifications where user_id = p_user_id;
  delete from public.pharmacy_customer_notes where customer_id = p_user_id;
  delete from public.contact_requests
  where user_id = p_user_id or (v_profile.email is not null and lower(email) = lower(v_profile.email));
  delete from public.payment_transactions where user_id = p_user_id and status <> 'success';

  update public.payment_transactions
  set metadata = metadata - 'shipping_address' - 'recipient', updated_at = now()
  where user_id = p_user_id;

  update public.orders
  set shipping_address = case when fulfillment_method = 'delivery' then 'Removed at the customer''s request' end,
      recipient_name = null,
      recipient_phone = null
  where customer_id = p_user_id;

  v_hard := not exists (select 1 from public.orders where customer_id = p_user_id)
    and not exists (select 1 from public.payment_transactions where user_id = p_user_id)
    and not exists (select 1 from public.prescriptions where customer_id = p_user_id)
    and not exists (select 1 from public.profiles where referred_by = p_user_id);

  if v_hard then
    delete from public.profiles where id = p_user_id;
  else
    update public.profiles
    set full_name = null, username = null, avatar_url = null, email = null,
        deleted_at = now(), updated_at = now()
    where id = p_user_id;
  end if;

  return jsonb_build_object(
    'storage_paths', jsonb_build_object('prescriptions', to_jsonb(v_rx_paths)),
    'hard_delete', v_hard
  );
end;
$$;

revoke all on function public.erase_customer_account(uuid) from public, anon, authenticated;
grant execute on function public.erase_customer_account(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 8. Product images
-- ---------------------------------------------------------------------------

-- Approved pharmacies may upload into their own folder of the public product-images bucket.
drop policy if exists product_images_pharmacy_insert on storage.objects;
create policy product_images_pharmacy_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'product-images'
    and public.is_approved_pharmacy()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ...and attach such an upload to a catalogue product that has no image yet.
create or replace function public.set_missing_product_image(p_product_id uuid, p_image_url text)
returns public.products
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_url text := trim(coalesce(p_image_url, ''));
begin
  if not (public.is_approved_pharmacy() or public.is_admin()) then
    raise exception using errcode = '42501', message = 'Only approved pharmacies can add product images.';
  end if;
  if v_url !~ ('^https?://[^/]+/storage/v1/object/public/product-images/' || auth.uid()::text || '/[^/]+$') then
    raise exception using errcode = '22023', message = 'Upload the image through OMAB first.';
  end if;

  update public.products
  set image_url = v_url
  where id = p_product_id and nullif(trim(image_url), '') is null
  returning * into v_product;

  if not found then
    select * into v_product from public.products where id = p_product_id;
    if not found then
      raise exception using errcode = 'P0002', message = 'Product not found.';
    end if;
  end if;
  return v_product;
end;
$$;

revoke all on function public.set_missing_product_image(uuid, text) from public, anon;
grant execute on function public.set_missing_product_image(uuid, text) to authenticated;

commit;
