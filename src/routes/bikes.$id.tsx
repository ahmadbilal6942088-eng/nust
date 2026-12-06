import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { HardHat, MapPin, MessageCircle, ShieldCheck, Fuel } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { pkr, quote, tierLabel, tierUnit, type Tier } from "@/lib/format";
import { rideEndsAt } from "@/lib/ride";
import bikePhoto from "@/assets/hostel-bike-stand.jpg";
import { useEvidenceUrls } from "@/lib/host-media";
import { DEFAULT_SECURITY_DEPOSIT } from "@/lib/listing-rules";
import { useRenterVerification } from "@/components/RenterVerification";
import { TermsDialog, useTerms } from "@/components/TermsGate";

export const Route = createFileRoute("/bikes/$id")({
  head: () => ({ meta: [
    { title: "Bike details | CampusRide" },
    { name: "description", content: "See rates, safety details and book this student-hosted motorcycle." },
    { property: "og:title", content: "Bike details | CampusRide" },
    { property: "og:description", content: "Book a verified student-hosted motorcycle on campus." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: BikePage,
});

function BikePage() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tier, setTier] = useState<Tier>("daily");
  const [qtyText, setQtyText] = useState("1");
  const qty = Math.max(1, Math.min(72, Math.floor(Number(qtyText)) || 1));
  const [start, setStart] = useState("");
  const [busy, setBusy] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const verification = useRenterVerification();
  const { accepted: termsAccepted, loading: termsLoading } = useTerms("renter");

  const { data: bike, isLoading } = useQuery({ queryKey: ["bike", id], queryFn: async () => {
    const { data } = await supabase.from("bikes").select("*").eq("id", id).maybeSingle();
    return data;
  } });
  const { data: host } = useQuery({ enabled: !!bike, queryKey: ["profile", bike?.owner_id], queryFn: async () => {
    if (!bike) return null;
    const { data } = await supabase.from("profiles").select("full_name").eq("id", bike.owner_id).maybeSingle();
    return data;
  } });
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: async () => (await supabase.from("platform_settings").select("*").eq("id", 1).single()).data });

  const { data: photoUrls = {} } = useEvidenceUrls(bike?.bike_photo_paths ?? []);

  if (isLoading) return <p className="page-width py-16 text-muted-foreground">Loading…</p>;
  if (!bike) return <div className="page-width py-16"><h1 className="text-2xl font-semibold">Bike not found</h1><Link to="/" className="text-primary underline">Back to bikes</Link></div>;

  const rate = Number(tier === "hourly" ? bike.hourly_rate : tier === "daily" ? bike.daily_rate : bike.weekend_rate);
  const commissionPct = Number(settings?.commission_pct ?? 15);
  const qt = quote(rate, qty, commissionPct);
  const isOwner = user?.id === bike.owner_id;

  const book = async () => {
    if (!user) return navigate({ to: "/auth" });
    if (!termsAccepted) { setShowTerms(true); return; }
    if (verification.data?.status !== "approved") { toast.error("Complete renter verification in Settings and wait for admin approval"); return; }
    if (bike.approval_status !== "approved") { toast.error("This listing is awaiting approval"); return; }
    if (!start) { toast.error("Choose a pickup time"); return; }
    setBusy(true);
    const { error } = await supabase.from("bookings").insert({ bike_id: bike.id, renter_id: user.id, owner_id: bike.owner_id, tier, quantity: qty, start_at: new Date(start).toISOString() });
    setBusy(false);
    if (error) {
      if (/accept.*renter.*terms/i.test(error.message)) { setShowTerms(true); return; }
      toast.error(error.message); return;
    }
    toast.success("Request sent to the host");
    navigate({ to: "/trips" });
  };

  return (
    <div className="page-width py-8">
      <h1 className="text-3xl font-semibold">{bike.title}</h1>
      <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="size-4" />{bike.location}</p>
      <img src={(bike.bike_photo_paths[0] ? photoUrls[bike.bike_photo_paths[0]] : undefined) || bike.image_url || bikePhoto} alt={bike.title} className="mt-6 aspect-[2/1] w-full rounded-xl object-cover" />
      {bike.bike_photo_paths.length > 1 && <div className="mt-3 grid grid-cols-3 gap-3">{bike.bike_photo_paths.slice(1).map(path => photoUrls[path] && <a key={path} href={photoUrls[path]} target="_blank" rel="noreferrer"><img src={photoUrls[path]} alt={`${bike.title} inspection photo`} className="aspect-[4/3] w-full rounded-lg object-cover" /></a>)}</div>}
      {bike.approval_status !== 'approved' && <p className="mt-4 border-l-4 border-primary bg-muted p-3 text-sm">{bike.approval_status === 'rejected' ? 'Changes requested' : 'Awaiting admin review'} — this listing is not public and cannot be booked.</p>}
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="flex items-center justify-between border-b border-border pb-6">
            <div><h2 className="text-xl font-semibold">{bike.model || "Motorcycle"} hosted by {host?.full_name || "a student"}</h2><p className="text-sm text-muted-foreground">{bike.approval_status === "approved" ? "ID, licence and bike photos reviewed" : "Host verification pending"}</p></div>
            {!isOwner && <Button variant="outline" className="rounded-full" onClick={() => user ? navigate({ to: "/messages", search: { with: bike.owner_id, bike: bike.id } }) : navigate({ to: "/auth" })}><MessageCircle />Chat with owner</Button>}
          </div>
          <ul className="space-y-5 border-b border-border py-6 text-sm">
            <li className="flex gap-4"><HardHat className="size-6 text-primary" /><div><p className="font-medium">{bike.helmet_included ? "Certified helmet included" : "Bring your own helmet"}</p><p className="text-muted-foreground">Safety gear is part of every ride.</p></div></li>
            <li className="flex gap-4"><Fuel className="size-6 text-primary" /><div><p className="font-medium">Same-to-same fuel</p><p className="text-muted-foreground">Return at or above the recorded fuel level, verified with photos.</p></div></li>
            <li className="flex gap-4"><ShieldCheck className="size-6 text-primary" /><div><p className="font-medium">Refundable deposit {pkr(settings?.security_deposit ?? DEFAULT_SECURITY_DEPOSIT)}</p><p className="text-muted-foreground">Collected before key handoff, returned after inspection.</p></div></li>
          </ul>
          <p className="whitespace-pre-line py-6 leading-relaxed">{bike.description || "No description yet."}</p>
        </div>
        <aside className="h-fit rounded-lg border border-border bg-card p-6 lg:sticky lg:top-24">
          <p><span className="text-2xl font-semibold">{pkr(rate)}</span> <span className="text-muted-foreground">/ {tier === "hourly" ? "hour" : tier === "daily" ? "day" : "holiday day"}</span></p>
          <div className="mt-4 grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 text-xs">
            {(["hourly", "daily", "weekend"] as Tier[]).map((t) => (
              <Button variant="ghost" key={t} onClick={() => setTier(t)} className={`rounded-md px-2 py-2 font-medium ${tier === t ? "bg-background shadow-sm" : "text-muted-foreground"}`}>{tierLabel[t].split(" ")[0]}</Button>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div><Label htmlFor="start">Pickup</Label><Input id="start" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></div>
            <div><Label htmlFor="qty">Number of {tierUnit[tier]}</Label><Input id="qty" type="number" min={1} max={72} value={qtyText} onChange={(e) => setQtyText(e.target.value)} onBlur={() => setQtyText(String(qty))} /></div>
          </div>
          {start && <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-sm">Return by <span className="font-medium">{rideEndsAt(new Date(start).toISOString(), tier, qty).toLocaleString()}</span> — {tier === "hourly" ? `${qty} hour${qty > 1 ? "s" : ""}` : `${qty} × 24 hours`} from pickup.</p>}
          <Button className="mt-5 h-12 w-full rounded-lg text-base" disabled={busy || termsLoading || isOwner || !bike.available || bike.approval_status !== "approved"} onClick={book}>{bike.approval_status !== "approved" ? "Awaiting approval" : isOwner ? "This is your bike" : bike.available ? "Request to book" : "Currently unavailable"}</Button>
          <dl className="mt-5 space-y-2 text-sm">
            <div className="flex justify-between gap-3"><dt>Bike rental price · {pkr(rate)} × {qty}</dt><dd className="shrink-0">{pkr(qt.rental)}</dd></div>
            <div className="flex justify-between border-t border-border pt-3 font-semibold"><dt>Total</dt><dd>{pkr(qt.total)}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">{commissionPct}% of the bike rental price is the platform fee, deducted from the owner's payout — not added to your payment.</p>
          <p className="mt-3 text-xs text-muted-foreground">Excludes fuel and the refundable deposit. Final price is confirmed when you send the request.</p>
          {user && verification.data?.status !== "approved" && <p className="mt-3 text-sm">Renter verification {verification.data?.status === "pending" ? "awaits admin approval" : "is required"}. <Link to="/settings" className="text-primary underline">Open Settings</Link></p>}
          {user && <Button variant="link" className="mt-2 h-auto p-0 text-xs" onClick={() => setShowTerms(true)}>Review renter terms &amp; conditions</Button>}
        </aside>
      </div>
      {showTerms && <TermsDialog kind="renter" onDecline={() => setShowTerms(false)} onAccepted={() => setShowTerms(false)} />}
    </div>
  );
}
