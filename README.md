# OMAB Pharma

A pharmacy marketplace connecting customers with verified pharmacies in Nigeria.
Customers browse and buy medicines (including wholesale quantities), upload prescriptions for
prescription-only medicines (POM), and pay through Paystack. Pharmacies manage inventory,
process orders and review prescriptions once an admin has approved them.

## Architecture

```
React SPA (Vite) ──reads──▶ Supabase (Postgres + RLS, Auth, Storage)
      │                              ▲
      └──writes business state──▶ Express API (server/) ──service role──┘
                                     │
                                     └──▶ Paystack (verify + webhook), Resend (email)
```

- **Browser** reads data directly from Supabase. Row Level Security decides what each user can see.
- **Server** (`server/`) owns everything that touches money or trust: pricing, checkout, payment
  verification, order creation, registration and role changes.
- **Database functions** (`supabase/migrations/018`–`022`) handle multi-step operations
  atomically: finalising a paid order, order status changes, prescription review, pharmacy
  approval, account erasure, search and admin metrics.
- **`shared/`** holds code imported by both the browser and the server (pricing rules,
  password and document validation, the order lifecycle) so the two cannot drift apart.

| Path | Purpose |
|---|---|
| `src/` | React app (pages per role: `customer/`, `pharmacy/`, `admin/`) |
| `server/` | Express API: `config`, `lib/` (HTTP + Supabase clients), `middleware/`, `services/`, `routes/` |
| `shared/` | Isomorphic pricing and validation |
| `supabase/migrations/` | Ordered SQL migrations (apply in filename order; 003–005 were never used, so the gap is expected) |
| `supabase/seed.sql` | Optional demo catalogue |
| `supabase/tests/` | Database security regression tests |
| `tests/` | Node test suite (unit + HTTP) |

### Roles and access

| Role | Can |
|---|---|
| Customer | Browse approved pharmacies, buy, upload prescriptions, see own orders |
| Pharmacy | After admin approval: manage own inventory and wholesale tiers, process its orders, review prescriptions |
| Admin | Approve pharmacies, manage catalogue, see all orders and users |
| Super admin | Admin + create admins, grant or revoke admin access |

Roles cannot be self-assigned. Sign-up metadata can only produce `customer` or `pharmacy`.
Admins are created by the server with `app_metadata.role = 'admin'`. Database triggers block
changes to privileged columns (`role`, `is_superadmin`, pharmacy `status`, …) unless they come
from the server.

### Checkout flow

1. `POST /api/checkout-session`: the server prices the bag from the database (including wholesale
   tiers), checks stock and prescription requirements, and records a `payment_transactions` row
   holding the delivery address and a snapshot of the line items.
2. The browser opens Paystack for the server-quoted amount and reference.
3. `POST /api/finalize-order` (browser) **or** `POST /api/webhooks/paystack` (Paystack) verifies
   the transaction with Paystack: status, NGN currency and the exact amount in kobo. It then calls
   `finalize_paid_order`, which only the service role can execute. That function locks the
   transaction row, re-checks stock and the prescription, creates the order, decrements stock and
   sends notifications. It is idempotent per reference, so the browser callback and the webhook
   can both run safely.
4. If a payment succeeds but the order can't be fulfilled (for example, stock ran out), the
   transaction is marked `requires_attention`. The admin dashboard shows it for refund or follow-up.

### Search

Searching for medicines or pharmacies (two or more characters) uses typo-tolerant matching on the
database (`pg_trgm`, migration 020): "paracetmol" finds Paracetamol and "medpluss ikja" finds
MedPlus in Ikeja. Results come from every approved pharmacy, best matches first.

- `search_inventory`: in-stock offers matched on medicine, generic and brand name, pharmacy, category and conditions.
- `search_pharmacies`: approved pharmacies by name or area.
- `search_products`: the catalogue, for the pharmacist's prescription form.

Each item is scored from 0 to 1. Text that starts with or contains the search scores highest,
otherwise trigram similarity applies. Results below 0.35 are dropped; tune that threshold in the
functions if results feel too loose or too strict.

### Prescriptions

A verified prescription covers **specific medicines and quantities**, until a **valid-until date**
(at most 12 months after it was written), and records the **prescriber** (name, optional MDCN or
licence number, and facility).

- The pharmacist records all of this when verifying (`review_prescription_and_notify`).
- At checkout, each prescription-only line must be covered by unexpired, unused quantity. The
  server checks before payment. `finalize_paid_order` checks again, uses up the quantity (earliest
  expiry first) and links it to the order in `order_prescription_items`, so the same prescription
  can't be reused beyond what it allows.
- Cancelling an order returns the quantity it used.
- A prescription that has been dispensed against an order can no longer be changed. A pharmacy
  cannot override another pharmacy's review.
- Prescriptions verified before migration 020 are sent back to the review queue, and their
  customers are notified.

**Who can see a prescription:** the customer and admins. Approved pharmacies see the pending
queue, prescriptions they reviewed, and prescriptions dispensed through their own orders. Files are
never read straight from storage by pharmacies or admins: `GET /api/prescriptions/:id/files`
checks access, writes `prescription_access_log` and returns links that expire after 10 minutes.

### Your data (NDPA)

- **Download:** `GET /api/account/export` returns a JSON copy of the profile, orders,
  prescriptions (with their access log), payments, notifications and contact messages. It's under
  Settings → Your data.
- **Delete:** `POST /api/account/delete` (customers only; needs the password and the word
  `DELETE`). `erase_customer_account` deletes the profile details, prescriptions never dispensed
  (and their files), notifications, unpaid checkouts, contact messages and pharmacies' notes about
  the customer. Completed orders, successful payments and dispensed prescriptions are kept without
  name, contact details or addresses. The sign-in is then removed: deleted outright when nothing
  references it, otherwise soft-deleted.
- Pharmacy and admin accounts are closed by the team, because their records must be handed over.

### Rate limiting

Every API route is rate-limited (`server/middleware/rateLimit.js`). The general limit is 300
requests a minute per IP. Tighter limits apply to:

- sign-up and password reset, per IP and per email address
- the contact form
- checkout, per user
- pharmacy actions
- prescription files
- admin actions
- data export and account deletion

The Paystack webhook is exempt. Over the limit, the API answers `429` with `Retry-After`.
Counters live in memory, so each serverless instance counts on its own. To enforce limits across
instances, back the limiter with a shared store such as Redis or Upstash.

### Product photos

Admins upload photos (or paste a URL) in the catalogue, and can filter for products with no photo.
Approved pharmacies can add a photo when they create a product, or when they stock a catalogue
product that has none (`set_missing_product_image`). They can never replace an existing photo.

### Pharmacy onboarding

1. **Apply.** `/pharmacy/register` creates the account and uploads documents to the private
   `pharmacy-docs` bucket. The applicant gets a "we've received your application" email with a
   copy of their details, plus the Supabase confirmation link. When the applicant's submission
   finishes (every document uploaded, confirmed by
   `POST /api/auth/register-pharmacy/:applicationId/complete`), admins are emailed that a new
   application is waiting, with the pharmacy's details and a link to review it. Set
   `ADMIN_NOTIFICATION_EMAILS` (comma-separated) to choose who; when it's empty, every admin and
   super admin account is emailed. Resubmissions alert admins the same way.
2. **Review.** Admins open `/admin/pharmacies`, check the documents and the history, and decide
   through `POST /api/admin/pharmacies/:id/status` (`{ status, reason }`). The server records the
   decision with `set_pharmacy_status` (migration 021), notifies the pharmacy in the app and emails
   the pharmacy's address. The admin sees whether the email went out.
3. **Rejection.** Rejecting (or revoking an approval) needs a reason of at least 10 characters.
   The pharmacy reads it in the email and on its dashboard, together with the time it can apply
   again: **48 hours** after the decision (Africa/Lagos time in the copy).
4. **Reapply.** After 48 hours the dashboard links to `/pharmacy/reapply`. The pharmacy corrects its
   details and uploads new documents; `POST /api/pharmacy/reapply` checks the files arrived in its
   own folder, then `resubmit_pharmacy_application` puts it back in the queue, increments
   `submission_count` and sends a "resubmission received" email. The 48-hour wait is enforced in
   the database, not only in the UI.

Every submission and decision is kept in `pharmacy_status_history`, readable by admins and by the
pharmacy's owner. Emails are best-effort: if Resend fails, the decision still stands and the
in-app notification still arrives.

### Fulfilment, support and records

- **Delivery or pickup.** Pickup orders carry no delivery fee and follow
  `pending → processing → ready_for_pickup → delivered` (shown as "Collected"); delivery orders go through `dispatched`.
  The lifecycle lives in `shared/validation.js` (`nextOrderStatuses`) and is enforced again in SQL.
- **Ordering for someone else.** Checkout can name a recipient (name and phone), who receives or collects the order.
- **Contact inbox.** The Contact page posts to `POST /api/contact` (honeypot plus a cap of 3 messages per email per hour).
  Messages land in `contact_requests` and admins handle them at `/admin/inbox`.
- **Pharmacy customer list.** `/pharmacy/customers` lists everyone who has ordered from a pharmacy. Private notes and a
  chronic-care flag are stored in `pharmacy_customer_notes`, visible only to that pharmacy.
- **Consent.** Sign-up requires accepting the Terms of Use and Privacy Policy (`/terms`, `/privacy`). The accepted
  `TERMS_VERSION` and a server timestamp are stored on the profile. Bump `TERMS_VERSION` when either document changes materially.

## Getting started

Requirements: Node 20+, a Supabase project, and a Paystack account (test keys are fine).

```bash
npm install
cp .env.example .env.local   # fill in the values
```

Apply the database migrations in the Supabase SQL editor, in filename order
(`supabase/migrations/001_…` → `022_…`). Optionally run `supabase/seed.sql`.
Migration 020 enables the `pg_trgm` extension (Database → Extensions in the dashboard, if your
role can't create it from SQL).
Then mark your first super admin manually:

```sql
update public.profiles set role = 'admin', is_superadmin = true where email = 'you@example.com';
```

Run the API and the web app in two terminals:

```bash
npm run dev:api   # Express on :5001
npm run dev       # Vite on :5173, proxies /api to :5001
```

### Paystack webhook

In the Paystack dashboard, set the webhook URL to `https://<your-domain>/api/webhooks/paystack`.
It is signed with your secret key, so no extra configuration is needed.

### Supabase Auth settings

Set the Site URL and add `<APP_URL>/customer`, `<APP_URL>/pharmacy` and `<APP_URL>/reset-password`
to the allowed redirect URLs. Configure SMTP and email templates in the Supabase dashboard.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `npm run dev:api` | Frontend / API in watch mode |
| `npm run build` | Production build into `dist/` |
| `npm run lint` | ESLint (browser, shared and Node configs) |
| `npm test` | Unit and HTTP tests (`node --test`, no external services) |
| `npm run test:db` | Database security tests against `$TEST_DATABASE_URL`. **Use a disposable database**; everything runs in a rolled-back transaction |
| `npm start` | Build and serve the SPA and API from one Node process |

## Deployment

`vercel.json` builds the SPA as static files and deploys `server.js` as a Node function for
`/api/*`. Set every variable from `.env.example` in the Vercel project settings.
