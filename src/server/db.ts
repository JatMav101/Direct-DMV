// Local SQLite data layer (node:sqlite — no native deps).
// Server-only: never import from client code. Server functions must load it
// via dynamic import inside their handlers so it stays out of the client bundle.
import { DatabaseSync } from "node:sqlite";
import { randomUUID, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";

const DATA_DIR = process.env.AUTOLINK_DATA_DIR ?? path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "autolink.db");

let _db: DatabaseSync | undefined;

export function db(): DatabaseSync {
  if (_db) return _db;
  mkdirSync(DATA_DIR, { recursive: true });
  _db = new DatabaseSync(DB_PATH);
  _db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  migrate(_db);
  seed(_db);
  return _db;
}

export const now = () => new Date().toISOString();
export const uuid = () => randomUUID();

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export function newJobNumber(): string {
  return "AL-" + randomBytes(4).toString("hex").toUpperCase();
}

function migrate(d: DatabaseSync) {
  d.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT,
    phone TEXT,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS user_roles (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('platform_admin','agent_owner','agent_staff','customer')),
    created_at TEXT NOT NULL,
    UNIQUE (user_id, role)
  );
  CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    org_type TEXT NOT NULL DEFAULT 'other',
    billing_email TEXT, phone TEXT,
    address_line1 TEXT, address_line2 TEXT, city TEXT, state TEXT, zip TEXT,
    created_by TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS org_members (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'member',
    created_at TEXT NOT NULL,
    UNIQUE (org_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS agencies (
    id TEXT PRIMARY KEY,
    legal_name TEXT NOT NULL,
    display_name TEXT NOT NULL,
    primary_state TEXT NOT NULL CHECK (primary_state IN ('NY','CA','AZ','LA')),
    license_type TEXT NOT NULL,
    license_number TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    contact_phone TEXT,
    address_line1 TEXT, address_line2 TEXT, city TEXT, state TEXT, zip TEXT,
    coverage_zips TEXT NOT NULL DEFAULT '[]',
    hours TEXT NOT NULL DEFAULT '{}',
    pickup_radius_miles INTEGER NOT NULL DEFAULT 10,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','suspended','rejected')),
    created_by TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS agency_members (
    id TEXT PRIMARY KEY,
    agency_id TEXT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'staff',
    created_at TEXT NOT NULL,
    UNIQUE (agency_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS service_types (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL DEFAULT 'general',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS state_services (
    id TEXT PRIMARY KEY,
    state TEXT NOT NULL CHECK (state IN ('NY','CA','AZ','LA')),
    service_type_id TEXT NOT NULL REFERENCES service_types(id) ON DELETE CASCADE,
    base_fee_cents INTEGER NOT NULL DEFAULT 0,
    handoff_mode TEXT NOT NULL DEFAULT 'either' CHECK (handoff_mode IN ('digital','pickup','either')),
    required_documents TEXT NOT NULL DEFAULT '[]',
    notes TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    UNIQUE (state, service_type_id)
  );
  CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    job_number TEXT NOT NULL UNIQUE,
    customer_id TEXT NOT NULL REFERENCES users(id),
    org_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
    agency_id TEXT REFERENCES agencies(id) ON DELETE SET NULL,
    state TEXT NOT NULL,
    service_type_id TEXT NOT NULL REFERENCES service_types(id),
    handoff_mode TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    vehicle_info TEXT NOT NULL DEFAULT '{}',
    intake_data TEXT NOT NULL DEFAULT '{}',
    pickup_address TEXT,
    pickup_scheduled_at TEXT,
    quoted_fee_cents INTEGER,
    notes TEXT,
    submitted_at TEXT,
    completed_at TEXT,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS job_events (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    actor_id TEXT REFERENCES users(id),
    event_type TEXT NOT NULL,
    from_status TEXT,
    to_status TEXT,
    payload TEXT,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS job_documents (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    uploader_id TEXT NOT NULL REFERENCES users(id),
    doc_type TEXT NOT NULL,
    storage_path TEXT NOT NULL,
    file_name TEXT NOT NULL,
    mime_type TEXT, size_bytes INTEGER,
    is_completed_paperwork INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS job_messages (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    sender_id TEXT NOT NULL REFERENCES users(id),
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_jobs_customer ON jobs(customer_id);
  CREATE INDEX IF NOT EXISTS idx_jobs_agency ON jobs(agency_id);
  CREATE INDEX IF NOT EXISTS idx_job_events_job ON job_events(job_id);
  CREATE INDEX IF NOT EXISTS idx_job_msgs_job ON job_messages(job_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  `);
}

type DocSpec = { key: string; label: string };

function seed(d: DatabaseSync) {
  const count = d.prepare("SELECT COUNT(*) AS n FROM service_types").get() as { n: number };
  if (count.n > 0) return;

  const t = now();
  const insertSvc = d.prepare(
    "INSERT INTO service_types (id, code, name, description, category, active, created_at) VALUES (?,?,?,?,?,1,?)",
  );
  const svcIds: Record<string, string> = {};
  const services: Array<[string, string, string, string]> = [
    ["registration_new", "New vehicle registration", "Register a newly purchased or newly moved vehicle and get plates.", "registration"],
    ["registration_renewal", "Registration renewal", "Renew your vehicle registration and get updated stickers/tabs.", "registration"],
    ["title_transfer", "Title transfer", "Transfer ownership after a private sale, gift, or inheritance.", "title"],
    ["duplicate_title", "Duplicate title", "Replace a lost, stolen, or damaged certificate of title.", "title"],
    ["plate_surrender", "Plate surrender", "Turn in plates when you sell a vehicle or drop insurance.", "plates"],
    ["lien_recording", "Lien recording / release", "Record or release a lienholder on a vehicle title.", "title"],
  ];
  for (const [code, name, desc, cat] of services) {
    const id = uuid();
    svcIds[code] = id;
    insertSvc.run(id, code, name, desc, cat, t);
  }

  const insertSS = d.prepare(
    "INSERT INTO state_services (id, state, service_type_id, base_fee_cents, handoff_mode, required_documents, notes, active, created_at) VALUES (?,?,?,?,?,?,?,1,?)",
  );
  const docs = (...pairs: Array<[string, string]>): string =>
    JSON.stringify(pairs.map(([key, label]): DocSpec => ({ key, label })));

  const catalog: Array<[string, string, number, string, string, string | null]> = [
    // NY — Private Service Bureau (PSB) / PSP program
    ["NY", "registration_new", 8900, "pickup", docs(["photo_id", "NY driver license or photo ID"], ["proof_insurance", "NY insurance ID card (FS-20)"], ["bill_of_sale", "Bill of sale (MV-912) or dealer invoice"], ["odometer", "Odometer disclosure (if under 20 yrs)"]), "Filed by a licensed NY Private Service Bureau (PSB)"],
    ["NY", "registration_renewal", 4900, "digital", docs(["registration_doc", "Current registration document"], ["proof_insurance", "NY insurance ID card (FS-20)"]), "Eligible for digital processing under PSP"],
    ["NY", "title_transfer", 9900, "pickup", docs(["title_cert", "Original signed title certificate"], ["photo_id", "NY driver license or photo ID"], ["bill_of_sale", "Bill of sale (MV-912)"], ["dtf_802", "Sales tax form (DTF-802)"]), "Wet-ink title required — courier pickup"],
    ["NY", "duplicate_title", 5900, "digital", docs(["photo_id", "NY driver license or photo ID"], ["mv_902", "Application for duplicate title (MV-902)"]), null],
    ["NY", "plate_surrender", 3900, "pickup", docs(["plates", "Physical plates to surrender"], ["registration_doc", "Registration document (if available)"]), "Plates must be physically returned (FS-6T receipt)"],
    // CA — Registration Service / BPA program
    ["CA", "registration_new", 9900, "either", docs(["photo_id", "CA driver license or photo ID"], ["proof_insurance", "Evidence of insurance"], ["reg_343", "Application for title or registration (REG 343)"], ["smog", "Smog certificate (if applicable)"]), "Processed by a licensed CA Registration Service (BPA partner)"],
    ["CA", "registration_renewal", 4400, "digital", docs(["renewal_notice", "DMV renewal notice or current registration"], ["proof_insurance", "Evidence of insurance"], ["smog", "Smog certificate (if due)"]), "BPA partners can issue stickers same-day"],
    ["CA", "title_transfer", 10900, "pickup", docs(["title_cert", "Original signed title (pink slip)"], ["reg_262", "Odometer/bill of sale (REG 262) if needed"], ["photo_id", "CA driver license or photo ID"]), "Wet-ink title required — courier pickup"],
    ["CA", "duplicate_title", 6400, "digital", docs(["photo_id", "CA driver license or photo ID"], ["reg_227", "Duplicate title application (REG 227)"]), null],
    ["CA", "plate_surrender", 3400, "either", docs(["plates", "Plates (if surrendering physically)"], ["registration_doc", "Current registration"]), null],
    ["CA", "lien_recording", 7900, "digital", docs(["title_cert", "Title certificate"], ["lien_doc", "Lien contract or release letter"]), null],
    // AZ — Authorized Third Party (ATP)
    ["AZ", "registration_new", 7900, "either", docs(["photo_id", "AZ driver license or photo ID"], ["proof_insurance", "Proof of AZ insurance"], ["title_or_mso", "Title or Manufacturer Statement of Origin"], ["level1_inspection", "Level I inspection (out-of-state vehicles)"]), "Issued directly via the MVD Title & Registration database (ATP)"],
    ["AZ", "registration_renewal", 3900, "digital", docs(["renewal_notice", "Renewal notice or plate number"], ["proof_insurance", "Proof of AZ insurance"]), "Tabs printed same-day by ATP"],
    ["AZ", "title_transfer", 8900, "either", docs(["title_cert", "Original signed title"], ["photo_id", "AZ driver license or photo ID"], ["sold_notice", "Sold notice (seller, recommended)"]), null],
    ["AZ", "duplicate_title", 5400, "digital", docs(["photo_id", "AZ driver license or photo ID"]), "ATP can reissue while you wait"],
    ["AZ", "plate_surrender", 2900, "either", docs(["plates", "Plates to return (or destroy affidavit)"]), null],
    // LA — Auto Title Company (ATC) / Public Tag Agent (PTA)
    ["LA", "registration_new", 8400, "either", docs(["photo_id", "LA driver license or photo ID"], ["proof_insurance", "Proof of LA insurance"], ["invoice_or_bos", "Dealer invoice or notarized bill of sale"]), "Handled by a Public Tag Agent (PTA)"],
    ["LA", "registration_renewal", 4400, "digital", docs(["renewal_notice", "Renewal notice or current registration"], ["proof_insurance", "Proof of LA insurance"]), null],
    ["LA", "title_transfer", 9400, "pickup", docs(["title_cert", "Original title, properly assigned"], ["photo_id", "LA driver license or photo ID"], ["notarized_bos", "Notarized bill of sale (or notarized title)"], ["odometer", "Odometer disclosure"]), "LA requires notarization — agent can notarize at pickup"],
    ["LA", "duplicate_title", 6900, "digital", docs(["photo_id", "LA driver license or photo ID"], ["dpsmv1799", "Duplicate title application (DPSMV 1799)"]), null],
    ["LA", "plate_surrender", 2900, "either", docs(["plates", "Plates to surrender"]), null],
    ["LA", "lien_recording", 8400, "digital", docs(["title_cert", "Title certificate"], ["lien_doc", "Chattel mortgage / lien instrument"]), "ATCs specialize in lien recordation"],
  ];
  for (const [state, code, fee, handoff, reqDocs, notes] of catalog) {
    insertSS.run(uuid(), state, svcIds[code], fee, handoff, reqDocs, notes, t);
  }

  // ---- Demo accounts ----
  const insertUser = d.prepare(
    "INSERT INTO users (id, email, password_hash, full_name, created_at) VALUES (?,?,?,?,?)",
  );
  const insertRole = d.prepare(
    "INSERT INTO user_roles (id, user_id, role, created_at) VALUES (?,?,?,?)",
  );
  const demoPw = hashPassword("AutoLinkDemo2026!");

  const adminId = uuid();
  insertUser.run(adminId, "admin@autolink.demo", demoPw, "Platform Admin", t);
  insertRole.run(uuid(), adminId, "platform_admin", t);
  insertRole.run(uuid(), adminId, "customer", t);

  const agentId = uuid();
  insertUser.run(agentId, "agent@autolink.demo", demoPw, "Demo Agent Owner", t);
  insertRole.run(uuid(), agentId, "agent_owner", t);
  insertRole.run(uuid(), agentId, "customer", t);

  const customerId = uuid();
  insertUser.run(customerId, "customer@autolink.demo", demoPw, "Demo Customer", t);
  insertRole.run(uuid(), customerId, "customer", t);

  // ---- Demo agencies (one approved per state, owned by the demo agent) ----
  const insertAgency = d.prepare(
    `INSERT INTO agencies (id, legal_name, display_name, primary_state, license_type, license_number,
      contact_email, contact_phone, address_line1, city, state, zip, coverage_zips, pickup_radius_miles,
      status, created_by, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,'approved',?,?,?)`,
  );
  const insertMember = d.prepare(
    "INSERT INTO agency_members (id, agency_id, user_id, role, created_at) VALUES (?,?,?,'owner',?)",
  );
  const agencies: Array<[string, string, string, string, string, string, string, string, string[]]> = [
    ["Empire Tag & Title LLC", "Empire Tag & Title", "NY", "psb_ny", "PSB-102938", "212-555-0142", "245 W 29th St", "New York", ["10001", "10002", "10011", "11201", "11215"]],
    ["Golden State Registration Services Inc", "Golden State Registration", "CA", "bpa_ca", "OL-558812", "213-555-0177", "812 S Figueroa St", "Los Angeles", ["90001", "90012", "90017", "90210", "91401"]],
    ["Desert Road Services LLC", "Desert Road ATP", "AZ", "atp_az", "ATP-33417", "602-555-0119", "1010 N Central Ave", "Phoenix", ["85001", "85004", "85016", "85251", "85281"]],
    ["Bayou Title & Tag Co", "Bayou Title & Tag", "LA", "pta_la", "PTA-77120", "504-555-0163", "365 Canal St", "New Orleans", ["70112", "70115", "70119", "70001", "70058"]],
  ];
  for (const [legal, display, state, licType, licNum, phone, addr, city, zips] of agencies) {
    const agencyId = uuid();
    insertAgency.run(
      agencyId, legal, display, state, licType, licNum,
      "agent@autolink.demo", phone, addr, city, state, zips[0], JSON.stringify(zips), 15,
      agentId, t, t,
    );
    insertMember.run(uuid(), agencyId, agentId, t);
  }
}
