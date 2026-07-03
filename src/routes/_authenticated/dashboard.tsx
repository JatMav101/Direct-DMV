import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listMyJobs } from "@/lib/jobs.functions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { JOB_STATUS_LABELS, STATE_LABELS, formatDateTime, formatCents } from "@/lib/format";
import { Plus, FileText } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Your dashboard — AutoLink" }, { name: "robots", content: "noindex" }] }),
  component: Dashboard,
});

function Dashboard() {
  const fn = useServerFn(listMyJobs);
  const { data, isLoading } = useQuery({ queryKey: ["my-jobs"], queryFn: () => fn() });

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Your requests</h1>
          <p className="mt-1 text-muted-foreground">Track every DMV job you've submitted.</p>
        </div>
        <Button asChild size="lg">
          <Link to="/jobs/new"><Plus className="mr-2 h-4 w-4" /> New request</Link>
        </Button>
      </div>

      <Card className="mt-8 shadow-card">
        <CardHeader>
          <CardTitle className="text-base">All jobs</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-12 text-center text-muted-foreground">Loading…</div>
          ) : !data || data.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <div className="grid h-12 w-12 place-items-center rounded-full bg-muted"><FileText className="h-5 w-5 text-muted-foreground" /></div>
              <p className="text-muted-foreground">You haven't submitted any DMV requests yet.</p>
              <Button asChild><Link to="/jobs/new">Start your first request</Link></Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {data.map((j) => (
                <Link
                  key={j.id}
                  to="/jobs/$id"
                  params={{ id: j.id }}
                  className="flex items-center justify-between gap-4 py-4 transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{j.job_number}</span>
                      <Badge variant="outline">{STATE_LABELS[j.state]}</Badge>
                    </div>
                    <div className="mt-1 truncate font-medium">{j.service_types?.name ?? "Service"}</div>
                    <div className="mt-1 text-sm text-muted-foreground">
                      {j.agencies?.display_name ? `Assigned to ${j.agencies.display_name}` : "Awaiting agent"} · Submitted {formatDateTime(j.submitted_at ?? j.created_at)}
                    </div>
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
    </main>
  );
}
