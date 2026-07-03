import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { applyAgency } from "@/lib/agencies.functions";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LICENSE_TYPE_LABELS, STATE_LABELS } from "@/lib/format";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/agent/onboard")({
  head: () => ({ meta: [{ title: "Apply as an agent — AutoLink" }, { name: "robots", content: "noindex" }] }),
  component: Onboard,
});

const STATES = ["NY", "CA", "AZ", "LA"] as const;
const LICENSE_BY_STATE: Record<string, string[]> = {
  NY: ["psb_ny", "psp_ny"],
  CA: ["registration_service_ca", "bpa_ca"],
  AZ: ["atp_az"],
  LA: ["atc_la", "pta_la"],
};

function Onboard() {
  const navigate = useNavigate();
  const applyFn = useServerFn(applyAgency);
  const [f, setF] = useState({
    legal_name: "",
    display_name: "",
    primary_state: "" as (typeof STATES)[number] | "",
    license_type: "",
    license_number: "",
    contact_email: "",
    contact_phone: "",
    address_line1: "",
    city: "",
    zip: "",
    coverage_zips_raw: "",
    pickup_radius_miles: "10",
  });
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.primary_state || !f.license_type) { toast.error("Pick a state and license type"); return; }
    setSubmitting(true);
    try {
      const coverage_zips = f.coverage_zips_raw.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
      const res = await applyFn({
        data: {
          legal_name: f.legal_name,
          display_name: f.display_name,
          primary_state: f.primary_state,
          license_type: f.license_type as never,
          license_number: f.license_number,
          contact_email: f.contact_email,
          contact_phone: f.contact_phone || undefined,
          address_line1: f.address_line1 || undefined,
          city: f.city || undefined,
          zip: f.zip || undefined,
          coverage_zips,
          pickup_radius_miles: Number(f.pickup_radius_miles) || 10,
        },
      });
      toast.success("Application submitted — we'll review and get back to you.");
      navigate({ to: "/agent" });
      void res;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:px-8">
      <Card className="shadow-elegant">
        <CardHeader>
          <CardTitle className="font-display text-2xl">Apply as a third-party DMV agent</CardTitle>
          <CardDescription>We manually verify every application against the issuing state's records.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="legal">Legal name</Label>
                <Input id="legal" value={f.legal_name} onChange={(e) => setF((s) => ({ ...s, legal_name: e.target.value }))} required maxLength={200} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="display">Display name</Label>
                <Input id="display" value={f.display_name} onChange={(e) => setF((s) => ({ ...s, display_name: e.target.value }))} required maxLength={200} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Primary state</Label>
                <Select value={f.primary_state} onValueChange={(v) => setF((s) => ({ ...s, primary_state: v as (typeof STATES)[number], license_type: "" }))}>
                  <SelectTrigger><SelectValue placeholder="Select state" /></SelectTrigger>
                  <SelectContent>{STATES.map((s) => <SelectItem key={s} value={s}>{STATE_LABELS[s]}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>License type</Label>
                <Select value={f.license_type} onValueChange={(v) => setF((s) => ({ ...s, license_type: v }))} disabled={!f.primary_state}>
                  <SelectTrigger><SelectValue placeholder={f.primary_state ? "Select license" : "Pick state first"} /></SelectTrigger>
                  <SelectContent>
                    {(LICENSE_BY_STATE[f.primary_state] ?? []).map((k) => (
                      <SelectItem key={k} value={k}>{LICENSE_TYPE_LABELS[k]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lic">License number</Label>
              <Input id="lic" value={f.license_number} onChange={(e) => setF((s) => ({ ...s, license_number: e.target.value }))} required maxLength={100} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="email">Contact email</Label>
                <Input id="email" type="email" value={f.contact_email} onChange={(e) => setF((s) => ({ ...s, contact_email: e.target.value }))} required maxLength={255} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Contact phone</Label>
                <Input id="phone" value={f.contact_phone} onChange={(e) => setF((s) => ({ ...s, contact_phone: e.target.value }))} maxLength={40} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="addr">Business address</Label>
              <Input id="addr" value={f.address_line1} onChange={(e) => setF((s) => ({ ...s, address_line1: e.target.value }))} maxLength={200} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input placeholder="City" value={f.city} onChange={(e) => setF((s) => ({ ...s, city: e.target.value }))} maxLength={100} />
              <Input placeholder="ZIP" value={f.zip} onChange={(e) => setF((s) => ({ ...s, zip: e.target.value }))} maxLength={20} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cov">Coverage ZIPs</Label>
              <Input id="cov" placeholder="10001, 10002, 10003…" value={f.coverage_zips_raw} onChange={(e) => setF((s) => ({ ...s, coverage_zips_raw: e.target.value }))} />
              <p className="text-xs text-muted-foreground">Comma or space separated. We'll use these to match nearby jobs.</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rad">Pickup radius (miles)</Label>
              <Input id="rad" type="number" min="0" max="200" value={f.pickup_radius_miles} onChange={(e) => setF((s) => ({ ...s, pickup_radius_miles: e.target.value }))} />
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Submitting…" : "Submit application"}</Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
