import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useContactPhone } from "@/components/PhoneOnboarding";
import { pkr } from "@/lib/format";

export const TERMS_VERSION = "2026-10-v1";
export type TermsKind = "renter" | "owner";

type Settings = { commission_pct: number; security_deposit: number };

function renterTerms(s: Settings): [string, string][] {
  return [
    ["Who we are", "CampusRide is a student-to-student motorcycle rental service for hostel residents. It is not run by or affiliated with NUST."],
    ["Identity verification", "Submit your full name, institution, student number, student-card photo and CNIC number in Settings. Only you and the platform admin can view your identity submission. Admin approval is required before booking."],
    ["Eligibility", "You must hold a valid motorcycle driving licence, wear a helmet at all times and follow traffic laws."],
    ["Payment", `You pay the rental price to the CampusRide account shown at checkout and submit the transaction reference. A refundable security deposit of ${pkr(s.security_deposit)} is returned after the owner confirms the bike's condition. Fuel is at your cost. Never pay owners outside the app.`],
    ["360° inspection videos", "Before pickup you must share a 360° video of the bike in chat, and before returning it another 360° video. The owner must approve each video. These videos are the record of the bike's condition."],
    ["Ride time", "Hourly bookings end after the booked hours; daily and holiday bookings run in 24-hour blocks. When time is up, return the bike and tap End ride. Late returns may be charged from your deposit."],
    ["Damage and loss", "You are responsible for damage, fines, theft or loss during your ride. Costs may be deducted from your deposit, and the owner can report a bike as not received."],
    ["Cancellations", "You or the bike owner can request cancellation before handover or during an active ride with a specified reason. Only the platform admin can approve it. The timer continues until approval. Cancellation does not automatically refund payment or confirm the bike has been returned."],
    ["Conduct and privacy", "Keep chats respectful. The owner's phone number is shared only after they accept your chat. Misuse can lead to account suspension."],
  ];
}

function ownerTerms(s: Settings): [string, string][] {
  return [
    ["Verification", "To list a bike you must upload your ID, driving licence and bike photos. The CampusRide owner reviews them before your listing goes live. Your ID and licence stay private and are never shown to renters."],
    ["Your bike", "Your bike must be yours or yours to rent out, roadworthy, registered, with valid papers, working brakes and lights. A helmet must be provided if your listing says so."],
    ["Earnings", `CampusRide keeps a ${s.commission_pct}% commission on each rental; you receive the rest. Renters pay through CampusRide only — do not accept payments outside the app.`],
    ["Bookings", "You can accept or decline booking requests, but only the platform admin verifies rental payments. Hand over the keys only after verified payment and approved pickup inspection. Cancellation requires a reason and admin approval, including during an active ride."],
    ["360° inspection videos", "Watch the renter's 360° pickup video and approve it before handing over the keys. When the ride ends, approve the return video and inspect the bike before tapping Bike received, or tap Not received with a clear note."],
    ["Disputes", "Report damage or missing items straight away through Not received. Inspection videos and chat history are used to settle disputes, including deposit deductions."],
    ["Listings", "You can unlist your bike at any time. Listings with false information may be removed and the account suspended."],
    ["Who we are", "CampusRide is a student project and is not run by or affiliated with NUST."],
  ];
}

export function useTerms(kind: TermsKind) {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({ enabled: !!user, queryKey: ["terms", user?.id, kind], queryFn: async () => {
    if (!user) return false;
    const { data, error } = await supabase.from("terms_acceptances").select("kind").eq("user_id", user.id).eq("kind", kind).eq("version", TERMS_VERSION).maybeSingle();
    if (error) throw error;
    return !!data;
  } });
  return { accepted: !!data, loading: !!user && isLoading };
}

/** Terms dialog with Accept / Decline. Decline calls onDecline. */
export function TermsDialog({ kind, onDecline, onAccepted }: { kind: TermsKind; onDecline: () => void; onAccepted?: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [acceptError, setAcceptError] = useState("");
  const { data: s } = useQuery({ queryKey: ["platform-settings-terms"], queryFn: async () => (await supabase.from("platform_settings").select("commission_pct, security_deposit").eq("id", 1).maybeSingle()).data });
  const settings: Settings = { commission_pct: Number(s?.commission_pct ?? 15), security_deposit: Number(s?.security_deposit ?? 1000) };
  const items = kind === "renter" ? renterTerms(settings) : ownerTerms(settings);

  const accept = async () => {
    if (!user || busy) return;
    setBusy(true);
    setAcceptError("");
    try {
      const { error } = await supabase.from("terms_acceptances").upsert({ user_id: user.id, kind, version: TERMS_VERSION }, { onConflict: "user_id,kind,version", ignoreDuplicates: true });
      if (error) throw error;
      qc.setQueryData(["terms", user.id, kind], true);
      toast.success("Terms accepted");
      onAccepted?.();
    } catch (error) {
      setAcceptError(error instanceof Error ? error.message : "Could not save your acceptance. Please try again.");
    } finally { setBusy(false); }
  };

  return (
    <Dialog open onOpenChange={() => {}}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg [&>button]:hidden" onInteractOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{kind === "renter" ? "Renter terms & conditions" : "Bike owner terms & conditions"}</DialogTitle>
          <DialogDescription>Please read and accept to continue {kind === "renter" ? "using CampusRide" : "listing your bike"}.</DialogDescription>
        </DialogHeader>
        <ol className="space-y-3 text-sm">
          {items.map(([h, b], i) => <li key={h}><b>{i + 1}. {h}.</b> <span className="text-muted-foreground">{b}</span></li>)}
        </ol>
        {acceptError && <p role="alert" className="text-sm text-destructive">{acceptError}</p>}
        <DialogFooter className="gap-2">
          <Button variant="outline" disabled={busy} onClick={onDecline}>Decline</Button>
          <Button disabled={busy} onClick={accept}>{busy ? "Saving…" : "I accept"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Shown to every signed-in user until they accept the renter terms. Declining signs them out. */
export function RenterTermsGate() {
  const { user } = useAuth();
  const phone = useContactPhone();
  const onBookingPage = useRouterState({ select: (state) => state.location.pathname.startsWith("/bikes/") });
  const { accepted, loading } = useTerms("renter");
  if (!user || !phone.data?.phone || loading || accepted || onBookingPage) return null;
  return <TermsDialog kind="renter" onDecline={async () => { await supabase.auth.signOut(); toast("You need to accept the terms to use CampusRide"); }} />;
}

/** Shown on the host page until the owner terms are accepted. Declining returns home. */
export function OwnerTermsGate() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { accepted, loading } = useTerms("owner");
  if (!user || loading || accepted) return null;
  return <TermsDialog kind="owner" onDecline={() => { toast("You need to accept the owner terms to list a bike"); void navigate({ to: "/" }); }} />;
}
