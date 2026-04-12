-- 011_fortify_payments.sql
-- Fortifying the orders table with unique payment references to prevent double-charging/duplicate orders.

-- 1. Add payment_ref to orders if not exists
do $$ 
begin
    if not exists (select 1 from information_schema.columns where table_name='orders' and column_name='payment_ref') then
        alter table orders add column payment_ref text;
    end if;
end $$;

-- 2. Add unique constraint to payment_ref to prevent duplicate orders for the same transaction
alter table orders drop constraint if exists orders_payment_ref_key;
alter table orders add constraint orders_payment_ref_key unique (payment_ref);

-- 3. Prevent accidental deletion of successful transactions
create or replace function protect_successful_transactions()
returns trigger as $$
begin
    if (old.status = 'success') then
        raise exception 'Cannot delete a successful transaction record for audit integrity.';
    end if;
    return old;
end;
$$ language plpgsql;

drop trigger if exists before_delete_transaction on payment_transactions;
create trigger before_delete_transaction
    before delete on payment_transactions
    for each row execute procedure protect_successful_transactions();
