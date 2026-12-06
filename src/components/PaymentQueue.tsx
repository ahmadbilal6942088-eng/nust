import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { pkr } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { canReviewPayment } from "@/lib/review-rules";

export function PaymentQueue() {
  const { user, isAdmin } = useAuth();
  const allowed = canReviewPayment(isAdmin);
  const qc = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const { data = [], isError } = useQuery({
    enabled: allowed,
    queryKey: ["payment-queue", user?.id],
    queryFn: async () => { const { data, error } = await supabase.from("bookings").select("id, total, payment_reference, payment_submitted_at, renter_id, bikes(title)").eq("payment_status", "submitted").order("payment_submitted_at"); if (error) throw error; return data ?? []; },
  });
  const renterIds = data.map((b) => b.renter_id);
  const { data: names = {} } = useQuery({
    enabled: allowed && renterIds.length > 0,
    queryKey: ["payment-queue-names", renterIds.join(",")],
    queryFn: async () => Object.fromEntries(((await supabase.from("profiles").select("id, full_name").in("id", renterIds)).data ?? []).map((p) => [p.id, p.full_name])),
  });

  useEffect(() => {
    if (!allowed) return;
    const ch = supabase.channel("payment-queue").on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, () => qc.invalidateQueries({ queryKey: ["payment-queue"] })).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [qc, allowed]);

  if (!allowed) return null;

  const review = async (id: string, approve: boolean) => {
    const note = (notes[id] ?? "").trim().slice(0, 300);
    if (!approve && !note) { toast.error("Write a note telling the renter what's wrong"); return; }
    const { error } = await supabase.rpc("verify_booking_payment", { p_booking_id: id, p_approve: approve, p_note: note });
    if (error) { toast.error(error.message); return; }
    toast.success(approve ? "Payment verified — booking confirmed" : "Renter asked to check their payment");
    qc.invalidateQueries({ queryKey: ["payment-queue"] });
    qc.invalidateQueries({ queryKey: ["bookings"] });
  };

  return (
    <section className="mt-6 rounded-xl border border-primary p-6">
      <h2 className="flex items-center gap-2 font-semibold"><Wallet className="size-4 text-primary" />Payments to verify ({data.length})</h2>
      <p className="text-sm text-muted-foreground">Check that each amount reached your account, then verify it. The booking is confirmed automatically.</p>
      {isError && <p role="alert" className="mt-3 text-sm text-destructive">Could not load payments. Refresh to retry.</p>}
      {data.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">Nothing waiting.</p> : (
        <ul className="mt-4 space-y-3">
          {data.map((b) => (
            <li key={b.id} className="rounded-lg border border-border p-4">
              <p className="font-medium">{pkr(b.total)} · {b.bikes?.title ?? "Bike"}</p>
              <p className="text-sm text-muted-foreground">From {names[b.renter_id] || "Renter"} · Transaction ID <b className="text-foreground">{b.payment_reference}</b> · {b.payment_submitted_at ? new Date(b.payment_submitted_at).toLocaleString() : ""}</p>
              <Input className="mt-3" placeholder="Note (needed if payment not received)" value={notes[b.id] ?? ""} onChange={(e) => setNotes({ ...notes, [b.id]: e.target.value })} maxLength={300} />
              <div className="mt-3 flex gap-2">
                <Button size="sm" onClick={() => review(b.id, true)}>Payment received</Button>
                <Button size="sm" variant="ghost" onClick={() => review(b.id, false)}>Not received</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
