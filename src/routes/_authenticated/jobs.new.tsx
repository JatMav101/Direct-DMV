import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listServiceCatalog, listApprovedAgencies } from "@/lib/catalog.functions";
import { createJob } from "@/lib/jobs.functions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { STATE_LABELS, formatCents } from "@/lib/format";
import { ChevronLeft, ChevronRight, Check } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/jobs/new")({
  head: () => ({ meta: [{ title: "New DMV request — AutoLink" }, { name: "robots", content: "noindex" }] }),
  component: NewJob,
});

type DocSpec = { key: string; label: string };
type CatalogRow = {
  id: string;
  state: string;
  base_fee_cents: number;
  handoff_mode: "digital" | "pickup" | "either";
  required_documents: DocSpec[] | unknown;
  notes: string | null;
  service_types: { id: string; code: string; name: string; description: string | null; category: string } | null;
};

const STATES = ["NY", "CA", "AZ", "LA"] as const;
type St = (typeof STATES)[number];

function NewJob() {
  const navigate = useNavigate();
  const catalogFn = useServerFn(listServiceCatalog);
  const agenciesFn = useServerFn(listApprovedAgencies);
  const createFn = useServerFn(createJob);

  const { data: catalog } = useQuery({ queryKey: ["catalog"], queryFn: () => catalogFn(), staleTime: 5 * 60_000 });

  const [step, setStep] = useState(1);
  const [state, setState] = useState<St | "">("");
  const [serviceTypeId, setServiceTypeId] = useState<string>("");
  const [handoff, setHandoff] = useState<"digital" | "pickup">("digital");
  const [intake, setIntake] = useState<Record<string, string>>({});
  const [vin, setVin] = useState("");
  const [plate, setPlate] = useState("");
  const [pickupStreet, setPickupStreet] = useState("");
  const [pickupCity, setPickupCity] = useState("");
  const [pickupZip, setPickupZip] = useState("");
  const [notes, setNotes] = useState("");
  const [agencyId, setAgencyId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const stateServices = useMemo(
    () => (catalog ?? []).filter((r) => r.state === state) as CatalogRow[],
    [catalog, state],
  );
  const selected = useMemo(
    () => stateServices.find((r) => r.service_types?.id === serviceTypeId) ?? null,
    [stateServices, serviceTypeId],
  );
  const requiredDocs: DocSpec[] = Array.isArray(selected?.required_documents) ? (selected!.required_documents as DocSpec[]) : [];

  const { data: agencies } = useQuery({
    queryKey: ["agencies", state],
    queryFn: () => agenciesFn({ data: { state } }),
    enabled: !!state && step >= 4,
  });

  const canNext = () => {
    if (step === 1) return !!state;
    if (step === 2) return !!serviceTypeId;
    if (step === 3) return true; // intake optional per doc
    if (step === 4) {
      if (handoff === "pickup") return !!pickupStreet && !!pickupCity && !!pickupZip;
      return true;
    }
    return true;
  };

  async function submit() {
    if (!state || !selected) return;
    setSubmitting(true);
    try {
      const res = await createFn({
        data: {
          state,
          service_type_id: selected.service_types!.id,
          handoff_mode: handoff,
          agency_id: agencyId,
          vehicle_info: { vin: vin || undefined, plate: plate || undefined },
          intake_data: intake,
          pickup_address: handoff === "pickup" ? { street: pickupStreet, city: pickupCity, zip: pickupZip } : null,
          notes: notes || undefined,
        },
      });
      toast.success(`Job ${res.job_number} submitted`);
      navigate({ to: "/jobs/$id", params: { id: res.id } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit");
    } finally {
      setSubmitting(false);
    }
  }

  const effectiveHandoffOptions = selected?.handoff_mode === "digital"
    ? (["digital"] as const)
    : selected?.handoff_mode === "pickup"
    ? (["pickup"] as const)
    : (["digital", "pickup"] as const);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex items-center gap-2 text-sm text-muted-foreground">
        {[1, 2, 3, 4, 5].map((n) => (
          <div key={n} className="flex flex-1 items-center gap-2">
            <div className={`grid h-7 w-7 place-items-center rounded-full text-xs font-semibold ${step >= n ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
              {step > n ? <Check className="h-3.5 w-3.5" /> : n}
            </div>
            {n < 5 && <div className={`h-px flex-1 ${step > n ? "bg-primary" : "bg-border"}`} />}
          </div>
        ))}
      </div>

      <Card className="shadow-elegant">
        <CardHeader>
          <CardTitle className="font-display text-2xl">
            {["State", "Service", "Documents", "Handoff & agent", "Review"][step - 1]}
          </CardTitle>
          <CardDescription>Step {step} of 5</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {step === 1 && (
            <RadioGroup value={state} onValueChange={(v) => setState(v as St)}>
              <div className="grid gap-3 sm:grid-cols-2">
                {STATES.map((s) => (
                  <label key={s} htmlFor={`s-${s}`} className={`flex cursor-pointer items-center justify-between rounded-lg border p-4 transition-colors ${state === s ? "border-primary bg-primary/5" : "border-border hover:bg-muted"}`}>
                    <div>
                      <div className="font-display text-lg font-semibold">{STATE_LABELS[s]}</div>
                      <div className="text-xs text-muted-foreground">{s}</div>
                    </div>
                    <RadioGroupItem value={s} id={`s-${s}`} />
                  </label>
                ))}
              </div>
            </RadioGroup>
          )}

          {step === 2 && (
            <div className="grid gap-3">
              {stateServices.length === 0 && <p className="text-muted-foreground">No services listed for this state yet.</p>}
              {stateServices.map((r) => (
                <label key={r.id} className={`cursor-pointer rounded-lg border p-4 transition-colors ${serviceTypeId === r.service_types?.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-display text-base font-semibold">{r.service_types?.name}</div>
                      {r.service_types?.description && <div className="mt-1 text-sm text-muted-foreground">{r.service_types.description}</div>}
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Badge variant="outline">{r.handoff_mode === "either" ? "Digital or pickup" : r.handoff_mode === "digital" ? "Digital" : "Pickup required"}</Badge>
                        {r.notes && <Badge variant="secondary">{r.notes}</Badge>}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-display text-xl font-semibold">{formatCents(r.base_fee_cents)}</div>
                      <div className="text-xs text-muted-foreground">Service fee</div>
                    </div>
                  </div>
                  <input type="radio" name="svc" value={r.service_types?.id} checked={serviceTypeId === r.service_types?.id} onChange={() => setServiceTypeId(r.service_types!.id)} className="sr-only" />
                </label>
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/50 p-4 text-sm">
                Enter reference info for each required document. In production you'd also upload photos here — for this v1 we capture reference IDs and details.
              </div>
              <div className="space-y-3">
                {requiredDocs.map((d) => (
                  <div key={d.key} className="space-y-1.5">
                    <Label htmlFor={d.key}>{d.label}</Label>
                    <Input
                      id={d.key}
                      placeholder="Reference # or note"
                      value={intake[d.key] ?? ""}
                      onChange={(e) => setIntake((s) => ({ ...s, [d.key]: e.target.value }))}
                      maxLength={200}
                    />
                  </div>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="vin">VIN (optional)</Label>
                  <Input id="vin" value={vin} onChange={(e) => setVin(e.target.value)} maxLength={20} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="plate">Plate # (optional)</Label>
                  <Input id="plate" value={plate} onChange={(e) => setPlate(e.target.value)} maxLength={20} />
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <div>
                <Label className="mb-2 block">Handoff</Label>
                <RadioGroup value={handoff} onValueChange={(v) => setHandoff(v as "digital" | "pickup")}>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {effectiveHandoffOptions.map((h) => (
                      <label key={h} className={`flex cursor-pointer flex-col rounded-lg border p-4 ${handoff === h ? "border-primary bg-primary/5" : "border-border hover:bg-muted"}`}>
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{h === "digital" ? "Fully digital" : "In-person pickup"}</span>
                          <RadioGroupItem value={h} />
                        </div>
                        <span className="mt-1 text-sm text-muted-foreground">
                          {h === "digital" ? "Upload docs; agent files electronically." : "A courier picks up your wet-ink documents."}
                        </span>
                      </label>
                    ))}
                  </div>
                </RadioGroup>
              </div>

              {handoff === "pickup" && (
                <div className="space-y-3 rounded-lg border border-border p-4">
                  <div className="font-medium">Pickup address</div>
                  <Input placeholder="Street address" value={pickupStreet} onChange={(e) => setPickupStreet(e.target.value)} maxLength={200} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input placeholder="City" value={pickupCity} onChange={(e) => setPickupCity(e.target.value)} maxLength={100} />
                    <Input placeholder="ZIP" value={pickupZip} onChange={(e) => setPickupZip(e.target.value)} maxLength={10} />
                  </div>
                </div>
              )}

              <div>
                <Label className="mb-2 block">Choose an agent</Label>
                <div className="grid gap-2">
                  <label className={`cursor-pointer rounded-lg border p-3 text-sm ${agencyId === null ? "border-primary bg-primary/5" : "border-border hover:bg-muted"}`}>
                    <input type="radio" checked={agencyId === null} onChange={() => setAgencyId(null)} className="sr-only" />
                    <div className="font-medium">Auto-match</div>
                    <div className="text-muted-foreground">AutoLink picks the best-fit agency in your area.</div>
                  </label>
                  {(agencies ?? []).map((a) => (
                    <label key={a.id} className={`cursor-pointer rounded-lg border p-3 text-sm ${agencyId === a.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted"}`}>
                      <input type="radio" checked={agencyId === a.id} onChange={() => setAgencyId(a.id)} className="sr-only" />
                      <div className="font-medium">{a.display_name}</div>
                      <div className="text-muted-foreground">{a.city ?? "—"} · {a.pickup_radius_miles} mi radius</div>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div className="rounded-lg border border-border p-4">
                <div className="grid gap-2 text-sm">
                  <div><span className="text-muted-foreground">State:</span> {STATE_LABELS[state as string]}</div>
                  <div><span className="text-muted-foreground">Service:</span> {selected?.service_types?.name}</div>
                  <div><span className="text-muted-foreground">Handoff:</span> {handoff}</div>
                  <div><span className="text-muted-foreground">Estimated fee:</span> {formatCents(selected?.base_fee_cents)}</div>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="notes">Anything else the agent should know?</Label>
                <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} rows={4} />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <Button variant="ghost" onClick={() => setStep((s) => Math.max(1, s - 1))} disabled={step === 1}>
              <ChevronLeft className="mr-1 h-4 w-4" /> Back
            </Button>
            {step < 5 ? (
              <Button onClick={() => setStep((s) => s + 1)} disabled={!canNext()}>
                Next <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={submit} disabled={submitting}>{submitting ? "Submitting…" : "Submit request"}</Button>
            )}
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
