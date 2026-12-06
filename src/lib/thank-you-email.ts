import { pkr, tierUnit, type Tier } from "@/lib/format";

export type RideContext = {
  renterName: string;
  hostName: string;
  bikeTitle: string;
  tier: Tier;
  quantity: number;
  startAt: string;
  endAt: string;
  rental: number;
  commission: number;
  commissionPct: number;
  hostPayout: number;
  deposit: number;
};

export type PartyEmail = { to: string; from: string; subject: string; body: string };

const SENDER = "hassaan12345nadeem@gmail.com";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });

const duration = (n: number, tier: Tier) => `${n} ${n === 1 ? tierUnit[tier].replace(/s$/, "") : tierUnit[tier]}`;

const sign = (line: string) =>
  [
    "",
    line,
    "",
    "CampusRide — Student-to-student motorcycle rentals",
    "",
    "CampusRide is run by students, for students. It is not operated by or affiliated with NUST.",
  ].join("\n");

/** The formal note sent to the renter the moment the owner marks the bike received. */
export function renterThankYou(c: RideContext): PartyEmail {
  const youPaid = c.rental + c.deposit;
  return {
    to: `${c.renterName} <renter>`,
    from: `CampusRide <${SENDER}>`,
    subject: "CampusRide — thank you for riding with us",
    body: [
      `Hi ${c.renterName},`,
      "",
      "Thank you for choosing CampusRide.",
      "",
      `Your ride on "${c.bikeTitle}" is now complete. ${c.hostName} inspected the bike, confirmed it came back in good condition, and closed the booking.`,
      "",
      "Ride summary",
      `  Bike: ${c.bikeTitle}`,
      `  Bike owner: ${c.hostName}`,
      `  Pickup: ${when(c.startAt)}`,
      `  Returned: ${when(c.endAt)}`,
      `  You paid: ${pkr(youPaid)} (rental ${pkr(c.rental)} + refundable deposit ${pkr(c.deposit)})`,
      `  Deposit: ${pkr(c.deposit)}, returned to you once the owner confirmed the bike's condition`,
      "",
      "If anything about this ride didn't go as it should have, just reply to this email and we'll make it right.",
      sign("See you on the next ride,"),
    ].join("\n"),
  };
}

/** The formal note sent to the bike owner the moment they tap "Bike received". */
export function hostThankYou(c: RideContext): PartyEmail {
  return {
    to: `${c.hostName} <owner>`,
    from: `CampusRide <${SENDER}>`,
    subject: "CampusRide — your rental is complete",
    body: [
      `Hi ${c.hostName},`,
      "",
      "Thank you for choosing CampusRide.",
      "",
      `Your rental of "${c.bikeTitle}" to ${c.renterName} is now complete. You inspected the bike, confirmed it was returned in good condition, and the booking has been closed.`,
      "",
      "Ride summary",
      `  Bike: ${c.bikeTitle}`,
      `  Renter: ${c.renterName}`,
      `  Pickup: ${when(c.startAt)}`,
      `  Returned: ${when(c.endAt)}`,
      `  Rental: ${pkr(c.rental)} (${duration(c.quantity, c.tier)})`,
      `  Platform commission: −${pkr(c.commission)} (${c.commissionPct}%)`,
      `  You receive: ${pkr(c.hostPayout)}`,
      "",
      `Your payout of ${pkr(c.hostPayout)} is recorded against this booking and settled to the account you saved in Settings.`,
      "",
      "A bike that comes back in good condition rents again quickly — you can list this one for another ride any time from the host page.",
      "",
      "If anything about this ride didn't go as it should have, just reply to this email and we'll make it right.",
      sign("Thank you for keeping hostel life moving,"),
    ].join("\n"),
  };
}

/** A realistic one-day rental used for the preview until a real completed trip exists. */
export function sampleRide(commissionPct: number, deposit: number): RideContext {
  const start = new Date(Date.now() - 3 * 86_400_000);
  start.setHours(18, 0, 0, 0);
  const rental = 1500;
  const commission = Math.round((rental * commissionPct) / 100);
  return {
    renterName: "Ali Raza",
    hostName: "Bilal Ahmed",
    bikeTitle: "Honda CD 70 (2019)",
    tier: "daily",
    quantity: 1,
    startAt: start.toISOString(),
    endAt: new Date(start.getTime() + 24 * 3_600_000).toISOString(),
    rental,
    commission,
    commissionPct,
    hostPayout: rental - commission,
    deposit,
  };
}
