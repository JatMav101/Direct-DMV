import { createServerFn } from "@tanstack/react-start";
import { requireAuth } from "@/lib/auth-middleware";
import { z } from "zod";

const applySchema = z.object({
  legal_name: z.string().trim().min(2).max(200),
  display_name: z.string().trim().min(2).max(200),
  primary_state: z.enum(["NY", "CA", "AZ", "LA"]),
  license_type: z.enum(["psb_ny","psp_ny","registration_service_ca","bpa_ca","atp_az","atc_la","pta_la"]),
  license_number: z.string().trim().min(1).max(100),
  contact_email: z.email().max(255),
  contact_phone: z.string().trim().max(40).optional(),
  address_line1: z.string().trim().max(200).optional(),
  city: z.string().trim().max(100).optional(),
  zip: z.string().trim().max(20).optional(),
  coverage_zips: z.array(z.string().trim().min(1).max(10)).max(500).default([]),
  pickup_radius_miles: z.number().int().min(0).max(200).default(10),
});

type AgencyRow = {
  id: string;
  legal_name: string;
  display_name: string;
  primary_state: string;
  license_type: string;
  license_number: string;
  contact_email: string;
  contact_phone: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  coverage_zips: string;
  hours: string;
  pickup_radius_miles: number;
  status: string;
  created_by: string;
  created_at: string;
  updated_at: string;
};

function toAgency(r: AgencyRow) {
  return { ...r, coverage_zips: JSON.parse(r.coverage_zips ?? "[]") as string[] };
}

function isPlatformAdmin(d: import("node:sqlite").DatabaseSync, userId: string): boolean {
  return !!d.prepare("SELECT 1 FROM user_roles WHERE user_id = ? AND role = 'platform_admin'").get(userId);
}

export const applyAgency = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) => applySchema.parse(input))
  .handler(async ({ data, context }) => {
    const { db, now, uuid } = await import("@/server/db");
    const d = db();
    const id = uuid();
    const t = now();
    d.prepare(
      `INSERT INTO agencies (id, legal_name, display_name, primary_state, license_type, license_number,
        contact_email, contact_phone, address_line1, city, state, zip, coverage_zips, pickup_radius_miles,
        status, created_by, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,'pending',?,?,?)`,
    ).run(
      id, data.legal_name, data.display_name, data.primary_state, data.license_type, data.license_number,
      data.contact_email, data.contact_phone ?? null, data.address_line1 ?? null, data.city ?? null,
      data.primary_state, data.zip ?? null, JSON.stringify(data.coverage_zips), data.pickup_radius_miles,
      context.userId, t, t,
    );
    d.prepare("INSERT INTO agency_members (id, agency_id, user_id, role, created_at) VALUES (?,?,?,'owner',?)").run(
      uuid(), id, context.userId, t,
    );
    d.prepare("INSERT OR IGNORE INTO user_roles (id, user_id, role, created_at) VALUES (?,?,?,?)").run(
      uuid(), context.userId, "agent_owner", t,
    );
    return { id };
  });

export const listMyAgencies = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { db } = await import("@/server/db");
    const rows = db()
      .prepare(
        "SELECT a.* FROM agencies a JOIN agency_members m ON m.agency_id = a.id WHERE m.user_id = ?",
      )
      .all(context.userId) as AgencyRow[];
    return rows.map(toAgency);
  });

export const listPendingAgencies = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { db } = await import("@/server/db");
    const d = db();
    if (!isPlatformAdmin(d, context.userId)) throw new Error("Forbidden");
    const rows = d
      .prepare("SELECT * FROM agencies WHERE status = 'pending' ORDER BY created_at DESC")
      .all() as AgencyRow[];
    return rows.map(toAgency);
  });

export const reviewAgency = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), decision: z.enum(["approved", "rejected", "suspended"]) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { db, now } = await import("@/server/db");
    const d = db();
    if (!isPlatformAdmin(d, context.userId)) throw new Error("Forbidden");
    d.prepare("UPDATE agencies SET status = ?, updated_at = ? WHERE id = ?").run(data.decision, now(), data.id);
    return { ok: true };
  });

export const getMyRoles = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { db } = await import("@/server/db");
    const d = db();
    const roles = d.prepare("SELECT role FROM user_roles WHERE user_id = ?").all(context.userId) as Array<{ role: string }>;
    const agencies = d
      .prepare("SELECT agency_id, role FROM agency_members WHERE user_id = ?")
      .all(context.userId) as Array<{ agency_id: string; role: string }>;
    return { roles: roles.map((r) => r.role), agencies };
  });
