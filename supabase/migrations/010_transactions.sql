-- 010_transactions.sql
-- Tracking all payment attempts for robustness and audit trails

create table if not exists payment_transactions (
    id uuid default gen_random_uuid() primary key,
    user_id uuid references auth.users(id) on delete cascade not null,
    order_id uuid, -- Can be null if order is created AFTER payment success
    amount decimal(12, 2) not null,
    currency text default 'NGN',
    status text not null, -- 'initiated', 'success', 'failed', 'abandoned'
    reference text unique not null,
    metadata jsonb,
    gateway_response jsonb,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS Policies
alter table payment_transactions enable row level security;

create policy "Users can view their own transactions"
    on payment_transactions for select
    using (auth.uid() = user_id);

-- Only service role or system should insert/update usually, but for this demo 
-- we allow authenticated users to initiate their own transaction records.
create policy "Users can initiate their own transactions"
    on payment_transactions for insert
    with check (auth.uid() = user_id);

create policy "Users can update their own transactions"
    on payment_transactions for update
    using (auth.uid() = user_id);
