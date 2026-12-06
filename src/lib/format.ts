export const pkr = (n: number | string) => `PKR ${Math.round(Number(n)).toLocaleString("en-PK")}`;

export type Tier = "hourly" | "daily" | "weekend";
export const tierLabel: Record<Tier, string> = { hourly: "Hourly", daily: "Daily (8–24 h)", weekend: "Holidays" };
export const tierUnit: Record<Tier, string> = { hourly: "hours", daily: "days", weekend: "holiday days" };

/** Mirrors server pricing: commission comes from the host payout, never an extra renter charge. */
export function quote(rate: number, qty: number, commissionPct: number) {
  const rental = rate * qty;
  const commission = Math.round((rental * commissionPct) / 100);
  return { rental, commission, hostPayout: rental - commission, serviceFee: 0, total: rental, platform: commission };
}
