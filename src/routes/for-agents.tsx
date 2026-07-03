import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const Route = createFileRoute("/for-agents")({
  head: () => ({
    meta: [
      { title: "For agents — AutoLink" },
      { name: "description", content: "Grow your third-party DMV agency. AutoLink routes qualified customers to your licensed agency in NY, CA, AZ, or LA." },
      { property: "og:title", content: "AutoLink for third-party DMV agents" },
      { property: "og:description", content: "Reach more customers as a licensed PSB, ATP, ATC, PTA, or BPA partner." },
    ],
  }),
  component: ForAgents,
});

function ForAgents() {
  return (
    <main>
      <section className="gradient-hero py-20 text-primary-foreground">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h1 className="font-display text-5xl font-bold tracking-tight sm:text-6xl">Grow your agency without growing your storefront.</h1>
          <p className="mt-6 text-lg text-primary-foreground/85">
            AutoLink sends qualified, pre-verified DMV jobs to your licensed agency. You do what you're already licensed to do — we handle intake, document prep, and customer communication.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90">
              <Link to="/agent/onboard">Apply to join</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            { t: "Any licensed agency", b: "PSB / PSP (NY), Registration Service / BPA (CA), ATP (AZ), ATC / PTA (LA). If your state authorizes you, we support you." },
            { t: "Pre-cleaned intakes", b: "We check documents against state-specific checklists before jobs ever hit your inbox. No missing IDs, no wrong forms." },
            { t: "You keep the DMV relationship", b: "AutoLink is the intake and orchestration layer. Filing and DMV access stay entirely with your licensed agency." },
          ].map((f) => (
            <Card key={f.t} className="shadow-card">
              <CardContent className="p-6">
                <h3 className="font-display text-xl font-semibold">{f.t}</h3>
                <p className="mt-2 text-muted-foreground">{f.b}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-t border-border bg-secondary py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-bold">Application review</h2>
          <p className="mt-3 text-muted-foreground">
            Every agency is manually reviewed by AutoLink admins. We verify your license number with the issuing state before you go live. Approval usually takes 1–3 business days.
          </p>
          <Button asChild size="lg" className="mt-8">
            <Link to="/agent/onboard">Start your application</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
