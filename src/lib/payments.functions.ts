import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const OWNER_EMAIL = "hassaan12345nadeem@gmail.com";
const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_mail/gmail/v1";

const b64 = (s: string) => btoa(Array.from(new TextEncoder().encode(s), (b) => String.fromCharCode(b)).join(""));

export const notifyPaymentSubmitted = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ bookingId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: b } = await context.supabase
      .from("bookings")
      .select("id, total, payment_reference, payment_status, renter_id, bikes(title)")
      .eq("id", data.bookingId)
      .maybeSingle();
    if (!b || b.renter_id !== context.userId || b.payment_status !== "submitted") return { sent: false };

    const lovableKey = process.env["LOVABLE_API_KEY"];
    const gmailKey = process.env["GOOGLE_MAIL_API_KEY"];
    if (!lovableKey || !gmailKey) { console.warn("Gmail not connected; skipping payment email"); return { sent: false }; }

    const { data: p } = await context.supabase.from("profiles").select("full_name").eq("id", context.userId).maybeSingle();
    const body = [
      `${p?.full_name || "A renter"} says they paid PKR ${Number(b.total).toLocaleString()} for "${b.bikes?.title ?? "a bike"}".`,
      `Transaction ID: ${b.payment_reference}`,
      "",
      "Check your account, then open CampusRide → Settings → Payments to verify and the booking will be confirmed automatically.",
    ].join("\n");
    const raw = b64([`To: ${OWNER_EMAIL}`, "Subject: CampusRide: payment to verify", "MIME-Version: 1.0", 'Content-Type: text/plain; charset="UTF-8"', "", body].join("\r\n"))
      .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const res = await fetch(`${GATEWAY_URL}/users/me/messages/send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": gmailKey, "Content-Type": "application/json" },
      body: JSON.stringify({ raw }),
    });
    if (!res.ok) { console.error(`Gmail send failed [${res.status}]: ${await res.text()}`); return { sent: false }; }
    return { sent: true };
  });
