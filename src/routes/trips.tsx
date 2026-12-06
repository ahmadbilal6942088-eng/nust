import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { RequireSignIn } from "@/components/SiteHeader";
import { pkr, tierUnit, type Tier } from "@/lib/format";
import { canCancelBooking, rideEndsAt, rideTimeRemaining, statusLabel } from "@/lib/ride";
import { PayBooking } from "@/components/PayBooking";
import { InspectionCard, UploadInspection } from "@/components/InspectionVideo";
import { CancellationRequest } from "@/components/CancellationRequest";
import { canRequestCancellation, cancellationClockTime } from "@/lib/review-rules";
import { sendRideThankYou } from "@/lib/thank-you.functions";

export const Route = createFileRoute("/trips")({
  head: () => ({ meta: [
    { title: "Trips & bookings | CampusRide" },
    { name: "description", content: "Track your rentals and respond to booking requests in real time." },
    { property: "og:title", content: "Trips & bookings | CampusRide" },
    { property: "og:description", content: "Your CampusRide trips and host requests." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: TripsPage,
});

function TripsPage() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  const { data = [] } = useQuery({ enabled: !!user, queryKey: ["bookings", user?.id], queryFn: async () => {
    if (!user) return [];
    const result = await supabase.from("bookings").select("*, bikes(title)").or(`renter_id.eq.${user.id},owner_id.eq.${user.id}`).order("created_at", { ascending: false });
    if (result.error) throw result.error;
    return result.data ?? [];
  } });

  const { data: cancellations = [] } = useQuery({ enabled: !!user, queryKey: ["cancellations", user?.id], refetchInterval: 15000, queryFn: async () => { const { data, error } = await supabase.from("cancellation_requests").select("*").order("created_at", { ascending: false }); if (error) throw error; return data ?? []; } });

  const partyIds = Array.from(new Set(data.flatMap((b) => [b.renter_id, b.owner_id])));
  const { data: names = {} } = useQuery({ enabled: partyIds.length > 0, queryKey: ["trip-names", partyIds.join(",")], queryFn: async () => Object.fromEntries(((await supabase.from("profiles").select("id, full_name").in("id", partyIds)).data ?? []).map((p) => [p.id, p.full_name])) as Record<string, string> });

  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("bookings-live").on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, () => qc.invalidateQueries({ queryKey: ["bookings"] })).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, qc]);
  const { data: inspections = [] } = useQuery({ enabled: !!user, queryKey: ["inspections", "mine", user?.id], queryFn: async () => (await supabase.from("booking_inspections").select("*").order("created_at", { ascending: false })).data ?? [] });
  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("inspections-live").on("postgres_changes", { event: "*", schema: "public", table: "booking_inspections" }, () => qc.invalidateQueries({ queryKey: ["inspections"] })).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, qc]);

  if (loading) return null;
  if (!user) return <RequireSignIn what="see your trips" />;

  const setStatus = async (id: string, status: string, extra: { return_note?: string } = {}) => {
    const { error } = await supabase.from("bookings").update({ status, ...extra }).eq("id", id);
    if (error) { toast.error(error.message); return false; }
    qc.invalidateQueries({ queryKey: ["bookings"] });
    if (status === "completed") {
      try { await sendRideThankYou({ data: { bookingId: id } }); } catch (e) { console.error(e); }
    }
    return true;
  };
  const endRide = async (id: string) => {
    if (!window.confirm("End your ride? The owner will then inspect the bike.")) return;
    if (await setStatus(id, "returned")) toast.success("Ride ended — waiting for the owner to inspect the bike");
  };
  const notReceived = async (id: string) => {
    const note = window.prompt("What's wrong? (e.g. bike not returned, damage, missing helmet)")?.trim();
    if (!note) { toast.error("Please add a note for the renter"); return; }
    if (await setStatus(id, "not_received", { return_note: note.slice(0, 500) })) toast.success("Renter notified");
  };
  const trips = data.filter((b) => b.renter_id === user.id);
  const requests = data.filter((b) => b.owner_id === user.id);

  const renderRow = (b: (typeof data)[number], asHost: boolean) => {
    const ends = b.ride_started_at ? rideEndsAt(b.ride_started_at, b.tier, b.quantity) : b.end_at ? new Date(b.end_at) : rideEndsAt(b.start_at, b.tier, b.quantity);
    const overdue = b.status === "active" && now >= ends.getTime();
    const cancellation = cancellations.find(r => r.booking_id === b.id);
    const latest = (k: string) => inspections.find((i) => i.booking_id === b.id && i.kind === k);
    const pick = latest("pickup"), ret = latest("return");
    const vStatus = (i?: { status: string; owner_note: string }) => !i ? "not shared yet" : i.status === "approved" ? "approved ✓" : i.status === "rejected" ? `re-record requested — ${i.owner_note}` : "waiting for owner approval";
    const chat = { to: "/messages" as const, search: { with: asHost ? b.renter_id : b.owner_id, bike: b.bike_id } };
    return (
    <li key={b.id} className="rounded-xl border border-border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/bikes/$id" params={{ id: b.bike_id }} className="font-semibold hover:underline">{b.bikes?.title ?? "Bike"}</Link>
          <p className="text-sm">{asHost ? "Renter" : "Owner"}: <b>{names[asHost ? b.renter_id : b.owner_id] || (asHost ? "Renter" : "Bike owner")}</b></p>
          <p className="text-sm text-muted-foreground">Scheduled pickup: {new Date(b.start_at).toLocaleString()} · {b.quantity} {tierUnit[b.tier as Tier]}</p>
          {canCancelBooking(b.status) && <p className="mt-1 text-sm">Booked ride duration: {rideTimeRemaining(rideEndsAt(b.start_at, b.tier, b.quantity), new Date(b.start_at).getTime())}. Timer starts at key handover.</p>}
          {b.ride_started_at && <p className="mt-1 text-sm">Ride started: {new Date(b.ride_started_at).toLocaleString()} · Return by: {ends.toLocaleString()}</p>}
          {b.status === "active" && <p className="mt-2 text-sm font-semibold">{overdue ? "Return due now" : `Time remaining: ${rideTimeRemaining(ends, now)}`}</p>}
          {b.status === "confirmed" && <p className="mt-2 text-sm">{asHost ? "Approve the pickup video, then hand over the keys to start the ride timer." : "Waiting for pickup video approval and key handover. The timer starts when the owner hands over the keys."}</p>}
          {b.cancelled_at && <p className="mt-1 text-sm">Cancellation approved: {new Date(b.cancelled_at).toLocaleString()} · Timer stopped with {rideTimeRemaining(ends, cancellationClockTime(now, b.cancelled_at))} remaining. Arrange bike return and any refund with CampusRide.</p>}
           {b.returned_at && <p className="mt-1 text-sm">Ride ended: {new Date(b.returned_at).toLocaleString()}</p>}
        </div>
        <Badge variant={b.status === "not_received" ? "destructive" : b.status === "confirmed" || b.status === "active" || b.status === "returned" ? "default" : "secondary"}>{statusLabel[b.status] ?? b.status}</Badge>
      </div>
      {overdue && !asHost && <div className="mt-3 rounded-lg border border-primary bg-primary/10 p-3 text-sm"><b>Your booked time is up.</b> Return the bike to the owner and tap <b>End ride</b>.</div>}
      {overdue && asHost && <p className="mt-3 text-sm text-muted-foreground">Booked time is up — waiting for the renter to end the ride.</p>}
      {b.status === "returned" && <p className="mt-3 text-sm">{asHost ? "The renter ended the ride. Inspect the bike, then confirm below." : "Ride ended. Waiting for the owner to inspect the bike."}</p>}
      {["requested", "confirmed", "active", "returned", "not_received", "completed"].includes(b.status) && (
        <div className="mt-3 rounded-lg border border-border p-3 text-sm">
          <p><b>360° pickup video:</b> {vStatus(pick)}</p>
          {["active", "returned", "not_received", "completed"].includes(b.status) && <p><b>360° return video:</b> {vStatus(ret)}</p>}
          <p className="mt-1 text-xs text-muted-foreground">{asHost ? "Watch the videos in chat and approve them after inspecting the bike. Keys can only be handed over after approving the pickup video, and the bike can only be marked received after approving the return video." : "Record a slow walk around the bike showing every side, the fuel gauge and the odometer. It is shared in chat with the owner."}</p>
          {(pick || ret) && <Link {...chat} className="mt-1 inline-block text-xs text-primary underline">Watch in chat</Link>}
          {pick && <InspectionCard inspectionId={pick.id} viewerId={user.id} />}
          {ret && <InspectionCard inspectionId={ret.id} viewerId={user.id} />}
        </div>
      )}
      {b.status === "not_received" && <p className="mt-3 rounded-lg border border-destructive p-3 text-sm text-destructive">Owner reported: {b.return_note}</p>}
      <p className="mt-3 text-sm">{asHost ? <>Your payout: <b>{pkr(b.host_payout)}</b> <span className="text-muted-foreground">(rental {pkr(b.rental_price)} − commission {pkr(b.commission)})</span></> : <>You pay: <b>{pkr(b.total)}</b> <span className="text-muted-foreground">+ fuel and refundable deposit</span></>}</p>
      {!asHost && <PayBooking id={b.id} total={Number(b.total)} status={b.status} paymentStatus={b.payment_status} note={b.payment_note} onDone={() => qc.invalidateQueries({ queryKey: ["bookings"] })} />}
      {asHost && <p className="mt-2 text-xs text-muted-foreground">Payment: {b.payment_status === "verified" ? "verified ✓" : b.payment_status === "submitted" ? <>sent — transaction ID <b className="text-foreground">{b.payment_reference}</b>. Awaiting CampusRide admin verification.</> : "not paid yet"}</p>}
      {cancellation && <p className="mt-3 text-sm">Cancellation {cancellation.status}: {cancellation.reason}{cancellation.details ? ` — ${cancellation.details}` : ""}{cancellation.review_note ? ` · Admin: ${cancellation.review_note}` : ""}{cancellation.status === "pending" ? " · Timer continues until admin approval." : ""}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" asChild><Link to="/messages" search={{ with: asHost ? b.renter_id : b.owner_id, bike: b.bike_id }}>Message</Link></Button>
        {asHost && b.status === "requested" && <><Button size="sm" onClick={() => setStatus(b.id, "confirmed")}>Accept</Button><Button size="sm" variant="ghost" onClick={() => setStatus(b.id, "declined")}>Decline</Button></>}
        {asHost && b.status === "confirmed" && <Button size="sm" disabled={pick?.status !== "approved" || b.payment_status !== "verified"} onClick={() => setStatus(b.id, "active")}>Keys handed over — start ride</Button>}
        {asHost && b.status === "returned" && <><Button size="sm" disabled={ret?.status !== "approved"} onClick={() => setStatus(b.id, "completed")}>Bike received</Button><Button size="sm" variant="destructive" onClick={() => notReceived(b.id)}>Not received</Button></>}
        {asHost && b.status === "not_received" && <Button size="sm" disabled={ret?.status !== "approved"} onClick={() => setStatus(b.id, "completed")}>Resolved — bike received</Button>}
        {!asHost && (b.status === "requested" || b.status === "confirmed") && (!pick || pick.status === "rejected") && <UploadInspection booking={b} kind="pickup" />}
        {!asHost && b.status === "active" && (!ret || ret.status === "rejected") && <UploadInspection booking={b} kind="return" label="Share 360° return video" />}
        {!asHost && b.status === "active" && <Button size="sm" variant={overdue ? "default" : "outline"} disabled={!ret || ret.status === "rejected"} onClick={() => endRide(b.id)}>End ride</Button>}
        {canRequestCancellation(b.status) && cancellation?.status !== "pending" && <CancellationRequest bookingId={b.id} />}
      </div>
    </li>
  );
  };

  return (
    <div className="page-width py-10">
      <h1 className="text-3xl font-semibold">Trips &amp; bookings</h1>
      <Tabs defaultValue="trips" className="mt-6">
        <TabsList><TabsTrigger value="trips">My trips ({trips.length})</TabsTrigger><TabsTrigger value="requests">Requests for my bikes ({requests.length})</TabsTrigger></TabsList>
        <TabsContent value="trips">{trips.length ? <ul className="mt-4 space-y-3">{trips.map((b) => renderRow(b, false))}</ul> : <p className="mt-4 text-muted-foreground">No trips yet. <Link to="/" className="text-primary underline">Find a bike</Link></p>}</TabsContent>
        <TabsContent value="requests">{requests.length ? <ul className="mt-4 space-y-3">{requests.map((b) => renderRow(b, true))}</ul> : <p className="mt-4 text-muted-foreground">No requests yet.</p>}</TabsContent>
      </Tabs>
    </div>
  );
}
