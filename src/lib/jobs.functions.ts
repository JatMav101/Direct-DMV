import { createServerFn } from "@tanstack/react-start";
import { requireAuth } from "@/lib/auth-middleware";
import { z } from "zod";

const createJobSchema = z.object({
  state: z.enum(["NY", "CA", "AZ", "LA"]),
  service_type_id: z.string().uuid(),
  handoff_mode: z.enum(["digital", "pickup", "either"]),
  agency_id: z.string().uuid().nullable().optional(),
  vehicle_info: z.record(z.string(), z.any()).default({}),
  intake_data: z.record(z.string(), z.any()).default({}),
  pickup_address: z.record(z.string(), z.any()).nullable().optional(),
  notes: z.string().max(2000).optional(),
});

const JOB_LIST_SELECT = `
  SELECT j.id, j.job_number, j.state, j.status, j.handoff_mode, j.quoted_fee_cents,
         j.submitted_at, j.created_at, j.agency_id,
         st.name AS st_name, a.display_name AS agency_name
  FROM jobs j
  JOIN service_types st ON st.id = j.service_type_id
  LEFT JOIN agencies a ON a.id = j.agency_id`;

type JobListRow = Record<string, unknown>;

function toListItem(r: JobListRow) {
  return {
    id: r.id as string,
    job_number: r.job_number as string,
    state: r.state as string,
    status: r.status as string,
    handoff_mode: r.handoff_mode as string,
    quoted_fee_cents: (r.quoted_fee_cents as number) ?? null,
    submitted_at: (r.submitted_at as string) ?? null,
    created_at: r.created_at as string,
    agency_id: (r.agency_id as string) ?? null,
    service_types: { name: r.st_name as string },
    agencies: r.agency_name ? { display_name: r.agency_name as string } : null,
  };
}

export const createJob = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) => createJobSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { db, now, uuid, newJobNumber } = await import("@/server/db");
    const { userId } = context;
    const d = db();

    const stateSvc = d
      .prepare("SELECT base_fee_cents FROM state_services WHERE state = ? AND service_type_id = ?")
      .get(data.state, data.service_type_id) as { base_fee_cents: number } | undefined;

    // Auto-match: prefer an approved agency covering the pickup ZIP, else any approved agency in the state.
    let agencyId = data.agency_id ?? null;
    if (!agencyId) {
      const candidates = d
        .prepare("SELECT id, coverage_zips FROM agencies WHERE status = 'approved' AND primary_state = ?")
        .all(data.state) as Array<{ id: string; coverage_zips: string }>;
      const pickupZip = (data.pickup_address as { zip?: string } | null)?.zip;
      const zipMatch = pickupZip
        ? candidates.find((c) => (JSON.parse(c.coverage_zips) as string[]).includes(pickupZip))
        : undefined;
      agencyId = (zipMatch ?? candidates[0])?.id ?? null;
    }

    const jobId = uuid();
    const jobNumber = newJobNumber();
    const t = now();
    d.prepare(
      `INSERT INTO jobs (id, job_number, customer_id, agency_id, state, service_type_id, handoff_mode,
        status, vehicle_info, intake_data, pickup_address, quoted_fee_cents, notes, submitted_at, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,'submitted',?,?,?,?,?,?,?,?)`,
    ).run(
      jobId, jobNumber, userId, agencyId, data.state, data.service_type_id, data.handoff_mode,
      JSON.stringify(data.vehicle_info), JSON.stringify(data.intake_data),
      data.pickup_address ? JSON.stringify(data.pickup_address) : null,
      stateSvc?.base_fee_cents ?? null, data.notes ?? null, t, t, t,
    );
    d.prepare(
      "INSERT INTO job_events (id, job_id, actor_id, event_type, to_status, created_at) VALUES (?,?,?,?,?,?)",
    ).run(uuid(), jobId, userId, "created", "submitted", t);

    return { id: jobId, job_number: jobNumber };
  });

export const listMyJobs = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { db } = await import("@/server/db");
    const rows = db()
      .prepare(`${JOB_LIST_SELECT} WHERE j.customer_id = ? ORDER BY j.created_at DESC`)
      .all(context.userId) as JobListRow[];
    return rows.map(toListItem);
  });

export const listAgencyInbox = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { db } = await import("@/server/db");
    const rows = db()
      .prepare(
        `${JOB_LIST_SELECT}
         WHERE j.agency_id IN (SELECT agency_id FROM agency_members WHERE user_id = ?)
           AND j.status != 'draft'
         ORDER BY j.submitted_at DESC`,
      )
      .all(context.userId) as JobListRow[];
    return rows.map(toListItem);
  });

function assertCanViewJob(d: import("node:sqlite").DatabaseSync, jobId: string, userId: string) {
  const ok = d
    .prepare(
      `SELECT 1 FROM jobs j WHERE j.id = ? AND (
         j.customer_id = ?
         OR j.agency_id IN (SELECT agency_id FROM agency_members WHERE user_id = ?)
         OR EXISTS (SELECT 1 FROM user_roles WHERE user_id = ? AND role = 'platform_admin')
       )`,
    )
    .get(jobId, userId, userId, userId);
  if (!ok) throw new Error("Not found");
}

export const getJob = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .inputValidator((input: { id: string }) => ({ id: z.string().uuid().parse(input.id) }))
  .handler(async ({ data, context }) => {
    const { db } = await import("@/server/db");
    const d = db();
    assertCanViewJob(d, data.id, context.userId);

    type JobDetailRow = {
      id: string; job_number: string; customer_id: string; org_id: string | null; agency_id: string | null;
      state: string; service_type_id: string; handoff_mode: string; status: string;
      vehicle_info: string; intake_data: string; pickup_address: string | null;
      pickup_scheduled_at: string | null; quoted_fee_cents: number | null; notes: string | null;
      submitted_at: string | null; completed_at: string | null; created_at: string; updated_at: string;
      st_name: string; st_code: string; st_description: string | null;
      a_name: string | null; a_email: string | null; a_phone: string | null; a_state: string | null;
    };
    const r = d
      .prepare(
        `SELECT j.*, st.name AS st_name, st.code AS st_code, st.description AS st_description,
                a.display_name AS a_name, a.contact_email AS a_email, a.contact_phone AS a_phone, a.primary_state AS a_state
         FROM jobs j
         JOIN service_types st ON st.id = j.service_type_id
         LEFT JOIN agencies a ON a.id = j.agency_id
         WHERE j.id = ?`,
      )
      .get(data.id) as JobDetailRow | undefined;
    if (!r) throw new Error("Not found");

    const job = {
      ...r,
      vehicle_info: JSON.parse(r.vehicle_info ?? "{}") as Record<string, string>,
      intake_data: JSON.parse(r.intake_data ?? "{}") as Record<string, string>,
      pickup_address: (r.pickup_address ? JSON.parse(r.pickup_address) : null) as Record<string, string> | null,
      service_types: {
        name: r.st_name,
        code: r.st_code,
        description: r.st_description,
      },
      agencies: r.a_name
        ? {
            display_name: r.a_name,
            contact_email: r.a_email,
            contact_phone: r.a_phone,
            primary_state: r.a_state,
          }
        : null,
    };

    const ss = d
      .prepare("SELECT required_documents, base_fee_cents, notes FROM state_services WHERE state = ? AND service_type_id = ?")
      .get(r.state, r.service_type_id) as { required_documents: string; base_fee_cents: number; notes: string | null } | undefined;
    const stateService = ss
      ? {
          required_documents: JSON.parse(ss.required_documents ?? "[]") as Array<{ key: string; label: string }>,
          base_fee_cents: ss.base_fee_cents,
          notes: ss.notes,
        }
      : null;

    const events = d
      .prepare("SELECT * FROM job_events WHERE job_id = ? ORDER BY created_at DESC")
      .all(data.id) as Array<{
        id: string; job_id: string; actor_id: string | null; event_type: string;
        from_status: string | null; to_status: string | null; payload: string | null; created_at: string;
      }>;
    const messages = d
      .prepare("SELECT * FROM job_messages WHERE job_id = ? ORDER BY created_at ASC")
      .all(data.id) as Array<{ id: string; job_id: string; sender_id: string; body: string; created_at: string }>;

    return { job, stateService, events, messages };
  });

export const updateJobStatus = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        to_status: z.enum(["agent_accepted","docs_in_review","info_requested","pickup_scheduled","picked_up","at_dmv","completed","delivered","rejected","on_hold","cancelled"]),
        note: z.string().max(1000).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { db, now, uuid } = await import("@/server/db");
    const d = db();
    // Only agency members on the job (or platform admins) may drive status.
    const allowed = d
      .prepare(
        `SELECT j.status FROM jobs j WHERE j.id = ? AND (
           j.agency_id IN (SELECT agency_id FROM agency_members WHERE user_id = ?)
           OR EXISTS (SELECT 1 FROM user_roles WHERE user_id = ? AND role = 'platform_admin')
         )`,
      )
      .get(data.id, context.userId, context.userId) as { status: string } | undefined;
    if (!allowed) throw new Error("Forbidden: only the assigned agency can update this job");

    const t = now();
    const isDone = data.to_status === "completed" || data.to_status === "delivered";
    d.prepare(`UPDATE jobs SET status = ?, updated_at = ?${isDone ? ", completed_at = ?" : ""} WHERE id = ?`).run(
      ...(isDone ? [data.to_status, t, t, data.id] : [data.to_status, t, data.id]),
    );
    d.prepare(
      "INSERT INTO job_events (id, job_id, actor_id, event_type, from_status, to_status, payload, created_at) VALUES (?,?,?,?,?,?,?,?)",
    ).run(uuid(), data.id, context.userId, "status_change", allowed.status, data.to_status, data.note ? JSON.stringify({ note: data.note }) : null, t);
    return { ok: true };
  });

export const postJobMessage = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) =>
    z.object({ job_id: z.string().uuid(), body: z.string().trim().min(1).max(2000) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { db, now, uuid } = await import("@/server/db");
    const d = db();
    assertCanViewJob(d, data.job_id, context.userId);
    d.prepare("INSERT INTO job_messages (id, job_id, sender_id, body, created_at) VALUES (?,?,?,?,?)").run(
      uuid(), data.job_id, context.userId, data.body, now(),
    );
    return { ok: true };
  });
