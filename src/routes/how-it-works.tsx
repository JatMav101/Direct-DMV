import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent } from "@/components/ui/card";

export const Route = createFileRoute("/how-it-works")({
  head: () => ({
    meta: [
      { title: "How it works — AutoLink" },
      { name: "description", content: "Four steps to skip the DMV: pick your service, upload documents, an authorized agent files it, you track status in real time." },
      { property: "og:title", content: "How AutoLink works" },
      { property: "og:description", content: "Skip the DMV line with licensed third-party agents." },
    ],
  }),
  component: HowItWorks,
});

function HowItWorks() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <h1 className="font-display text-5xl font-bold tracking-tight">How AutoLink works</h1>
      <p className="mt-4 text-lg text-muted-foreground">
        We're a mediator, not the DMV. Here's exactly what happens when you submit a request.
      </p>
      <div className="mt-12 space-y-6">
        {[
          { n: "01", t: "Pick your state and service", b: "Choose from registration renewal, new registration, title transfer, duplicate title, plate surrender, or lien release. We only show services legal in your state." },
          { n: "02", t: "Fill an intake form we prepared", b: "Every service has a document checklist based on your state's rules. Upload photos of your ID, insurance, current title, etc. — right from your phone." },
          { n: "03", t: "Choose digital or pickup", b: "Registration renewals are usually 100% digital. Title transfers typically need original wet-ink documents, so we'll schedule a courier pickup." },
          { n: "04", t: "A licensed agent takes over", b: "We route your job to a state-authorized third-party agent (PSB, ATP, ATC, BPA partner, etc.). They prepare and file the paperwork with the DMV on your behalf." },
          { n: "05", t: "Track status in real time", b: "You'll see the job move through statuses: submitted → accepted → at DMV → completed. Any question the agent has for you appears in your dashboard." },
          { n: "06", t: "Receive completed paperwork", b: "New plates and stickers arrive by mail or pickup. Digital documents (stamped titles, completed forms) show up in your dashboard." },
        ].map((s) => (
          <Card key={s.n} className="shadow-card">
            <CardContent className="flex gap-6 p-6">
              <div className="font-display text-4xl font-bold text-accent">{s.n}</div>
              <div>
                <h2 className="font-display text-xl font-semibold">{s.t}</h2>
                <p className="mt-2 text-muted-foreground">{s.b}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </main>
  );
}
