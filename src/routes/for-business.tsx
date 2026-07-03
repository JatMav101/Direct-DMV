import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/for-business")({
  head: () => ({
    meta: [
      { title: "For dealerships & fleets — AutoLink" },
      { name: "description", content: "Handle registrations, titles, and DMV paperwork for dozens or hundreds of vehicles with one AutoLink dashboard." },
      { property: "og:title", content: "AutoLink for dealerships and fleets" },
    ],
  }),
  component: ForBusiness,
});

function ForBusiness() {
  return (
    <main>
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="font-display text-5xl font-bold tracking-tight">One dashboard for every vehicle you touch.</h1>
        <p className="mt-6 text-lg text-muted-foreground">
          Dealerships, fleet operators, repair shops, and bike stores use AutoLink to run DMV paperwork at volume — with one contract, one invoice, and one team on their side.
        </p>
        <ul className="mt-10 space-y-4">
          {[
            "Add teammates and assign roles: owner, admin, member.",
            "Submit jobs individually or (coming soon) via CSV upload.",
            "Get consolidated monthly billing across all vehicles.",
            "Route to your preferred agency, or let AutoLink auto-match.",
            "REST API and webhooks for DMS integration (Phase 3).",
          ].map((l) => (
            <li key={l} className="flex gap-3 text-foreground">
              <span className="mt-1 inline-block h-2 w-2 rounded-full bg-accent" aria-hidden />
              {l}
            </li>
          ))}
        </ul>
        <div className="mt-10">
          <Button asChild size="lg"><Link to="/auth" search={{ mode: "signup", next: "/dashboard" }}>Create an account</Link></Button>
        </div>
      </section>
    </main>
  );
}
