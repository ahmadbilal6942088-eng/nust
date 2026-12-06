import { useQuery } from "@tanstack/react-query";
import { Mail, Info } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { pkr } from "@/lib/format";
import { renterThankYou, hostThankYou, sampleRide, type PartyEmail, type RideContext } from "@/lib/thank-you-email";

function EmailCard({ email }: { email: PartyEmail }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="space-y-1 border-b border-border bg-muted/50 px-4 py-3 text-xs">
        <p><span className="inline-block w-14 text-muted-foreground">From</span>{email.from}</p>
        <p><span className="inline-block w-14 text-muted-foreground">To</span>{email.to}</p>
        <p><span className="inline-block w-14 text-muted-foreground">Subject</span><b>{email.subject}</b></p>
      </div>
      <pre className="whitespace-pre-wrap px-4 py-4 font-sans text-sm leading-relaxed">{email.body}</pre>
    </div>
  );
}

export function ThankYouEmailPreview() {
  const { user, isAdmin } = useAuth();

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => (await supabase.from("platform_settings").select("commission_pct, security_deposit").eq("id", 1).single()).data,
  });

  const { data: trip } = useQuery({
    enabled: !!user,
    queryKey: ["thank-you-trip", user?.id],
    queryFn: async () => {
      const { data: b } = await supabase
        .from("bookings")
        .select("id, tier, quantity, start_at, end_at, rental_price, commission, host_payout, renter_id, owner_id, bikes(title)")
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!b) return null;
      const { data: people } = await supabase.from("profiles").select("id, full_name").in("id", [b.renter_id, b.owner_id]);
      const name = (id: string) => people?.find((p) => p.id === id)?.full_name?.trim() || "a CampusRide member";
      return {
        bikeTitle: b.bikes?.title ?? "a bike",
        renterName: name(b.renter_id),
        hostName: name(b.owner_id),
        tier: b.tier as RideContext["tier"],
        quantity: b.quantity,
        startAt: b.start_at,
        endAt: b.end_at ?? b.start_at,
        rental: Number(b.rental_price),
        commission: Number(b.commission),
        hostPayout: Number(b.host_payout),
      };
    },
  });

  const pct = Number(settings?.commission_pct ?? 15);
  const deposit = Number(settings?.security_deposit ?? 1000);
  const ctx: RideContext = trip
    ? { ...sampleRide(pct, deposit), ...trip, commissionPct: pct, deposit }
    : sampleRide(pct, deposit);

  if (!isAdmin) return null;

  return (
    <section className="mt-6 rounded-xl border border-border p-6">
      <h2 className="flex items-center gap-2 font-semibold"><Mail className="size-4 text-primary" />Thank-you email</h2>
      <p className="text-sm text-muted-foreground">
        The formal note that goes out the moment a ride finishes — once the owner has inspected the bike and tapped
        "Bike received". Both people get their own version.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <Badge variant={trip ? "default" : "secondary"}>{trip ? `Live context: ${ctx.bikeTitle}` : "Sample ride: one-day rental"}</Badge>
        <span className="text-muted-foreground">
          Deposit {pkr(deposit)} · commission {pct}% — both read from your live settings.
        </span>
      </div>

      <Tabs defaultValue="renter" className="mt-4">
        <TabsList>
          <TabsTrigger value="renter">What the renter receives</TabsTrigger>
          <TabsTrigger value="host">What the bike owner receives</TabsTrigger>
        </TabsList>
        <TabsContent value="renter" className="mt-4"><EmailCard email={renterThankYou(ctx)} /></TabsContent>
        <TabsContent value="host" className="mt-4"><EmailCard email={hostThankYou(ctx)} /></TabsContent>
      </Tabs>

      <p className="mt-4 flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" />
        {trip
          ? "This is filled in from a completed trip in your app. When a real ride finishes, each person's own name, bike, dates and amounts go into their copy."
          : "Filled in with a sample one-day rental so you can read it exactly as it will arrive. As soon as a real ride completes, both copies switch to that trip's own details."}
      </p>
    </section>
  );
}
