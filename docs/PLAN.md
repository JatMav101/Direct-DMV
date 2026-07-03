
# TagBridge — Third-Party DMV Marketplace (Plan)

A two-sided platform connecting Authorized Third-Party DMV agents (PSB/PSP in NY, Registration Services/BPA in CA, ATP in AZ, ATC/PTA in LA) with retail and B2B customers who want to avoid DMV lines.

## Guiding decisions
- **Multi-tenant from day one**: every agent is a tenant with their own staff, service catalog, pricing, and jobs. Customers are global accounts that can transact with any agent.
- **State-driven service catalog**: services, required documents, and fees vary per state. We model a state → service → required-doc schema so all four launch states work from the same engine.
- **Hybrid handoff**: each service declares whether it is digital-only, pickup-required, or optional. Registration renewals are usually digital; title transfers usually need pickup.
- **B2B accounts**: dealerships/fleets are "organization" accounts with multiple users, bulk job creation (CSV/API later), and negotiated pricing.
- **We are the mediator**, not the DMV: our software prepares paperwork, orchestrates pickup, hands the packet to the chosen agent, tracks status back to the customer.

## Personas & roles
- **Customer (B2C)** — creates account, requests service, uploads docs, pays, tracks status.
- **Org Admin (B2B)** — manages users in their dealership/fleet, submits jobs on behalf of vehicles they own.
- **Org Member (B2B)** — submits/tracks jobs under the org.
- **Agent Owner** — onboards their agency, sets service catalog + pricing + coverage area + license info.
- **Agent Staff** — works jobs assigned to their agency.
- **Platform Admin** — approves agents, monitors compliance, resolves disputes.

Roles stored in a dedicated `user_roles` table (never on profiles) with a `has_role` security-definer function; org membership stored in `org_members` with an `org_role` enum.

## Phase 1 — Foundation (buildable now)
1. **Auth & tenancy**
   - Lovable Cloud auth (email/password + Google).
   - Tables: `profiles`, `user_roles` (platform_admin, agent_owner, agent_staff, customer), `organizations`, `org_members`, `agencies`, `agency_members`.
   - RLS everywhere; security-definer helpers for role and membership checks.
2. **Reference data (all 4 states)**
   - `states` (NY, CA, AZ, LA).
   - `service_types` (registration_new, registration_renewal, title_transfer, duplicate_title, plate_surrender, insurance_verification, etc.).
   - `state_services` join with per-state fee, handoff mode (digital / pickup / either), and a JSON `required_documents` spec.
3. **Agent onboarding**
   - Agency profile: legal name, license type per state (PSB, RS, ATP, ATC/PTA), license number, service area (ZIP list), operating hours, pickup radius, pricing overrides.
   - Platform admin approval queue.
4. **Customer intake wizard**
   - Step 1: pick state + service. Step 2: dynamic form generated from `required_documents`. Step 3: upload IDs/titles/insurance to Cloud storage. Step 4: choose handoff (digital vs pickup slot). Step 5: pick agent (auto-match by ZIP + service + rating, or manual pick from list).
5. **Job lifecycle**
   - `jobs` table with status: `draft → submitted → agent_accepted → docs_in_review → pickup_scheduled → picked_up → at_dmv → completed → delivered` (plus `rejected`, `on_hold`).
   - `job_events` audit log; `job_documents` linked to storage; `job_messages` for customer↔agent chat.
6. **Agent workspace**
   - Inbox of assigned jobs, doc checklist per job, status transitions, upload completed paperwork (plates, stickers, stamped titles), request more info from customer.
7. **Customer dashboard**
   - List of jobs with real-time status, messages, download completed docs.
8. **Notifications**
   - In-app + email (transactional) on every status change.

Payments, real courier dispatch, and public API are explicitly out of Phase 1.

## Phase 2 — Commerce & logistics
- Stripe Connect (or Paddle) for split payments: service fee + agent payout.
- Pickup logistics: scheduling windows, courier assignment (manual first, integration later), proof-of-pickup photo + signature.
- Ratings & reviews for agents.
- Refunds / dispute workflow.

## Phase 3 — B2B scale
- CSV bulk job upload for dealerships/fleets.
- Org-level invoicing and monthly statements.
- Public REST API + webhooks for dealership DMS integrations.
- SLA dashboards, per-org negotiated pricing.

## Phase 4 — Compliance & depth
- Per-state compliance packs: retention rules, audit exports, e-signature (title assignments often need wet ink — flag those).
- DMV system integrations where available (CA BPA, AZ ATP database, LA PTA) via agent-side connectors — we stay the orchestrator, agents remain the licensed processor.
- Analytics: turnaround time, agent throughput, customer NPS.

## Technical notes
- **Stack**: TanStack Start + Lovable Cloud (Postgres + Auth + Storage). Server functions for all DB access via `createServerFn` with `requireSupabaseAuth`. Public marketing routes stay SSR.
- **Routing**: `_authenticated/` subtree for app; role-gated child layouts for `/agent/*` and `/admin/*`; top-level marketing pages (`/`, `/for-agents`, `/for-dealerships`, `/how-it-works`, `/states/$state`).
- **Storage**: private bucket for customer documents; signed URLs only, scoped by job membership.
- **State catalog**: seeded via migration so all four states are live at launch even though workflows are identical in v1.

## What I need from you before I start building Phase 1
1. Brand name + visual direction (or should I propose 3 directions?).
2. Confirm the Phase 1 service list per state (I'll seed a sensible default: registration renewal, title transfer, duplicate title, plate surrender — you can edit).
3. Confirm agent onboarding is self-serve with admin approval (vs invite-only).

Reply "build" to start Phase 1, or send edits and I'll revise the plan.
