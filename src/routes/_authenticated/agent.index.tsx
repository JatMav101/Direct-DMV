import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listAgencyInbox } from "@/lib/jobs.functions";
import { listMyAgencies } from "@/lib/agencies.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { JOB_STATUS_LABELS, STATE_LABELS, formatDateTime, formatCents, LICENSE_TYPE_LABELS } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/agent/")({
  head: () => ({ meta: [{ title: "Agent workspace — AutoLink" }, { name: "robots", content: "noindex" }] }),
  component: AgentWorkspace,
});

function AgentWorkspace() {
  const inboxFn = useServerFn(listAgencyInbox);
  const agenciesFn = useServerFn(listMyAgencies);
  const { data: inbox, isLoading } = useQuery({ queryKey: ["agency-inbox"], queryFn: () => inboxFn() });
  const { data: agencies } = useQuery({ queryKey: ["my-agencies"], queryFn: () => agenciesFn() });

  const hasAny = (agencies ?? []).length > 0;

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold tracking-tight">Agent workspace</h1>
      <p className="mt-1 text-muted-foreground">Jobs assigned to your agency.</p>

      {!hasAny ? (
        <Card className="mt-8 shadow-card">
          <CardContent className="flex flex-col items-start gap-4 p-8">
            <p>You aren't a member of an agency yet.</p>
            <Button asChild><Link to="/agent/onboard">Apply as an agent</Link></Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(agencies ?? []).map((a) => (
              <Card key={a.id} className="shadow-card">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="font-display font-semibold">{a.display_name}</div>
                    <Badge variant={a.status === "approved" ? "default" : "secondary"}>{a.status}</Badge>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">{LICENSE_TYPE_LABELS[a.license_type] ?? a.license_type}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="mt-8 shadow-card">
            <CardHeader><CardTitle className="text-base">Inbox</CardTitle></CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="py-12 text-center text-muted-foreground">Loading…</div>
              ) : !inbox || inbox.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground">No incoming jobs yet.</div>
              ) : (
                <div className="divide-y divide-border">
                  {inbox.map((j) => (
                    <Link key={j.id} to="/jobs/$id" params={{ id: j.id }} className="flex items-center justify-between gap-4 py-4 hover:bg-muted/40">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-muted-foreground">{j.job_number}</span>
                          <Badge variant="outline">{STATE_LABELS[j.state]}</Badge>
                        </div>
                        <div className="mt-1 font-medium">{j.service_types?.name}</div>
                        <div className="mt-1 text-sm text-muted-foreground">Submitted {formatDateTime(j.submitted_at)}</div>
                      </div>
                      <div className="text-right">
                        <Badge>{JOB_STATUS_LABELS[j.status] ?? j.status}</Badge>
                        <div className="mt-1 text-sm text-muted-foreground">{formatCents(j.quoted_fee_cents)}</div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </main>
  );
}
