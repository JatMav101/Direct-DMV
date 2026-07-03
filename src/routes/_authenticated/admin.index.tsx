import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listPendingAgencies, reviewAgency } from "@/lib/agencies.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LICENSE_TYPE_LABELS, STATE_LABELS, formatDateTime } from "@/lib/format";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [{ title: "Admin — AutoLink" }, { name: "robots", content: "noindex" }] }),
  component: Admin,
});

function Admin() {
  const listFn = useServerFn(listPendingAgencies);
  const reviewFn = useServerFn(reviewAgency);
  const qc = useQueryClient();

  const { data, isLoading, error } = useQuery({ queryKey: ["pending-agencies"], queryFn: () => listFn() });

  const mut = useMutation({
    mutationFn: (v: { id: string; decision: "approved" | "rejected" }) => reviewFn({ data: v }),
    onSuccess: () => { toast.success("Decision recorded"); qc.invalidateQueries({ queryKey: ["pending-agencies"] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold tracking-tight">Admin</h1>
      <p className="mt-1 text-muted-foreground">Review pending agency applications.</p>

      <Card className="mt-8 shadow-card">
        <CardHeader><CardTitle className="text-base">Pending applications</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-12 text-center text-muted-foreground">Loading…</div>
          ) : error ? (
            <div className="py-12 text-center text-destructive">{(error as Error).message}</div>
          ) : !data || data.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">No pending applications.</div>
          ) : (
            <div className="space-y-4">
              {data.map((a) => (
                <div key={a.id} className="rounded-lg border border-border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="font-display text-lg font-semibold">{a.display_name}</div>
                      <div className="text-sm text-muted-foreground">{a.legal_name}</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Badge variant="outline">{STATE_LABELS[a.primary_state]}</Badge>
                        <Badge variant="secondary">{LICENSE_TYPE_LABELS[a.license_type]}</Badge>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                        <dt className="text-muted-foreground">License #</dt><dd className="font-mono">{a.license_number}</dd>
                        <dt className="text-muted-foreground">Contact</dt><dd>{a.contact_email}</dd>
                        <dt className="text-muted-foreground">Applied</dt><dd>{formatDateTime(a.created_at)}</dd>
                        <dt className="text-muted-foreground">Coverage ZIPs</dt><dd>{(a.coverage_zips ?? []).length}</dd>
                      </dl>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={() => mut.mutate({ id: a.id, decision: "rejected" })} disabled={mut.isPending}>Reject</Button>
                      <Button onClick={() => mut.mutate({ id: a.id, decision: "approved" })} disabled={mut.isPending}>Approve</Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
