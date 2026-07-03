import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type CatalogEntry = {
  id: string;
  state: string;
  base_fee_cents: number;
  handoff_mode: "digital" | "pickup" | "either";
  required_documents: Array<{ key: string; label: string }>;
  notes: string | null;
  service_types: { id: string; code: string; name: string; description: string | null; category: string };
};

export const listServiceCatalog = createServerFn({ method: "GET" }).handler(
  async (): Promise<CatalogEntry[]> => {
    const { db } = await import("@/server/db");
    const rows = db()
      .prepare(
        `SELECT ss.id, ss.state, ss.base_fee_cents, ss.handoff_mode, ss.required_documents, ss.notes,
                st.id AS st_id, st.code AS st_code, st.name AS st_name, st.description AS st_description, st.category AS st_category
         FROM state_services ss
         JOIN service_types st ON st.id = ss.service_type_id
         WHERE ss.active = 1 AND st.active = 1
         ORDER BY ss.state, st.name`,
      )
      .all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: r.id as string,
      state: r.state as string,
      base_fee_cents: r.base_fee_cents as number,
      handoff_mode: r.handoff_mode as CatalogEntry["handoff_mode"],
      required_documents: JSON.parse((r.required_documents as string) ?? "[]"),
      notes: (r.notes as string) ?? null,
      service_types: {
        id: r.st_id as string,
        code: r.st_code as string,
        name: r.st_name as string,
        description: (r.st_description as string) ?? null,
        category: r.st_category as string,
      },
    }));
  },
);

export const listApprovedAgencies = createServerFn({ method: "GET" })
  .inputValidator((input: { state?: string } | undefined) =>
    z.object({ state: z.enum(["NY", "CA", "AZ", "LA"]).optional() }).parse(input ?? {}),
  )
  .handler(async ({ data }) => {
    const { db } = await import("@/server/db");
    const sql = `SELECT id, display_name, primary_state, city, coverage_zips, pickup_radius_miles, license_type
                 FROM agencies WHERE status = 'approved'${data.state ? " AND primary_state = ?" : ""}
                 ORDER BY display_name`;
    const stmt = db().prepare(sql);
    const rows = (data.state ? stmt.all(data.state) : stmt.all()) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: r.id as string,
      display_name: r.display_name as string,
      primary_state: r.primary_state as string,
      city: (r.city as string) ?? null,
      coverage_zips: JSON.parse((r.coverage_zips as string) ?? "[]") as string[],
      pickup_radius_miles: r.pickup_radius_miles as number,
      license_type: r.license_type as string,
    }));
  });
