export function formatCents(cents: number | null | undefined): string {
  if (cents == null) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export const STATE_LABELS: Record<string, string> = {
  NY: "New York",
  CA: "California",
  AZ: "Arizona",
  LA: "Louisiana",
};

export const LICENSE_TYPE_LABELS: Record<string, string> = {
  psb_ny: "NY — Private Service Bureau (PSB)",
  psp_ny: "NY — Private Sector Partnering (PSP)",
  registration_service_ca: "CA — Registration Service",
  bpa_ca: "CA — Business Partner Automation (BPA)",
  atp_az: "AZ — Authorized Third Party (ATP)",
  atc_la: "LA — Auto Title Company (ATC)",
  pta_la: "LA — Public Tag Agent (PTA)",
};

export const JOB_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  submitted: "Submitted",
  agent_accepted: "Accepted by agent",
  docs_in_review: "Documents in review",
  info_requested: "More info requested",
  pickup_scheduled: "Pickup scheduled",
  picked_up: "Picked up",
  at_dmv: "At the DMV",
  completed: "Completed",
  delivered: "Delivered",
  rejected: "Rejected",
  on_hold: "On hold",
  cancelled: "Cancelled",
};

export const JOB_STATUS_TONE: Record<string, "default" | "success" | "warning" | "destructive" | "info"> = {
  draft: "default",
  submitted: "info",
  agent_accepted: "info",
  docs_in_review: "info",
  info_requested: "warning",
  pickup_scheduled: "info",
  picked_up: "info",
  at_dmv: "info",
  completed: "success",
  delivered: "success",
  rejected: "destructive",
  on_hold: "warning",
  cancelled: "destructive",
};
