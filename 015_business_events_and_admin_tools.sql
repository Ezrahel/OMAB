-- 015_business_events_and_admin_tools.sql
-- Moves privileged business events into security-definer functions.

create or replace function public.confirm_user_email(user_email text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  update auth.users
  set email_confirmed_at = coalesce(email_confirmed_at, now()),
      confirmed_at = coalesce(confirmed_at, now())
  where email = user_email;
end;
$$;

grant execute on function public.confirm_user_email(text) to authenticated;

create or replace function public.notify_new_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order orders%rowtype;
  v_pharmacy_user_id uuid;
begin
  select *
  into v_order
  from orders
  where id = p_order_id;

  if not found then
    raise exception 'Order not found';
  end if;

  if auth.uid() <> v_order.customer_id then
    raise exception 'Only the ordering customer can trigger this notification';
  end if;

  select user_id
  into v_pharmacy_user_id
  from pharmacies
  where id = v_order.pharmacy_id;

  if v_pharmacy_user_id is null then
    raise exception 'Pharmacy owner not found';
  end if;

  insert into notifications (user_id, title, message, type, link, read)
  values (
    v_pharmacy_user_id,
    'New Order Received',
    format('Order #%s has been placed and paid for.', upper(left(v_order.id::text, 8))),
    'order',
    '/pharmacy/orders',
    false
  );
end;
$$;

grant execute on function public.notify_new_order(uuid) to authenticated;

create or replace function public.update_order_status_and_notify(
  p_order_id uuid,
  p_new_status text
)
returns orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order orders%rowtype;
begin
  if p_new_status not in ('pending', 'processing', 'dispatched', 'delivered', 'cancelled') then
    raise exception 'Invalid order status';
  end if;

  select *
  into v_order
  from orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Order not found';
  end if;

  if not exists (
    select 1
    from pharmacies
    where pharmacies.id = v_order.pharmacy_id
      and pharmacies.user_id = auth.uid()
  ) and not exists (
    select 1
    from profiles
    where profiles.id = auth.uid()
      and profiles.role = 'admin'
  ) then
    raise exception 'You are not allowed to update this order';
  end if;

  update orders
  set status = p_new_status
  where id = p_order_id
  returning * into v_order;

  insert into notifications (user_id, title, message, type, link, read)
  values (
    v_order.customer_id,
    'Order Status Updated',
    format('Your order #%s is now %s.', upper(left(v_order.id::text, 8)), p_new_status),
    'order',
    '/customer/orders',
    false
  );

  return v_order;
end;
$$;

grant execute on function public.update_order_status_and_notify(uuid, text) to authenticated;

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
declare
  v_prescription prescriptions%rowtype;
  v_customer_email text;
  v_customer_full_name text;
begin
  if p_status not in ('verified', 'rejected') then
    raise exception 'Invalid prescription status';
  end if;

  if not exists (
    select 1
    from pharmacies
    where pharmacies.user_id = auth.uid()
      and pharmacies.status = 'approved'
  ) and not exists (
    select 1
    from profiles
    where profiles.id = auth.uid()
      and profiles.role = 'admin'
  ) then
    raise exception 'You are not allowed to review prescriptions';
  end if;

  update prescriptions
  set status = p_status,
      pharmacist_notes = coalesce(p_pharmacist_notes, ''),
      verified_by = auth.uid()
  where id = p_prescription_id
  returning * into v_prescription;

  if not found then
    raise exception 'Prescription not found';
  end if;

  select email, full_name
  into v_customer_email, v_customer_full_name
  from profiles
  where id = v_prescription.customer_id;

  insert into notifications (user_id, title, message, type, link, read)
  values (
    v_prescription.customer_id,
    case when p_status = 'verified' then 'Prescription Verified' else 'Prescription Rejected' end,
    case
      when p_status = 'verified' then 'Your prescription has been approved by the pharmacist.'
      else format('Your prescription was rejected. Note: %s', coalesce(nullif(p_pharmacist_notes, ''), 'Please contact the pharmacy for details.'))
    end,
    'prescription',
    '/customer/prescriptions',
    false
  );

  return query
  select
    v_prescription.id,
    v_prescription.customer_id,
    v_customer_email,
    v_customer_full_name,
    v_prescription.status,
    coalesce(v_prescription.pharmacist_notes, '');
end;
$$;

grant execute on function public.review_prescription_and_notify(uuid, text, text) to authenticated;
