const HOURS: Record<string, number> = { hourly: 1, daily: 24, weekend: 24 };

/** When the booked time runs out: start + quantity × tier length. */
export function rideEndsAt(startAt: string, tier: string, quantity: number): Date {
  return new Date(new Date(startAt).getTime() + (HOURS[tier] ?? 1) * quantity * 3_600_000);
}

export function rideTimeRemaining(endAt: Date, now: number): string {
  const seconds = Math.max(0, Math.ceil((endAt.getTime() - now) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours}h ${minutes}m ${seconds % 60}s`;
}

export function canCancelBooking(status: string): boolean {
  return status === "requested" || status === "confirmed";
}

export const statusLabel: Record<string, string> = {
  requested: "Requested", confirmed: "Confirmed", active: "On ride", returned: "Awaiting inspection",
  not_received: "Not received", completed: "Completed", cancelled: "Cancelled", declined: "Declined",
};
