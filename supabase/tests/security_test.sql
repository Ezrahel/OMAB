-- Security regression tests for the access model defined in 018_security_hardening.sql.
--
-- Run against a DISPOSABLE database that has every migration applied:
--   psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/security_test.sql
--
-- Everything happens inside one transaction that is rolled back.
-- Each check impersonates a PostgREST caller (role + JWT claims) and raises on failure.

begin;

\set QUIET on
\pset tuples_only on

-- Fixtures ------------------------------------------------------------------
-- c = customer, e = attacker requesting admin at sign-up, p = pending pharmacy owner,
-- a = approved pharmacy owner, x = admin (app_metadata), s = superadmin
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data, created_at) values
  ('00000000-0000-0000-0000-00000000000c', 'customer@test.local', '{"full_name":"Cus Tomer","role":"customer"}', '{}', now()),
  ('00000000-0000-0000-0000-00000000000e', 'evil@test.local',     '{"full_name":"Eve","role":"admin"}',          '{}', now()),
  ('00000000-0000-0000-0000-00000000000f', 'pending@test.local',  '{"full_name":"Pending Rx","role":"pharmacy"}', '{}', now()),
  ('00000000-0000-0000-0000-00000000000a', 'approved@test.local', '{"full_name":"Approved Rx","role":"pharmacy"}','{}', now()),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@test.local',    '{"full_name":"Ad Min"}', '{"role":"admin"}', now());

do $$
begin
  assert (select role from public.profiles where id = '00000000-0000-0000-0000-00000000000e') = 'customer',
    'sign-up metadata must not grant admin';
  assert (select role from public.profiles where id = '00000000-0000-0000-0000-0000000000ad') = 'admin',
    'app_metadata.role = admin must create an admin profile';
  raise notice 'ok  sign-up role assignment';
end $$;

insert into public.pharmacies (id, user_id, name, license_number, address, email, status) values
  ('10000000-0000-0000-0000-00000000000f', '00000000-0000-0000-0000-00000000000f', 'Pending Pharmacy', 'L-1', 'Addr', 'pending@test.local', 'pending'),
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'Approved Pharmacy', 'L-2', 'Addr', 'approved@test.local', 'approved');

insert into public.products (id, name, type) values
  ('20000000-0000-0000-0000-000000000001', 'Test OTC', 'otc'),
  ('20000000-0000-0000-0000-000000000002', 'Test POM', 'pom');

insert into public.pharmacy_inventory (id, pharmacy_id, product_id, stock_level, price) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 10, 1000),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', 10, 5000),
  ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-00000000000f', '20000000-0000-0000-0000-000000000001', 10, 900);

do $$
begin
  assert (select requires_prescription from public.products where id = '20000000-0000-0000-0000-000000000002'),
    'POM products must be flagged as requiring prescription';
  raise notice 'ok  product prescription flag sync';
end $$;

-- Customer ------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', true); -- legacy auth.uid() implementations

do $$
begin
  begin
    update public.profiles set role = 'admin' where id = auth.uid();
    raise exception 'FAIL: customer escalated own role';
  exception when insufficient_privilege then raise notice 'ok  customer cannot change role';
  end;

  begin
    update public.profiles set is_superadmin = true where id = auth.uid();
    raise exception 'FAIL: customer became superadmin';
  exception when insufficient_privilege then raise notice 'ok  customer cannot become superadmin';
  end;

  update public.profiles set full_name = 'Renamed' where id = auth.uid();
  assert found, 'customer must be able to update own name';
  raise notice 'ok  customer can edit own name';

  assert (select count(*) from public.profiles) = 1, 'customer must only see own profile';
  raise notice 'ok  customer sees only own profile';

  assert (select count(*) from public.pharmacies) = 1, 'customer must only see approved pharmacies';
  assert (select count(*) from public.pharmacy_inventory) = 2, 'customer must only see approved inventory';
  raise notice 'ok  unapproved pharmacies hidden';

  begin
    insert into public.orders (customer_id, pharmacy_id, total_amount, shipping_address, payment_status)
    values (auth.uid(), '10000000-0000-0000-0000-00000000000a', 1, 'x', 'paid');
    raise exception 'FAIL: customer inserted a paid order';
  exception when insufficient_privilege then raise notice 'ok  customer cannot insert orders';
  end;

  begin
    insert into public.payment_transactions (user_id, amount, status, reference, metadata)
    values (auth.uid(), 1, 'initiated', 'X', '{}');
    raise exception 'FAIL: customer inserted a payment transaction';
  exception when insufficient_privilege then raise notice 'ok  customer cannot write payment transactions';
  end;

  begin
    insert into public.prescriptions (customer_id, image_urls, status) values (auth.uid(), 'a.png', 'verified');
    raise exception 'FAIL: customer self-verified a prescription';
  exception when insufficient_privilege then raise notice 'ok  customer cannot insert verified prescription';
  end;

  insert into public.prescriptions (id, customer_id, image_urls)
  values ('40000000-0000-0000-0000-000000000001', auth.uid(), '00000000-0000-0000-0000-00000000000c/a.png');
  raise notice 'ok  customer can submit pending prescription';

  begin
    update public.prescriptions set status = 'verified' where id = '40000000-0000-0000-0000-000000000001';
    raise exception 'FAIL: customer updated prescription status';
  exception when insufficient_privilege then raise notice 'ok  customer cannot update prescription';
  end;

  begin
    perform public.finalize_paid_order('X', '{}'::jsonb);
    raise exception 'FAIL: customer called finalize_paid_order';
  exception when insufficient_privilege then raise notice 'ok  customer cannot finalize orders';
  end;

  begin
    perform public.admin_dashboard_metrics(7);
    raise exception 'FAIL: customer read admin metrics';
  exception when insufficient_privilege then raise notice 'ok  customer cannot read admin metrics';
  end;

  assert not exists (select 1 from pg_proc where proname = 'confirm_user_email'), 'confirm_user_email must be dropped';
  raise notice 'ok  confirm_user_email removed';
end $$;

reset role;

-- Anonymous -----------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select set_config('request.jwt.claim.sub', '', true); -- legacy auth.uid() implementations

do $$
begin
  assert (select count(*) from public.profiles) = 0, 'anon must not read profiles';
  raise notice 'ok  anon cannot read profiles';
exception when insufficient_privilege then
  raise notice 'ok  anon cannot read profiles';
end $$;

reset role;

-- Pending pharmacy ----------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000f', true); -- legacy auth.uid() implementations

do $$
begin
  begin
    update public.pharmacies set status = 'approved' where user_id = auth.uid();
    raise exception 'FAIL: pharmacy approved itself';
  exception when insufficient_privilege then raise notice 'ok  pharmacy cannot self-approve';
  end;

  update public.pharmacies set address = 'New address' where user_id = auth.uid();
  assert found, 'pharmacy owner must be able to edit own address';
  raise notice 'ok  pharmacy can edit own address';

  begin
    insert into public.pharmacy_inventory (pharmacy_id, product_id, stock_level, price)
    values ('10000000-0000-0000-0000-00000000000f', '20000000-0000-0000-0000-000000000002', 1, 1);
    raise exception 'FAIL: pending pharmacy listed inventory';
  exception when insufficient_privilege then raise notice 'ok  pending pharmacy cannot list inventory';
  end;

  assert (select count(*) from public.prescriptions) = 0, 'pending pharmacy must not read prescriptions';
  raise notice 'ok  pending pharmacy cannot read prescriptions';
end $$;

reset role;

-- Approved pharmacy ---------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true); -- legacy auth.uid() implementations

do $$
begin
  assert (select count(*) from public.prescriptions) = 1, 'approved pharmacy must see prescriptions';
  assert (select count(*) from public.profiles where id = '00000000-0000-0000-0000-00000000000c') = 1,
    'approved pharmacy must see the prescribing customer';

  begin
    update public.prescriptions set status = 'verified';
    raise exception 'FAIL: pharmacy bypassed review RPC';
  exception when insufficient_privilege then raise notice 'ok  direct prescription update blocked';
  end;

  begin
    perform public.review_prescription_and_notify('40000000-0000-0000-0000-000000000001', 'rejected', '');
    raise exception 'FAIL: rejection without notes accepted';
  exception when raise_exception then raise notice 'ok  rejection requires notes';
  end;

  begin
    perform public.review_prescription_and_notify('40000000-0000-0000-0000-000000000001', 'verified', 'Looks good');
    raise exception 'FAIL: verified without recording what the prescription covers';
  exception when raise_exception then raise notice 'ok  verification requires prescriber, dates and medicines';
  end;

  perform public.review_prescription_and_notify('40000000-0000-0000-0000-000000000001', 'verified', 'Looks good', jsonb_build_object(
    'prescriber_name', 'Dr Ada Obi', 'prescriber_license', 'MDCN/12345',
    'issued_on', public.lagos_today() - 3, 'valid_until', public.lagos_today() + 30,
    'items', jsonb_build_array(jsonb_build_object('product_id', '20000000-0000-0000-0000-000000000002', 'quantity', 3))));
  raise notice 'ok  approved pharmacy can review via RPC';
end $$;

reset role;

-- Server checkout flow ------------------------------------------------------
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select set_config('request.jwt.claim.sub', '', true); -- legacy auth.uid() implementations

insert into public.payment_transactions (user_id, amount, status, reference, metadata) values (
  '00000000-0000-0000-0000-00000000000c', 12500, 'initiated', 'OMAB-TEST-1',
  jsonb_build_object(
    'pharmacy_id', '10000000-0000-0000-0000-00000000000a',
    'delivery_fee', 1500,
    'shipping_address', '1 Test Street',
    'items', jsonb_build_array(
      jsonb_build_object('inventory_id', '30000000-0000-0000-0000-000000000001', 'pharmacy_id', '10000000-0000-0000-0000-00000000000a',
                         'product_id', '20000000-0000-0000-0000-000000000001', 'product_name', 'Test OTC', 'quantity', 1, 'unit_price', 1000),
      jsonb_build_object('inventory_id', '30000000-0000-0000-0000-000000000002', 'pharmacy_id', '10000000-0000-0000-0000-00000000000a',
                         'product_id', '20000000-0000-0000-0000-000000000002', 'product_name', 'Test POM', 'quantity', 2, 'unit_price', 5000)
    )
  )
);

do $$
declare
  v_first record;
  v_second record;
begin
  select * into v_first from public.finalize_paid_order('OMAB-TEST-1', '{"status":"success"}');
  assert v_first.created, 'first finalisation must create the order';
  assert (select stock_level from public.pharmacy_inventory where id = '30000000-0000-0000-0000-000000000002') = 8,
    'stock must be decremented';
  assert (select status from public.payment_transactions where reference = 'OMAB-TEST-1') = 'success',
    'transaction must be marked success';
  assert (select quantity_dispensed from public.prescription_items where prescription_id = '40000000-0000-0000-0000-000000000001') = 2,
    'POM lines must consume prescription quantity';

  select * into v_second from public.finalize_paid_order('OMAB-TEST-1', '{"status":"success"}');
  assert not v_second.created and v_second.order_id = v_first.order_id, 'finalisation must be idempotent';
  raise notice 'ok  server finalisation creates order once';
end $$;

reset role;

-- Order lifecycle -------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true); -- legacy auth.uid() implementations

do $$
declare
  v_order_id uuid := (select id from public.orders where payment_ref = 'OMAB-TEST-1');
begin
  begin
    perform public.update_order_status_and_notify(v_order_id, 'delivered');
    raise exception 'FAIL: skipped order lifecycle';
  exception when raise_exception then raise notice 'ok  invalid status transition rejected';
  end;

  perform public.update_order_status_and_notify(v_order_id, 'cancelled');
  assert (select stock_level from public.pharmacy_inventory where id = '30000000-0000-0000-0000-000000000002') = 10,
    'cancellation must restock';
  assert (select quantity_dispensed from public.prescription_items where prescription_id = '40000000-0000-0000-0000-000000000001') = 0,
    'cancellation must return prescription quantity';
  raise notice 'ok  cancellation restocks inventory';
end $$;

reset role;


-- 019: pickup fulfilment, recipients -------------------------------------------
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select set_config('request.jwt.claim.sub', '', true);

insert into public.payment_transactions (user_id, amount, status, reference, metadata) values
  ('00000000-0000-0000-0000-00000000000c', 2000, 'initiated', 'OMAB-TEST-PICKUP',
   jsonb_build_object(
     'pharmacy_id', '10000000-0000-0000-0000-00000000000a', 'delivery_fee', 0, 'fulfillment_method', 'pickup',
     'recipient', jsonb_build_object('name', 'Mama Tolu', 'phone', '08030000000'),
     'items', jsonb_build_array(jsonb_build_object('inventory_id', '30000000-0000-0000-0000-000000000001',
       'pharmacy_id', '10000000-0000-0000-0000-00000000000a', 'product_id', '20000000-0000-0000-0000-000000000001',
       'product_name', 'Test OTC', 'quantity', 2, 'unit_price', 1000)))),
  ('00000000-0000-0000-0000-00000000000c', 3000, 'initiated', 'OMAB-TEST-PICKUP-FEE',
   jsonb_build_object(
     'pharmacy_id', '10000000-0000-0000-0000-00000000000a', 'delivery_fee', 1000, 'fulfillment_method', 'pickup',
     'items', jsonb_build_array(jsonb_build_object('inventory_id', '30000000-0000-0000-0000-000000000001',
       'pharmacy_id', '10000000-0000-0000-0000-00000000000a', 'product_id', '20000000-0000-0000-0000-000000000001',
       'product_name', 'Test OTC', 'quantity', 2, 'unit_price', 1000))));

do $$
declare
  v_order public.orders%rowtype;
begin
  perform public.finalize_paid_order('OMAB-TEST-PICKUP', '{}');
  select * into v_order from public.orders where payment_ref = 'OMAB-TEST-PICKUP';
  assert v_order.fulfillment_method = 'pickup' and v_order.shipping_address is null, 'pickup order must not need an address';
  assert v_order.recipient_name = 'Mama Tolu' and v_order.recipient_phone = '08030000000', 'recipient must be stored';
  raise notice 'ok  pickup order with recipient finalised';

  begin
    perform public.finalize_paid_order('OMAB-TEST-PICKUP-FEE', '{}');
    raise exception 'FAIL: pickup order accepted a delivery fee';
  exception when raise_exception then raise notice 'ok  pickup orders cannot carry a delivery fee';
  end;
end $$;

reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);

do $$
declare
  v_id uuid := (select id from public.orders where payment_ref = 'OMAB-TEST-PICKUP');
begin
  perform public.update_order_status_and_notify(v_id, 'processing');
  begin
    perform public.update_order_status_and_notify(v_id, 'dispatched');
    raise exception 'FAIL: pickup order was dispatched';
  exception when raise_exception then raise notice 'ok  pickup orders cannot be dispatched';
  end;
  perform public.update_order_status_and_notify(v_id, 'ready_for_pickup');
  perform public.update_order_status_and_notify(v_id, 'delivered');
  assert (select status from public.orders where id = v_id) = 'delivered';
  raise notice 'ok  pickup lifecycle: processing -> ready_for_pickup -> collected';

  -- Customer notes: allowed for own customers only.
  insert into public.pharmacy_customer_notes (pharmacy_id, customer_id, is_chronic, note)
  values ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', true, 'Hypertension, monthly refill');
  raise notice 'ok  pharmacy can annotate its own customer';

  begin
    insert into public.pharmacy_customer_notes (pharmacy_id, customer_id) values ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000e');
    raise exception 'FAIL: pharmacy annotated a stranger';
  exception when insufficient_privilege then raise notice 'ok  pharmacy cannot annotate non-customers';
  end;
end $$;

reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', true);

do $$
begin
  assert (select count(*) from public.pharmacy_customer_notes) = 0, 'customers must not see pharmacy notes about them';
  raise notice 'ok  pharmacy notes are private';

  begin
    insert into public.contact_requests (name, email, topic, message) values ('Eve', 'e@x.io', 'other', 'spam spam spam');
    raise exception 'FAIL: client inserted a contact request directly';
  exception when insufficient_privilege then raise notice 'ok  contact requests are server-only writes';
  end;

  begin
    perform public.set_contact_request_status(gen_random_uuid(), 'resolved');
    raise exception 'FAIL: customer resolved a contact request';
  exception when insufficient_privilege then raise notice 'ok  only admins resolve contact requests';
  end;

  begin
    update public.profiles set terms_version = 'forged' where id = auth.uid();
    raise exception 'FAIL: customer rewrote consent record';
  exception when insufficient_privilege then raise notice 'ok  consent record is immutable to users';
  end;
end $$;

reset role;

insert into public.contact_requests (id, name, email, topic, message)
values ('50000000-0000-0000-0000-000000000001', 'Ada', 'ada@test.local', 'order', 'Where is my order please?');

insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data, created_at)
values ('00000000-0000-0000-0000-0000000000c2', 'consent@test.local', '{"full_name":"Con Sent","terms_version":"2026-12-09"}', '{}', now());

do $$
begin
  assert (select terms_version = '2026-12-09' and terms_accepted_at is not null from public.profiles where id = '00000000-0000-0000-0000-0000000000c2'),
    'sign-up must record terms consent';
  raise notice 'ok  terms consent recorded at sign-up';
end $$;

-- Admin ---------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000ad', true); -- legacy auth.uid() implementations

do $$
declare
  v_metrics jsonb := public.admin_dashboard_metrics(7);
begin
  assert jsonb_array_length(v_metrics -> 'revenue_by_month') = 12, 'metrics must cover 12 months';
  assert jsonb_array_length(v_metrics -> 'signups_by_day') = 7, 'metrics must cover requested days';
  assert (v_metrics -> 'totals' ->> 'open_contact_requests')::int = 1, 'metrics must count open contact requests';
  assert (select count(*) from public.contact_requests) = 1, 'admins must see contact requests';
  perform public.set_contact_request_status('50000000-0000-0000-0000-000000000001', 'resolved');
  assert (select resolved_by from public.contact_requests where id = '50000000-0000-0000-0000-000000000001') = auth.uid(), 'resolver must be recorded';
  perform public.set_pharmacy_status('10000000-0000-0000-0000-00000000000f', 'approved');
  assert (select count(*) from public.pharmacy_status_history where pharmacy_id = '10000000-0000-0000-0000-00000000000f' and event = 'decision') = 1, 'decisions must be recorded';
  assert (select status from public.pharmacies where id = '10000000-0000-0000-0000-00000000000f') = 'approved';
  raise notice 'ok  admin metrics and pharmacy approval';
end $$;

reset role;

-- 020: search, prescription coverage, access, erasure, product images ---------
-- State here: rx ...01 (customer c) verified by pharmacy a for 3 x Test POM, nothing dispensed;
-- c has one cancelled and one collected order. Pharmacy f was approved by the admin above.
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data, created_at) values
  ('00000000-0000-0000-0000-00000000000b', 'second@test.local', '{"full_name":"Second Rx","role":"pharmacy"}', '{}', now());
insert into public.pharmacies (id, user_id, name, license_number, address, email, status) values
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'MedPlus Ikeja', 'L-3', '12 Allen Avenue, Ikeja', 'second@test.local', 'approved'),
  ('10000000-0000-0000-0000-0000000000e0', '00000000-0000-0000-0000-00000000000e', 'Hidden Chemist', 'L-4', 'Yaba', 'evil@test.local', 'pending');
insert into public.products (id, name, generic_name, type, category) values
  ('20000000-0000-0000-0000-000000000003', 'Paracetamol 500mg', 'Paracetamol', 'otc', 'Analgesics'),
  ('20000000-0000-0000-0000-000000000004', 'Amoxicillin 500mg', 'Amoxicillin', 'pom', 'Antibiotics');
insert into public.pharmacy_inventory (id, pharmacy_id, product_id, stock_level, price) values
  ('30000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-000000000003', 50, 300),
  ('30000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000004', 50, 2000);
insert into public.prescriptions (id, customer_id, image_urls) values
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000c/b.png'),
  ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000c/c.png,00000000-0000-0000-0000-00000000000c/d.png');
insert into storage.objects (bucket_id, name) values ('prescriptions', '00000000-0000-0000-0000-00000000000c/a.png');

-- Search (anonymous visitors) ------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$
begin
  assert (select count(*) from public.search_pharmacies('medpluss')) = 1, 'misspelt pharmacy name must match';
  assert (select count(*) from public.search_pharmacies('ikja')) = 1, 'misspelt area must match';
  assert (select count(*) from public.search_pharmacies('hidden chemist')) = 0, 'unapproved pharmacies must not be searchable';
  assert (select inventory_id from public.search_inventory('paracetmol') limit 1) = '30000000-0000-0000-0000-000000000004',
    'misspelt medicine must match';
  assert (select count(*) from public.search_inventory('amoxcilin', p_type => 'otc')) = 0, 'type filter must apply';
  assert (select count(*) from public.search_inventory('medplus')) >= 1, 'pharmacy name must find its products';
  assert (select count(*) from public.search_inventory('zzzz')) = 0, 'nonsense must not match';
  raise notice 'ok  typo-tolerant search';
end $$;
reset role;

-- Second approved pharmacy: sees the queue, not other pharmacies' decisions ---
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
do $$
begin
  assert (select count(*) from public.prescriptions where id = '40000000-0000-0000-0000-000000000001') = 0,
    'a pharmacy must not see prescriptions another pharmacy verified';
  assert (select count(*) from public.prescriptions where status = 'pending') = 2, 'the pending queue must be visible';
  raise notice 'ok  prescriptions visible only when reviewing or dispensing';

  begin
    perform public.review_prescription_and_notify('40000000-0000-0000-0000-000000000001', 'rejected', 'No');
    raise exception 'FAIL: pharmacy overrode another pharmacy''s review';
  exception when insufficient_privilege then raise notice 'ok  reviews cannot be overridden by another pharmacy';
  end;

  begin
    perform public.review_prescription_and_notify('40000000-0000-0000-0000-000000000003', 'verified', '', jsonb_build_object(
      'prescriber_name', 'Dr B', 'issued_on', public.lagos_today(), 'valid_until', public.lagos_today() + 30,
      'items', jsonb_build_array(jsonb_build_object('product_id', '20000000-0000-0000-0000-000000000003', 'quantity', 1))));
    raise exception 'FAIL: OTC product recorded on a prescription';
  exception when raise_exception then raise notice 'ok  only prescription-only medicines are recorded';
  end;

  begin
    perform public.review_prescription_and_notify('40000000-0000-0000-0000-000000000003', 'verified', '', jsonb_build_object(
      'prescriber_name', 'Dr B', 'issued_on', public.lagos_today() - 400, 'valid_until', public.lagos_today() + 10,
      'items', jsonb_build_array(jsonb_build_object('product_id', '20000000-0000-0000-0000-000000000004', 'quantity', 1))));
    raise exception 'FAIL: validity longer than 12 months accepted';
  exception when raise_exception then raise notice 'ok  validity capped at 12 months';
  end;

  -- Covers 5 x Amoxicillin, verified by pharmacy b.
  perform public.review_prescription_and_notify('40000000-0000-0000-0000-000000000003', 'verified', '', jsonb_build_object(
    'prescriber_name', 'Dr B', 'issued_on', public.lagos_today(), 'valid_until', public.lagos_today() + 30,
    'items', jsonb_build_array(jsonb_build_object('product_id', '20000000-0000-0000-0000-000000000004', 'quantity', 5))));

  begin
    insert into public.prescription_items (prescription_id, product_id, quantity_approved)
    values ('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000004', 99);
    raise exception 'FAIL: client wrote prescription items';
  exception when insufficient_privilege then raise notice 'ok  prescription items are written by review only';
  end;

  assert (select count(*) from storage.objects where bucket_id = 'prescriptions') = 0,
    'pharmacies must not read prescription files directly';
  raise notice 'ok  prescription files are owner-only in storage';
end $$;
reset role;

-- Dispensing: coverage, quantities, reuse, expiry ------------------------------
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select set_config('request.jwt.claim.sub', '', true);

insert into public.payment_transactions (user_id, amount, status, reference, metadata)
select '00000000-0000-0000-0000-00000000000c', v.amount, 'initiated', v.ref,
  jsonb_build_object('pharmacy_id', '10000000-0000-0000-0000-00000000000a', 'delivery_fee', 0, 'fulfillment_method', 'pickup',
    'items', jsonb_build_array(jsonb_build_object('inventory_id', v.inv, 'pharmacy_id', '10000000-0000-0000-0000-00000000000a',
      'product_id', v.product, 'product_name', v.name, 'quantity', v.qty, 'unit_price', v.price)))
from (values
  ('OMAB-RX-TOO-MANY', '30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'Test POM', 4, 5000, 20000),
  ('OMAB-RX-EXACT',    '30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'Test POM', 3, 5000, 15000),
  ('OMAB-RX-REUSE',    '30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'Test POM', 1, 5000, 5000),
  ('OMAB-RX-OTHER',    '30000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000004', 'Amoxicillin 500mg', 2, 2000, 4000),
  ('OMAB-RX-EXPIRED',  '30000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000004', 'Amoxicillin 500mg', 1, 2000, 2000)
) as v(ref, inv, product, name, qty, price, amount);

do $$
begin
  begin
    perform public.finalize_paid_order('OMAB-RX-TOO-MANY', '{}');
    raise exception 'FAIL: dispensed more than the prescription allows';
  exception when raise_exception then
    assert sqlerrm like '%do not cover Test POM (1 more needed)%', sqlerrm;
    raise notice 'ok  quantity beyond the prescription is refused';
  end;
  assert (select count(*) from public.orders where payment_ref = 'OMAB-RX-TOO-MANY') = 0, 'refused order must roll back';

  perform public.finalize_paid_order('OMAB-RX-EXACT', '{}');
  assert (select quantity_dispensed from public.prescription_items where prescription_id = '40000000-0000-0000-0000-000000000001') = 3,
    'exact quantity must be consumed';
  assert (select count(*) from public.order_prescription_items opi join public.orders o on o.id = opi.order_id
          where o.payment_ref = 'OMAB-RX-EXACT') = 1, 'order must link the prescription line it used';

  begin
    perform public.finalize_paid_order('OMAB-RX-REUSE', '{}');
    raise exception 'FAIL: a used-up prescription was reused';
  exception when raise_exception then raise notice 'ok  used-up prescriptions cannot be reused';
  end;

  perform public.finalize_paid_order('OMAB-RX-OTHER', '{}');
  raise notice 'ok  prescription verified by one pharmacy can be dispensed by another';

  update public.prescriptions set issued_on = public.lagos_today() - 60, valid_until = public.lagos_today() - 1
  where id = '40000000-0000-0000-0000-000000000003';
  begin
    perform public.finalize_paid_order('OMAB-RX-EXPIRED', '{}');
    raise exception 'FAIL: expired prescription dispensed';
  exception when raise_exception then raise notice 'ok  expired prescriptions are refused';
  end;
end $$;
reset role;

-- Pharmacy a dispensed rx ...03 (verified by b): it may now see it. --------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
do $$
begin
  assert (select count(*) from public.prescriptions where id = '40000000-0000-0000-0000-000000000003') = 1,
    'the dispensing pharmacy must see the prescription behind its order';
  assert (select count(*) from public.prescription_items where prescription_id = '40000000-0000-0000-0000-000000000003') = 1,
    'the dispensing pharmacy must see what the prescription covers';
  raise notice 'ok  dispensing pharmacy can check the prescription';

  begin
    perform public.review_prescription_and_notify('40000000-0000-0000-0000-000000000001', 'rejected', 'Changed my mind');
    raise exception 'FAIL: dispensed prescription was changed';
  exception when raise_exception then raise notice 'ok  dispensed prescriptions are locked';
  end;

  begin
    insert into public.prescription_access_log (prescription_id, action) values ('40000000-0000-0000-0000-000000000001', 'view_files');
    raise exception 'FAIL: client wrote the access log';
  exception when insufficient_privilege then raise notice 'ok  access log is server-written';
  end;

  -- Product images: only own uploads, only when missing.
  begin
    perform public.set_missing_product_image('20000000-0000-0000-0000-000000000003',
      'https://x.supabase.co/storage/v1/object/public/product-images/00000000-0000-0000-0000-00000000000b/p.png');
    raise exception 'FAIL: pharmacy attached another account''s upload';
  exception when invalid_parameter_value then raise notice 'ok  product images must be own uploads';
  end;
  perform public.set_missing_product_image('20000000-0000-0000-0000-000000000003',
    'https://x.supabase.co/storage/v1/object/public/product-images/00000000-0000-0000-0000-00000000000a/p.png');
  perform public.set_missing_product_image('20000000-0000-0000-0000-000000000003',
    'https://x.supabase.co/storage/v1/object/public/product-images/00000000-0000-0000-0000-00000000000a/other.png');
  assert (select image_url from public.products where id = '20000000-0000-0000-0000-000000000003') like '%/p.png',
    'an existing image must not be replaced';
  raise notice 'ok  pharmacies fill missing product images only';
end $$;
reset role;

-- Customer: sees the access history of their own prescriptions; cannot erase directly.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', true);
do $$
begin
  assert (select count(*) from public.prescription_access_log where action = 'review') >= 2, 'customer must see reviews of own prescriptions';
  assert (select count(*) from storage.objects where bucket_id = 'prescriptions') = 1, 'owners must read their own files';
  begin
    perform public.erase_customer_account(auth.uid());
    raise exception 'FAIL: client called erase_customer_account';
  exception when insufficient_privilege then raise notice 'ok  erasure runs only on the server';
  end;
end $$;
reset role;

-- Erasure ------------------------------------------------------------------------
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select set_config('request.jwt.claim.sub', '', true);

insert into public.prescriptions (id, customer_id, image_urls)
values ('40000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000e/x.png');

do $$
declare
  v_result jsonb;
begin
  begin
    perform public.erase_customer_account('00000000-0000-0000-0000-00000000000a');
    raise exception 'FAIL: pharmacy account erased itself';
  exception when insufficient_privilege then raise notice 'ok  only customer accounts self-erase';
  end;

  begin
    perform public.erase_customer_account('00000000-0000-0000-0000-00000000000c');
    raise exception 'FAIL: erased an account with orders in progress';
  exception when raise_exception then raise notice 'ok  erasure waits for orders in progress';
  end;

  -- No orders: everything goes.
  v_result := public.erase_customer_account('00000000-0000-0000-0000-00000000000e');
  assert (v_result ->> 'hard_delete')::boolean, 'an account with no records must be fully deletable';
  assert v_result -> 'storage_paths' -> 'prescriptions' = '["00000000-0000-0000-0000-00000000000e/x.png"]'::jsonb, v_result::text;
  assert not exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-00000000000e'), 'profile must be deleted';

  -- With orders: personal data goes, dispensing and payment records stay.
  update public.orders set status = 'delivered' where customer_id = '00000000-0000-0000-0000-00000000000c' and status <> 'cancelled';
  v_result := public.erase_customer_account('00000000-0000-0000-0000-00000000000c');
  assert not (v_result ->> 'hard_delete')::boolean, 'accounts with orders must be soft-deleted';
  assert v_result -> 'storage_paths' -> 'prescriptions' = '["00000000-0000-0000-0000-00000000000c/b.png"]'::jsonb, v_result::text;
  assert (select full_name is null and email is null and deleted_at is not null from public.profiles
          where id = '00000000-0000-0000-0000-00000000000c'), 'profile must be anonymised';
  assert (select count(*) from public.prescriptions where customer_id = '00000000-0000-0000-0000-00000000000c') = 2,
    'dispensed prescriptions must be kept';
  assert not exists (select 1 from public.orders where customer_id = '00000000-0000-0000-0000-00000000000c'
                     and (recipient_name is not null or shipping_address not like 'Removed%')
                     and fulfillment_method = 'delivery'), 'order addresses must be removed';
  assert not exists (select 1 from public.orders where customer_id = '00000000-0000-0000-0000-00000000000c' and recipient_phone is not null),
    'recipients must be removed';
  assert not exists (select 1 from public.notifications where user_id = '00000000-0000-0000-0000-00000000000c'), 'notifications must go';
  assert not exists (select 1 from public.payment_transactions where user_id = '00000000-0000-0000-0000-00000000000c'
                     and (status <> 'success' or metadata ? 'shipping_address' or metadata ? 'recipient')), 'payment snapshots must be scrubbed';
  raise notice 'ok  customer erasure keeps only required records';
end $$;
reset role;

-- 021: pharmacy decisions, reasons and applying again ----------------------------
-- Pharmacy f (owner ...0f) was approved by the admin above.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000ad', true);
do $$
declare
  v_ph public.pharmacies%rowtype;
begin
  begin
    perform public.set_pharmacy_status('10000000-0000-0000-0000-00000000000f', 'rejected', 'bad');
    raise exception 'FAIL: rejected without a meaningful reason';
  exception when raise_exception then raise notice 'ok  rejection requires a reason';
  end;

  v_ph := public.set_pharmacy_status('10000000-0000-0000-0000-00000000000f', 'rejected', 'Licence number does not match the PCN register.');
  assert v_ph.status = 'rejected' and v_ph.rejection_reason like 'Licence number%' and v_ph.rejected_at is not null, 'rejection must be recorded';
  assert (select reason from public.pharmacy_status_history where pharmacy_id = v_ph.id order by id desc limit 1) like 'Licence number%',
    'history must keep the reason';

  begin
    perform public.set_pharmacy_status('10000000-0000-0000-0000-00000000000f', 'rejected', 'Same again, twice over.');
    raise exception 'FAIL: repeated the same decision';
  exception when raise_exception then raise notice 'ok  decisions are recorded with reasons';
  end;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000f', true);
do $$
begin
  assert (select rejection_reason from public.pharmacies where user_id = auth.uid()) like 'Licence number%', 'owner must read the reason';
  assert exists (select 1 from public.notifications where title = 'Pharmacy approval withdrawn' and message like '%PCN register%'),
    'the owner must be told why';
  assert (select count(*) from public.pharmacy_status_history) >= 2, 'owner must read own history';
  begin
    update public.pharmacies set rejection_reason = null, rejected_at = null where user_id = auth.uid();
    raise exception 'FAIL: owner erased the rejection';
  exception when insufficient_privilege then raise notice 'ok  owner cannot alter the review record';
  end;
  begin
    update public.pharmacies set admins_notified_at = case when admins_notified_at is null then now() end where user_id = auth.uid();
    raise exception 'FAIL: owner changed the admin alert marker';
  exception when insufficient_privilege then raise notice 'ok  owner cannot set or reset the admin alert marker';
  end;
  begin
    perform public.resubmit_pharmacy_application('10000000-0000-0000-0000-00000000000f', '{}', 'x');
    raise exception 'FAIL: client resubmitted directly';
  exception when insufficient_privilege then raise notice 'ok  resubmission runs only on the server';
  end;
end $$;
reset role;

set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select set_config('request.jwt.claim.sub', '', true);
do $$
declare
  v_details jsonb := '{"name":"Pending Pharmacy","license_number":"PCN-9","address":"2 New Road, Yaba","phone":"08030000001"}';
  v_ph public.pharmacies%rowtype;
begin
  begin
    perform public.resubmit_pharmacy_application('10000000-0000-0000-0000-00000000000f', v_details, 'f/new.pdf');
    raise exception 'FAIL: reapplied inside 48 hours';
  exception when raise_exception then
    assert sqlerrm like 'You can apply again from%', sqlerrm;
    raise notice 'ok  48-hour wait before applying again';
  end;

  update public.pharmacies set rejected_at = now() - interval '49 hours' where id = '10000000-0000-0000-0000-00000000000f';
  v_ph := public.resubmit_pharmacy_application('10000000-0000-0000-0000-00000000000f', v_details, 'f/new.pdf');
  assert v_ph.status = 'pending' and v_ph.license_number = 'PCN-9' and v_ph.documents_url = 'f/new.pdf'
     and v_ph.submission_count = 2 and v_ph.rejection_reason is null, 'resubmission must reset the application';
  assert (select event from public.pharmacy_status_history where pharmacy_id = v_ph.id order by id desc limit 1) = 'resubmitted';

  begin
    perform public.resubmit_pharmacy_application('10000000-0000-0000-0000-00000000000f', v_details, 'f/new.pdf');
    raise exception 'FAIL: resubmitted a pending application';
  exception when raise_exception then raise notice 'ok  rejected pharmacies can apply again with new details';
  end;
end $$;
reset role;

rollback;
