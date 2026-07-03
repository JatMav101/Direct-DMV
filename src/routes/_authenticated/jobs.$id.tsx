import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getJob, updateJobStatus, postJobMessage } from "@/lib/jobs.functions";
import { getMyRoles } from "@/lib/agencies.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STATE_LABELS, JOB_STATUS_LABELS, formatCents, formatDateTime } from "@/lib/format";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, MessageSquare } from "lucide-react";

export const Route = createFileRoute("/_authenticated/jobs/$id")({
  head: () => ({ meta: [{ title: "Job details — AutoLink" }, { name: "robots", content: "noindex" }] }),
  component: JobDetail,
});

const AGENT_STATUSES = [
  "agent_accepted",
  "docs_in_review",
  "info_requested",
  "pickup_scheduled",
  "picked_up",
  "at_dmv",
  "completed",
  "delivered",
  "rejected",
  "on_hold",
] as const;

function JobDetail() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const getFn = useServerFn(getJob);
  const rolesFn = useServerFn(getMyRoles);
  const updateFn = useServerFn(updateJobStatus);
  const msgFn = useServerFn(postJobMessage);

  const { data, isLoading } = useQuery({ queryKey: ["job", id], queryFn: () => getFn({ data: { id } }) });
  const { data: rolesData } = useQuery({ queryKey: ["my-roles"], queryFn: () => rolesFn(), staleTime: 60_000 });

  const [nextStatus, setNextStatus] = useState<string>("");
  const [msgBody, setMsgBody] = useState("");

  const updateMut = useMutation({
    mutationFn: (to: string) => updateFn({ data: { id, to_status: to as (typeof AGENT_STATUSES)[number] } }),
    onSuccess: () => { toast.success("Status updated"); qc.invalidateQueries({ queryKey: ["job", id] }); qc.invalidateQueries({ queryKey: ["agency-inbox"] }); qc.invalidateQueries({ queryKey: ["my-jobs"] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });
  const msgMut = useMutation({
    mutationFn: (body: string) => msgFn({ data: { job_id: id, body } }),
    onSuccess: () => { setMsgBody(""); qc.invalidateQueries({ queryKey: ["job", id] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  if (isLoading) return <main className="mx-auto max-w-4xl px-6 py-10 text-muted-foreground">Loading…</main>;
  if (!data) return <main className="mx-auto max-w-4xl px-6 py-10">Not found.</main>;

  const { job, stateService, events, messages } = data;
  const isAgentMember = (rolesData?.agencies ?? []).some((a) => a.agency_id === job.agency_id);
  const requiredDocs = Array.isArray(stateService?.required_documents) ? (stateService!.required_documents as { key: string; label: string }[]) : [];
  const intakeData = (job.intake_data ?? {}) as Record<string, string>;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/dashboard" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to dashboard
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm text-muted-foreground">{job.job_number}</span>
            <Badge variant="outline">{STATE_LABELS[job.state]}</Badge>
          </div>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">{job.service_types?.name ?? "Service"}</h1>
          <p className="mt-1 text-muted-foreground">
            {job.agencies?.display_name ? `Agent: ${job.agencies.display_name}` : "Awaiting agent assignment"}
          </p>
        </div>
        <div className="text-right">
          <Badge className="text-sm">{JOB_STATUS_LABELS[job.status] ?? job.status}</Badge>
          <div className="mt-1 text-sm text-muted-foreground">Estimated fee: {formatCents(job.quoted_fee_cents)}</div>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-base">Required documents</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {requiredDocs.length === 0 && <p className="text-sm text-muted-foreground">No document requirements listed.</p>}
              {requiredDocs.map((d) => (
                <div key={d.key} className="flex items-center justify-between border-b border-border pb-2 last:border-0">
                  <div className="text-sm">{d.label}</div>
                  <div className="text-sm text-muted-foreground">{intakeData[d.key] ? `Ref: ${intakeData[d.key]}` : "Missing"}</div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><MessageSquare className="h-4 w-4" /> Messages</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                {messages.length === 0 && <p className="text-sm text-muted-foreground">No messages yet.</p>}
                {messages.map((m) => (
                  <div key={m.id} className="rounded-lg border border-border bg-muted/40 p-3">
                    <div className="text-xs text-muted-foreground">{formatDateTime(m.created_at)}</div>
                    <div className="mt-1 whitespace-pre-wrap text-sm">{m.body}</div>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <Textarea value={msgBody} onChange={(e) => setMsgBody(e.target.value)} placeholder="Ask a question or share an update…" maxLength={2000} rows={3} />
                <div className="flex justify-end">
                  <Button size="sm" onClick={() => msgMut.mutate(msgBody)} disabled={!msgBody.trim() || msgMut.isPending}>Send</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {isAgentMember && (
            <Card className="shadow-card">
              <CardHeader><CardTitle className="text-base">Agent actions</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <Select value={nextStatus} onValueChange={setNextStatus}>
                  <SelectTrigger><SelectValue placeholder="Change status…" /></SelectTrigger>
                  <SelectContent>
                    {AGENT_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>{JOB_STATUS_LABELS[s]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button className="w-full" disabled={!nextStatus || updateMut.isPending} onClick={() => updateMut.mutate(nextStatus)}>Update status</Button>
              </CardContent>
            </Card>
          )}

          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-base">Activity</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {events.length === 0 && <p className="text-sm text-muted-foreground">No activity yet.</p>}
              {events.map((e) => (
                <div key={e.id} className="border-l-2 border-primary pl-3 text-sm">
                  <div className="text-muted-foreground">{formatDateTime(e.created_at)}</div>
                  <div>
                    {e.event_type === "status_change"
                      ? `Status → ${JOB_STATUS_LABELS[e.to_status ?? ""] ?? e.to_status}`
                      : e.event_type}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
