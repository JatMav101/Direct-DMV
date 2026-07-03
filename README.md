# AutoLink — Third-Party DMV Services Marketplace

AutoLink is a multi-tenant B2B/B2C platform that connects **authorized third-party DMV agents** with customers who want vehicle paperwork handled without ever standing in a DMV line.

It targets the states where a licensed third-party DMV model exists:

| State | License model | Program |
|---|---|---|
| New York | Private Service Bureau (PSB) | Private Sector Partnering (PSP) |
| California | Registration Service (OL-licensed) | Business Partner Automation (BPA) |
| Arizona | Authorized Third Party (ATP) | MVD Title & Registration DB access |
| Louisiana | Auto Title Company (ATC) | Public Tag Agent (PTA) |

## How it works

1. **Customers** (retail or B2B — dealerships, fleets, repair shops) pick a state and a service (registration, renewal, title transfer, duplicate title, plate surrender, lien recording).
2. A 5-step intake wizard collects the state-specific required documents, vehicle info, and handoff preference (fully digital vs. courier pickup for wet-ink documents).
3. The job is **auto-matched** to an approved agency covering the customer's ZIP (or the customer picks one manually).
4. **Agents** work the job in their workspace: accept, review docs, schedule pickup, file at the DMV, and update status. Customers track progress and message the agent in real time.
5. **Platform admins** review and approve agency license applications before they can receive jobs.

## Stack

- **TanStack Start** (React 19, file-based routing, server functions) + Vite
- **Tailwind CSS 4** + shadcn/ui components
- **SQLite** via Node's built-in `node:sqlite` — zero native dependencies; schema + seed data created automatically on first run at `data/autolink.db`
- Cookie-based session auth (scrypt password hashing) implemented in server functions

> `supabase/migrations/` contains an equivalent Postgres schema (with RLS policies) if you later want to move the data layer to a hosted Postgres/Supabase project. Create a **new** project for that — do not reuse existing production projects.

## Getting started

```bash
npm install
npm run dev     # http://localhost:8080
```

Node 22+ required (uses the built-in `node:sqlite`).

### Demo accounts (password: `AutoLinkDemo2026!`)

| Email | Role |
|---|---|
| `customer@autolink.demo` | Customer |
| `agent@autolink.demo` | Agent owner of 4 approved demo agencies (one per state) |
| `admin@autolink.demo` | Platform admin (agency approval queue) |

To reset all data, stop the dev server and delete `data/autolink.db` — it reseeds on next start.

## Project structure

```
src/
  routes/                    # file-based routes (marketing + _authenticated app)
    _authenticated/
      dashboard.tsx          # customer job list
      jobs.new.tsx           # 5-step intake wizard
      jobs.$id.tsx           # job detail: docs, messages, activity, agent actions
      agent.index.tsx        # agent workspace / inbox
      agent.onboard.tsx      # agency license application
      admin.index.tsx        # admin approval queue
  lib/
    auth.functions.ts        # signup / signin / signout / session (server fns)
    catalog.functions.ts     # state × service catalog
    jobs.functions.ts        # job lifecycle, messages, events
    agencies.functions.ts    # agency onboarding, approval, roles
  server/
    db.ts                    # SQLite schema, seed data, password hashing
docs/PLAN.md                 # product roadmap (phases 1–4)
```

## Roadmap

Phase 1 (this repo): auth & tenancy, state service catalog, agent onboarding + admin approval, intake wizard, job lifecycle with messaging.
Phase 2: payments (Stripe Connect), courier scheduling, ratings. Phase 3: B2B bulk uploads, invoicing, public API. Phase 4: per-state compliance packs and DMV system integrations (CA BPA, AZ ATP, LA PTA). See [docs/PLAN.md](docs/PLAN.md).
