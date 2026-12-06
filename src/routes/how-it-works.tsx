import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Camera, Fuel, HardHat, MessageCircle, Smartphone, Wallet, Wrench } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { pkr, quote } from "@/lib/format";
import { DEFAULT_SECURITY_DEPOSIT } from "@/lib/listing-rules";

export const Route = createFileRoute("/how-it-works")({
  head: () => ({ meta: [
    { title: "How it works | CampusRide" },
    { name: "description", content: "Verification, fuel policy, pricing tiers, safety and liability on CampusRide." },
    { property: "og:title", content: "How it works | CampusRide" },
    { property: "og:description", content: "Trusted student-to-student bike rentals, explained." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: HowPage,
});

const steps = [
  { icon: BadgeCheck, t: "Multi-layer verification", d: "Renters verify a driving license; hosts and renters both verify an active student ID and hostel residency." },
  { icon: MessageCircle, t: "Chat with the owner", d: "Message hosts live to agree pickup spot and timing before you book." },
  { icon: Camera, t: "360° inspection", d: "Both parties upload photos of fuel level, odometer and existing scratches before key exchange and after return." },
  { icon: Fuel, t: "Same-to-same fuel", d: "The renter pays all fuel and returns the bike at or above the recorded level, checked with timestamped gauge photos." },
  { icon: HardHat, t: "Safety gear included", d: "Every booking includes at least one certified helmet. Riding gear and phone mounts are optional add-ons." },
  { icon: Wrench, t: "Clear liability", d: "Hosts keep the bike roadworthy with valid registration. Renters cover challans, fuel and accidental damage." },
];

function HowPage() {
  const { data: s } = useQuery({ queryKey: ["settings"], queryFn: async () => (await supabase.from("platform_settings").select("*").eq("id", 1).single()).data });
  const pct = Number(s?.commission_pct ?? 15);
  const ex = quote(1500, 1, pct);
  const deposit = Number(s?.security_deposit ?? DEFAULT_SECURITY_DEPOSIT);
  return (
    <div className="page-width py-12">
      <h1 className="max-w-2xl text-4xl font-semibold">Trusted rides between students</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">Renters get affordable trips; hosts earn from bikes that would otherwise sit idle.</p>
      <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map(({ icon: I, t, d }) => (
          <div key={t}><I className="size-8 text-primary" /><h2 className="mt-3 font-semibold">{t}</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{d}</p></div>
        ))}
      </div>

      <section className="mt-16 grid gap-10 lg:grid-cols-2">
        <div>
          <h2 className="text-2xl font-semibold">Pricing tiers</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li><b>Hourly</b> — short campus or local errands.</li>
            <li><b>Daily (8–24 hours)</b> — a discounted fixed rate.</li>
            <li><b>Holidays</b> — holiday rates, charged per 24 hours.</li>
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">A refundable security deposit of {pkr(deposit)} is collected before handoff and returned after the post-ride inspection.</p>
        </div>
        <div className="space-y-6">
          <div className="rounded-xl border border-border p-6">
            <h2 className="flex items-center gap-2 font-semibold"><Wallet className="size-5 text-primary" />Example: what a renter pays for a one-day rental</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt>Daily rental price</dt><dd>{pkr(ex.rental)}</dd></div>
              <div className="flex justify-between"><dt>Refundable security deposit</dt><dd>+ {pkr(deposit)}</dd></div>
              <div className="flex justify-between border-t border-border pt-2 font-semibold"><dt>You pay at booking</dt><dd>{pkr(ex.rental + deposit)}</dd></div>
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">The {pkr(deposit)} deposit is returned in full once the owner confirms the bike came back in good shape.</p>
          </div>
          <div className="rounded-xl border border-border p-6">
            <h2 className="flex items-center gap-2 font-semibold"><Wallet className="size-5 text-primary" />Example: what a host earns from a one-day rental</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt>Your daily rental price</dt><dd>{pkr(ex.rental)}</dd></div>
              <div className="flex justify-between"><dt>Platform commission ({pct}%)</dt><dd>− {pkr(ex.commission)}</dd></div>
              <div className="flex justify-between border-t border-border pt-2 font-semibold"><dt>You receive</dt><dd>{pkr(ex.hostPayout)}</dd></div>
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">Host payouts are released after return and an approved inspection.</p>
          </div>
        </div>
      </section>

      <section className="mt-16 rounded-xl bg-muted p-8">
        <h2 className="flex items-center gap-2 text-xl font-semibold"><Smartphone className="size-5 text-primary" />Coming next: the mobile app</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">iOS and Android apps with automated ID checks, digital deposits and GPS trip tracking.</p>
      </section>
    </div>
  );
}
