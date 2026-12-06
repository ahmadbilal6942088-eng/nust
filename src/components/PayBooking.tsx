import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { pkr } from "@/lib/format";
import { notifyPaymentSubmitted } from "@/lib/payments.functions";

type Props = { id: string; total: number; status: string; paymentStatus: string; note: string; onDone: () => void };

export function PayBooking({ id, total, status, paymentStatus, note, onDone }: Props) {
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const { data: s } = useQuery({ queryKey: ["settings"], queryFn: async () => (await supabase.from("platform_settings").select("*").eq("id", 1).single()).data });

  if (paymentStatus === "verified") return <p className="mt-3 rounded-lg bg-muted p-3 text-sm">Payment verified ✓</p>;
  if (paymentStatus === "submitted") return <p className="mt-3 rounded-lg bg-muted p-3 text-sm">Payment sent — waiting for the owner to verify it. You'll get a notification.</p>;
  if (!["requested", "confirmed"].includes(status)) return null;

  const hasDetails = s && (s.payment_account_number || s.payment_wallet);
  const submit = async () => {
    const r = ref.trim().slice(0, 60);
    if (r.length < 4) { toast.error("Enter the transaction ID from your receipt"); return; }
    setBusy(true);
    const { error } = await supabase.from("bookings").update({ payment_status: "submitted", payment_reference: r }).eq("id", id);
    if (error) { setBusy(false); toast.error(error.message); return; }
    try { await notifyPaymentSubmitted({ data: { bookingId: id } }); } catch (e) { console.error(e); }
    setBusy(false);
    toast.success("Payment submitted for verification");
    onDone();
  };

  return (
    <div className="mt-3 rounded-lg border border-dashed border-border p-4 text-sm">
      <p className="font-medium">Pay {pkr(total)} to confirm</p>
      {paymentStatus === "rejected" && <p className="mt-1 text-destructive">Payment not found: {note}</p>}
      {!open ? <Button size="sm" className="mt-2" onClick={() => setOpen(true)}>Make payment</Button> : hasDetails ? (
        <dl className="mt-2 grid gap-1 text-muted-foreground">
          {s.payment_account_title && <div>Account title: <b className="text-foreground">{s.payment_account_title}</b></div>}
          {s.payment_bank && <div>Pay via: <b className="text-foreground">{s.payment_bank}</b></div>}
          {s.payment_account_number && <div>Account number: <b className="text-foreground">{s.payment_account_number}</b></div>}
          {s.payment_wallet && <div>JazzCash / Easypaisa: <b className="text-foreground">{s.payment_wallet}</b></div>}
          {s.payment_instructions && <div className="mt-1">{s.payment_instructions}</div>}
        </dl>
      ) : <p className="mt-2 text-muted-foreground">Payment details will appear here soon.</p>}
      {open && hasDetails && (
        <div className="mt-3 flex gap-2">
          <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Transaction ID" maxLength={60} />
          <Button size="sm" onClick={submit} disabled={busy}>I've paid</Button>
        </div>
      )}
    </div>
  );
}
