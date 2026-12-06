import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { renterThankYou, hostThankYou, type RideContext } from "./thank-you-email";

const SENDER = "hassaan12345nadeem@gmail.com";
const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_mail/gmail/v1";

const b64 = (s: string) =>
  btoa(Array.from(new TextEncoder().encode(s), (b) => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function deliver(to: string, subject: string, body: string) {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const gmailKey = process.env["GOOGLE_MAIL_API_KEY"];
  if (!lovableKey || !gmailKey) { console.warn("Mail transport not connected; skipping thank-you email"); return false; }
  const raw = b64([`To: ${to}`, `From: CampusRide <${SENDER}>`, `Subject: ${subject}`, "MIME-Version: 1.0", 'Content-Type: text/plain; charset="UTF-8"', "", body].join("\r\n"));
  const res = await fetch(`${GATEWAY_URL}/users/me/messages/send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": gmailKey, "Content-Type": "application/json" },
    body: JSON.stringify({ raw }),
  });
  if (!res.ok) { console.error(`Thank-you email to ${to} failed [${res.status}]: ${await res.text()}`); return false; }
  return true;
}

/**
 * Sends the formal thank-you note to both parties once a ride is finished.
 * The owner's "Bike received" tap is what closes a ride, so this runs right after it.
 */
export const sendRideThankYou = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ bookingId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: b } = await context.supabase
      .from("bookings")
      .select("id, status, tier, quantity, start_at, end_at, rental_price, commission, host_payout, renter_id, owner_id, bikes(title)")
      .eq("id", data.bookingId)
      .maybeSingle();
    if (!b || b.status !== "completed") return { sent: false, reason: "not completed" };

    const { data: roles } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    const isParty = b.renter_id === context.userId || b.owner_id === context.userId;
    const isAdmin = roles?.some((r) => r.role === "admin") ?? false;
    if (!isParty && !isAdmin) return { sent: false, reason: "not a party" };

    const { data: s } = await context.supabase.from("platform_settings").select("commission_pct, security_deposit").eq("id", 1).single();
    const { data: people } = await context.supabase.from("profiles").select("id, full_name").in("id", [b.renter_id, b.owner_id]);
    const nameOf = (id: string) => people?.find((p) => p.id === id)?.full_name?.trim() || "there";

    const ctx: RideContext = {
      renterName: nameOf(b.renter_id),
      hostName: nameOf(b.owner_id),
      bikeTitle: b.bikes?.title ?? "your bike",
      tier: b.tier as RideContext["tier"],
      quantity: b.quantity,
      startAt: b.start_at,
      endAt: b.end_at ?? b.start_at,
      rental: Number(b.rental_price),
      commission: Number(b.commission),
      commissionPct: Number(s?.commission_pct ?? 15),
      hostPayout: Number(b.host_payout),
      deposit: Number(s?.security_deposit ?? 1000),
    };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const emailOf = async (id: string) => (await supabaseAdmin.auth.admin.getUserById(id)).data.user?.email ?? null;
    const [renterEmail, hostEmail] = await Promise.all([emailOf(b.renter_id), emailOf(b.owner_id)]);

    const renter = renterThankYou(ctx);
    const host = hostThankYou(ctx);
    const results = await Promise.all([
      renterEmail ? deliver(renterEmail, renter.subject, renter.body) : Promise.resolve(false),
      hostEmail ? deliver(hostEmail, host.subject, host.body) : Promise.resolve(false),
    ]);
    return { sent: results.every(Boolean), reason: results.filter(Boolean).length ? undefined : "mail transport unavailable" };
  });
