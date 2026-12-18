-- 021_pharmacy_review_outcomes.sql
--
--   1. Every pharmacy status decision is recorded (who, when, why) in pharmacy_status_history.
--   2. Rejections (including revoking an approval) carry a reason the pharmacy can read.
--   3. A rejected pharmacy may correct its details and documents and apply again,
--      48 hours after the rejection (resubmit_pharmacy_application).
--
-- Emails for each outcome are sent by the server (POST /api/admin/pharmacies/:id/status),
-- which is why status changes now go through it. Idempotent; depends on 018.

begin;

alter table public.pharmacies add column if not exists rejection_reason text;
alter table public.pharmacies add column if not exists rejected_at timestamptz;
alter table public.pharmacies add column if not exists reviewed_at timestamptz;
alter table public.pharmacies add column if not exists reviewed_by uuid references public.profiles (id) on delete set null;
alter table public.pharmacies add column if not exists submission_count integer not null default 1;
alter table public.pharmacies add column if not exists submitted_at timestamptz;

update public.pharmacies set submitted_at = created_at where submitted_at is null;
alter table public.pharmacies alter column submitted_at set default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'pharmacies_rejection_reason_check') then
    alter table public.pharmacies add constraint pharmacies_rejection_reason_check
      check (rejection_reason is null or char_length(rejection_reason) between 10 and 2000);
  end if;
end $$;

-- The owner may edit name/address/phone, never the review record.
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
     or new.documents_url is distinct from old.documents_url
     or new.rejection_reason is distinct from old.rejection_reason
     or new.rejected_at is distinct from old.rejected_at
     or new.reviewed_at is distinct from old.reviewed_at
     or new.reviewed_by is distinct from old.reviewed_by
     or new.submission_count is distinct from old.submission_count
     or new.submitted_at is distinct from old.submitted_at then
    raise exception using errcode = '42501', message = 'Only an administrator can change these pharmacy fields.';
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- History
-- ---------------------------------------------------------------------------

create table if not exists public.pharmacy_status_history (
  id bigint generated always as identity primary key,
  pharmacy_id uuid not null references public.pharmacies (id) on delete cascade,
  status text not null check (status in ('pending', 'approved', 'rejected')),
  reason text,
  actor_id uuid references public.profiles (id) on delete set null,
  event text not null check (event in ('submitted', 'resubmitted', 'decision')),
  created_at timestamptz not null default now()
);

create index if not exists pharmacy_status_history_idx on public.pharmacy_status_history (pharmacy_id, created_at desc);

-- Existing pharmacies start their history with their original application.
insert into public.pharmacy_status_history (pharmacy_id, status, event, created_at)
select p.id, 'pending', 'submitted', p.created_at
from public.pharmacies p
where not exists (select 1 from public.pharmacy_status_history h where h.pharmacy_id = p.id);

alter table public.pharmacy_status_history enable row level security;

drop policy if exists pharmacy_status_history_select on public.pharmacy_status_history;
create policy pharmacy_status_history_select on public.pharmacy_status_history for select to authenticated
  using (public.is_admin() or public.owns_pharmacy(pharmacy_id));

revoke insert, update, delete on public.pharmacy_status_history from anon, authenticated;
grant select on public.pharmacy_status_history to authenticated;

-- New applications are recorded too (registration inserts with the service role).
create or replace function public.record_pharmacy_submission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.pharmacy_status_history (pharmacy_id, status, event)
  values (new.id, new.status, 'submitted');
  return new;
end;
$$;

drop trigger if exists pharmacies_record_submission on public.pharmacies;
create trigger pharmacies_record_submission
  after insert on public.pharmacies
  for each row execute function public.record_pharmacy_submission();

-- ---------------------------------------------------------------------------
-- Decisions
-- ---------------------------------------------------------------------------

drop function if exists public.set_pharmacy_status(uuid, text);

-- Admin decision. Rejecting (or revoking an approval) requires a reason the pharmacy will see.
create or replace function public.set_pharmacy_status(p_pharmacy_id uuid, p_status text, p_reason text default null)
returns public.pharmacies
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pharmacy public.pharmacies%rowtype;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
  v_previous text;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Only administrators can change pharmacy status.';
  end if;

  if p_status not in ('pending', 'approved', 'rejected') then
    raise exception using errcode = '22023', message = 'Invalid pharmacy status.';
  end if;

  if p_status = 'rejected' and (v_reason is null or char_length(v_reason) < 10) then
    raise exception 'Give the pharmacy a reason (at least 10 characters) so they know what to fix.';
  end if;
  if char_length(coalesce(v_reason, '')) > 2000 then
    raise exception 'The reason must be 2000 characters or fewer.';
  end if;

  select status into v_previous from public.pharmacies where id = p_pharmacy_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Pharmacy not found.';
  end if;
  if v_previous = p_status then
    raise exception 'This pharmacy is already %.', p_status;
  end if;

  update public.pharmacies
  set status = p_status,
      rejection_reason = case when p_status = 'rejected' then v_reason end,
      rejected_at = case when p_status = 'rejected' then now() end,
      reviewed_at = now(),
      reviewed_by = auth.uid()
  where id = p_pharmacy_id
  returning * into v_pharmacy;

  insert into public.pharmacy_status_history (pharmacy_id, status, reason, actor_id, event)
  values (v_pharmacy.id, p_status, case when p_status = 'rejected' then v_reason end, auth.uid(), 'decision');

  insert into public.notifications (user_id, title, message, type, link, read)
  values (
    v_pharmacy.user_id,
    case p_status
      when 'approved' then 'Pharmacy approved'
      when 'rejected' then case when v_previous = 'approved' then 'Pharmacy approval withdrawn' else 'Application not approved' end
      else 'Application under review'
    end,
    case p_status
      when 'approved' then 'Your pharmacy has been approved. You can now list inventory and receive orders.'
      when 'rejected' then format('Reason: %s You can update your application and apply again after %s.',
                                  v_reason, to_char((v_pharmacy.rejected_at + interval '48 hours') at time zone 'Africa/Lagos', 'FMDD Mon YYYY, HH24:MI'))
      else 'Your pharmacy application is being reviewed again.'
    end,
    'system', '/pharmacy', false
  );

  return v_pharmacy;
end;
$$;

revoke all on function public.set_pharmacy_status(uuid, text, text) from public, anon;
grant execute on function public.set_pharmacy_status(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Applying again
-- ---------------------------------------------------------------------------

-- Called by the server after it has checked the caller owns the pharmacy and that the new
-- documents exist in storage. The 48-hour wait is enforced here.
create or replace function public.resubmit_pharmacy_application(p_pharmacy_id uuid, p_details jsonb, p_documents text)
returns public.pharmacies
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pharmacy public.pharmacies%rowtype;
  v_name text := nullif(trim(p_details ->> 'name'), '');
  v_license text := nullif(trim(p_details ->> 'license_number'), '');
  v_address text := nullif(trim(p_details ->> 'address'), '');
  v_phone text := nullif(trim(p_details ->> 'phone'), '');
begin
  select * into v_pharmacy from public.pharmacies where id = p_pharmacy_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Pharmacy not found.';
  end if;

  if v_pharmacy.status <> 'rejected' then
    raise exception 'Only a rejected application can be submitted again.';
  end if;
  if v_pharmacy.rejected_at is not null and v_pharmacy.rejected_at + interval '48 hours' > now() then
    raise exception 'You can apply again from %.',
      to_char((v_pharmacy.rejected_at + interval '48 hours') at time zone 'Africa/Lagos', 'FMDD Mon YYYY, HH24:MI');
  end if;

  if v_name is null or char_length(v_name) not between 2 and 160 then raise exception 'Pharmacy name is required.'; end if;
  if v_license is null or char_length(v_license) > 80 then raise exception 'Licence number is required.'; end if;
  if v_address is null or char_length(v_address) not between 5 and 500 then raise exception 'Address is required.'; end if;
  if v_phone is null or char_length(v_phone) not between 7 and 30 then raise exception 'Phone number is required.'; end if;
  if nullif(trim(coalesce(p_documents, '')), '') is null then raise exception 'Upload your documents.'; end if;

  update public.pharmacies
  set name = v_name,
      license_number = v_license,
      address = v_address,
      phone = v_phone,
      documents_url = p_documents,
      status = 'pending',
      rejection_reason = null,
      rejected_at = null,
      submission_count = submission_count + 1,
      submitted_at = now()
  where id = p_pharmacy_id
  returning * into v_pharmacy;

  insert into public.pharmacy_status_history (pharmacy_id, status, event, actor_id)
  values (v_pharmacy.id, 'pending', 'resubmitted', v_pharmacy.user_id);

  return v_pharmacy;
end;
$$;

revoke all on function public.resubmit_pharmacy_application(uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.resubmit_pharmacy_application(uuid, jsonb, text) to service_role;

commit;
