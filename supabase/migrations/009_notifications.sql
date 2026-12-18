-- 009_notifications.sql
-- Create notifications table for real-time alerts

create table if not exists notifications (
    id uuid default gen_random_uuid() primary key,
    user_id uuid references auth.users(id) on delete cascade not null,
    title text not null,
    message text not null,
    type text not null, -- 'order', 'prescription', 'promo', 'system'
    read boolean default false,
    link text, -- optional link to navigate to
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS Policies
alter table notifications enable row level security;

create policy "Users can view their own notifications"
    on notifications for select
    using (auth.uid() = user_id);

create policy "Users can update their own notifications (mark as read)"
    on notifications for update
    using (auth.uid() = user_id);

-- Enable Realtime for notifications
alter publication supabase_realtime add table notifications;
