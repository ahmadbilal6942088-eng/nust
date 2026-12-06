import { describe, it, expect } from "vitest";
import { canCancelBooking, rideEndsAt, rideTimeRemaining } from "./ride";

describe("rideEndsAt", () => {
  const start = "2026-10-08T10:00:00Z";
  it("3 hourly ends 3 hours later", () => expect(rideEndsAt(start, "hourly", 3).toISOString()).toBe("2026-10-08T13:00:00.000Z"));
  it("2 days ends 48 hours later", () => expect(rideEndsAt(start, "daily", 2).toISOString()).toBe("2026-10-10T10:00:00.000Z"));
  it("1 weekend ends 24 hours later", () => expect(rideEndsAt(start, "weekend", 1).toISOString()).toBe("2026-10-09T10:00:00.000Z"));
});

describe("live ride clock", () => {
  it("counts down from the return deadline", () => {
    expect(rideTimeRemaining(new Date("2026-12-04T12:00:00Z"), Date.parse("2026-12-04T10:30:15Z"))).toBe("1h 29m 45s");
  });
  it("stops at zero after the return deadline", () => {
    expect(rideTimeRemaining(new Date("2026-12-04T12:00:00Z"), Date.parse("2026-12-04T12:01:00Z"))).toBe("0h 0m 0s");
  });
});

describe("booking cancellation", () => {
  it("allows cancelling a requested booking before handover", () => expect(canCancelBooking("requested")).toBe(true));
  it("allows cancelling an accepted booking before handover", () => expect(canCancelBooking("confirmed")).toBe(true));
  it.each(["active", "returned", "not_received", "completed", "cancelled", "declined"])("does not cancel a %s ride", (status) => expect(canCancelBooking(status)).toBe(false));
});
