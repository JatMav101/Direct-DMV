import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, Clock, FileCheck2, Truck, ShieldCheck, Building2 } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Landing,
});

const states = [
  { code: "NY", name: "New York", license: "PSB / PSP" },
  { code: "CA", name: "California", license: "Registration Service / BPA" },
  { code: "AZ", name: "Arizona", license: "Authorized Third Party" },
  { code: "LA", name: "Louisiana", license: "ATC / Public Tag Agent" },
];

const services = [
  "Registration renewal",
  "New vehicle registration",
  "Title transfer",
  "Duplicate title",
  "Plate surrender",
  "Lien release update",
];

function Landing() {
  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden gradient-hero text-primary-foreground">
        <div className="absolute inset-0 opacity-20" aria-hidden>
          <div className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-accent blur-3xl" />
          <div className="absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-accent blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
          <div className="max-w-3xl">
            <Badge variant="secondary" className="mb-6 bg-white/10 text-primary-foreground backdrop-blur">
              Licensed third-party DMV agents · NY · CA · AZ · LA
            </Badge>
            <h1 className="font-display text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
              Skip the DMV line.<br />
              <span className="text-accent">We handle the paperwork.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-lg text-primary-foreground/85 sm:text-xl">
              AutoLink connects you to authorized third-party DMV agents. Tell us what you need, upload your documents, and we'll prepare the paperwork, pick it up, and file it — so you don't have to.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90">
                <Link to="/jobs/new">Start a request</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-white/20 bg-transparent text-primary-foreground hover:bg-white/10">
                <Link to="/how-it-works">How it works</Link>
              </Button>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-6 text-sm text-primary-foreground/70">
              <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> State-licensed agents</span>
              <span className="flex items-center gap-2"><Clock className="h-4 w-4" /> Digital or in-person pickup</span>
              <span className="flex items-center gap-2"><FileCheck2 className="h-4 w-4" /> Real-time status</span>
            </div>
          </div>
        </div>
      </section>

      {/* Services */}
      <section className="border-b border-border bg-background py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-[1fr_2fr]">
            <div>
              <h2 className="font-display text-4xl font-bold tracking-tight">Everything you'd go to the DMV for.</h2>
              <p className="mt-4 text-muted-foreground">
                We work with licensed Private Service Bureaus, ATPs, ATCs, and BPA partners. Whatever your state calls them, they can file your paperwork on your behalf.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {services.map((s) => (
                <div key={s} className="flex items-center gap-3 rounded-lg border border-border bg-card p-4 shadow-card">
                  <div className="grid h-9 w-9 place-items-center rounded-md bg-primary text-primary-foreground">
                    <Check className="h-4 w-4" />
                  </div>
                  <span className="font-medium">{s}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-secondary py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-4xl font-bold tracking-tight">Four steps. No lines.</h2>
          </div>
          <div className="mt-14 grid gap-6 lg:grid-cols-4">
            {[
              { icon: FileCheck2, title: "Tell us what you need", body: "Pick your state and service. We'll show you exactly what documents to gather." },
              { icon: Truck, title: "Upload or arrange pickup", body: "Snap photos of your ID and title. Wet-ink docs? We'll schedule a courier." },
              { icon: Building2, title: "A licensed agent files it", body: "Your paperwork goes to an authorized third-party agent in your state." },
              { icon: ShieldCheck, title: "Track it in real time", body: "Watch the status change from submitted to completed. Get docs digitally." },
            ].map((step, i) => (
              <Card key={i} className="border-0 shadow-card">
                <CardContent className="p-6">
                  <div className="grid h-11 w-11 place-items-center rounded-lg bg-primary text-primary-foreground">
                    <step.icon className="h-5 w-5" />
                  </div>
                  <div className="mt-4 text-xs font-semibold uppercase tracking-wider text-accent">Step {i + 1}</div>
                  <h3 className="mt-1 font-display text-xl font-semibold">{step.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{step.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* States */}
      <section className="border-y border-border bg-background py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-4xl font-bold tracking-tight">Live in four states — more coming.</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {states.map((s) => (
              <div key={s.code} className="rounded-xl border border-border bg-card p-6 shadow-card">
                <div className="font-display text-5xl font-bold text-primary">{s.code}</div>
                <div className="mt-2 font-semibold">{s.name}</div>
                <div className="mt-1 text-sm text-muted-foreground">{s.license}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dual CTA */}
      <section className="bg-primary py-20 text-primary-foreground">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-8 backdrop-blur">
            <h3 className="font-display text-3xl font-bold">Are you an authorized agent?</h3>
            <p className="mt-3 text-primary-foreground/80">
              Join AutoLink and reach customers looking for the exact services you're licensed to provide. We route qualified jobs to your agency in minutes.
            </p>
            <Button asChild size="lg" className="mt-6 bg-accent text-accent-foreground hover:bg-accent/90">
              <Link to="/for-agents">Apply to join</Link>
            </Button>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-8 backdrop-blur">
            <h3 className="font-display text-3xl font-bold">Fleet or dealership?</h3>
            <p className="mt-3 text-primary-foreground/80">
              Handle registrations and titles for dozens or hundreds of vehicles with one dashboard, one invoice, and one team.
            </p>
            <Button asChild size="lg" variant="outline" className="mt-6 border-white/20 bg-transparent text-primary-foreground hover:bg-white/10">
              <Link to="/for-business">Talk to us</Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-border bg-background py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-display font-semibold text-foreground">
            <span className="inline-block h-5 w-5 rounded bg-primary" aria-hidden /> AutoLink
          </div>
          <div>© {new Date().getFullYear()} AutoLink. AutoLink is not the DMV.</div>
        </div>
      </footer>
    </main>
  );
}
