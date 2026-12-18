-- 022_pharmacy_submission_alerts.sql
--
-- Admins are emailed about a new pharmacy application once the applicant has finished
-- submitting it (every document uploaded), not when the account is created.
-- admins_notified_at records that the alert went out, so it is sent exactly once.
-- Idempotent; depends on 021.

begin;

alter table public.pharmacies add column if not exists admins_notified_at timestamptz;

-- Applications that existed before this migration were already visible to admins.
update public.pharmacies set admins_notified_at = coalesce(submitted_at, created_at)
where admins_notified_at is null;

-- The owner may edit name/address/phone, never the review record or the alert marker.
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
     or new.submitted_at is distinct from old.submitted_at
     or new.admins_notified_at is distinct from old.admins_notified_at then
    raise exception using errcode = '42501', message = 'Only an administrator can change these pharmacy fields.';
  end if;

  return new;
end;
$$;

commit;
