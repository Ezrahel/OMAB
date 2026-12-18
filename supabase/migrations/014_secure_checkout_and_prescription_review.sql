-- 014_secure_checkout_and_prescription_review.sql
-- Hardens checkout finalization and unlocks controlled pharmacy prescription review.

alter table if exists prescriptions add column if not exists pharmacist_notes text;

drop policy if exists "Users manage own prescriptions" on prescriptions;

create policy "Customers manage own prescriptions"
  on prescriptions for all
  using (auth.uid() = customer_id)
  with check (auth.uid() = customer_id);

create policy "Approved pharmacies can review prescriptions"
  on prescriptions for select
  using (
    exists (
      select 1
      from pharmacies
      where pharmacies.user_id = auth.uid()
        and pharmacies.status = 'approved'
    )
    or exists (
      select 1
      from profiles
      where profiles.id = auth.uid()
        and profiles.role = 'admin'
    )
  );

create policy "Approved pharmacies can update prescriptions"
  on prescriptions for update
  using (
    exists (
      select 1
      from pharmacies
      where pharmacies.user_id = auth.uid()
        and pharmacies.status = 'approved'
    )
    or exists (
      select 1
      from profiles
      where profiles.id = auth.uid()
        and profiles.role = 'admin'
    )
  )
  with check (
    exists (
      select 1
      from pharmacies
      where pharmacies.user_id = auth.uid()
        and pharmacies.status = 'approved'
    )
    or exists (
      select 1
      from profiles
      where profiles.id = auth.uid()
        and profiles.role = 'admin'
    )
  );

drop policy if exists "Approved pharmacies can view prescription files" on storage.objects;
create policy "Approved pharmacies can view prescription files"
  on storage.objects for select
  using (
    bucket_id = 'prescriptions'
    and exists (
      select 1
      from pharmacies
      where pharmacies.user_id = auth.uid()
        and pharmacies.status = 'approved'
    )
  );

create or replace function public.finalize_paid_order(
  p_reference text,
  p_shipping_address text
)
returns table (order_id uuid, payment_status text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx payment_transactions%rowtype;
  v_existing_order orders%rowtype;
  v_item jsonb;
  v_inventory pharmacy_inventory%rowtype;
  v_pharmacy_id uuid;
  v_subtotal numeric(12, 2) := 0;
  v_delivery_fee numeric(12, 2) := 0;
  v_total numeric(12, 2) := 0;
  v_order_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if coalesce(trim(p_shipping_address), '') = '' then
    raise exception 'Shipping address is required';
  end if;

  select *
  into v_tx
  from payment_transactions
  where reference = p_reference
    and user_id = auth.uid()
  for update;

  if not found then
    raise exception 'Payment transaction not found';
  end if;

  select *
  into v_existing_order
  from orders
  where payment_ref = p_reference;

  if found then
    return query
    select v_existing_order.id, v_existing_order.payment_status;
    return;
  end if;

  if jsonb_typeof(v_tx.metadata->'items') <> 'array' or jsonb_array_length(v_tx.metadata->'items') = 0 then
    raise exception 'Checkout snapshot is missing';
  end if;

  v_delivery_fee := coalesce((v_tx.metadata->>'delivery_fee')::numeric, 0);

  for v_item in
    select value
    from jsonb_array_elements(v_tx.metadata->'items')
  loop
    if v_pharmacy_id is null then
      v_pharmacy_id := (v_item->>'pharmacy_id')::uuid;
    elsif v_pharmacy_id <> (v_item->>'pharmacy_id')::uuid then
      raise exception 'Mixed-pharmacy checkout is not supported';
    end if;

    select *
    into v_inventory
    from pharmacy_inventory
    where id = (v_item->>'inventory_id')::uuid
      and pharmacy_id = (v_item->>'pharmacy_id')::uuid
      and product_id = (v_item->>'product_id')::uuid
    for update;

    if not found then
      raise exception 'Inventory item no longer exists';
    end if;

    if not coalesce(v_inventory.is_available, true) then
      raise exception 'One or more items are no longer available';
    end if;

    if v_inventory.stock_level < (v_item->>'quantity')::int then
      raise exception 'Insufficient stock for one or more items';
    end if;

    v_subtotal := v_subtotal + (((v_item->>'unit_price')::numeric) * ((v_item->>'quantity')::int));
  end loop;

  v_total := v_subtotal + v_delivery_fee;

  if round(v_total, 2) <> round(coalesce(v_tx.amount, 0), 2) then
    raise exception 'Payment amount mismatch';
  end if;

  insert into orders (
    customer_id,
    pharmacy_id,
    total_amount,
    shipping_address,
    status,
    payment_status,
    payment_ref
  )
  values (
    auth.uid(),
    v_pharmacy_id,
    v_total,
    trim(p_shipping_address),
    'pending',
    'paid',
    p_reference
  )
  returning id into v_order_id;

  for v_item in
    select value
    from jsonb_array_elements(v_tx.metadata->'items')
  loop
    insert into order_items (
      order_id,
      product_id,
      quantity,
      unit_price
    )
    values (
      v_order_id,
      (v_item->>'product_id')::uuid,
      (v_item->>'quantity')::int,
      (v_item->>'unit_price')::numeric
    );

    update pharmacy_inventory
    set stock_level = stock_level - ((v_item->>'quantity')::int),
        updated_at = timezone('utc'::text, now())
    where id = (v_item->>'inventory_id')::uuid;
  end loop;

  update payment_transactions
  set order_id = v_order_id,
      status = 'success'
  where id = v_tx.id;

  return query
  select v_order_id, 'paid'::text;
end;
$$;

grant execute on function public.finalize_paid_order(text, text) to authenticated;
