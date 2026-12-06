import { describe, expect, it } from "vitest";
import { quote } from "./format";

describe("booking quote", () => {
  it("charges only the bike rental price with no convenience or safety fee", () => {
    expect(quote(1500, 1, 15).total).toBe(1500);
    expect(quote(1500, 1, 15).serviceFee).toBe(0);
  });
  it("takes 15% from the host payout as the platform fee", () => {
    expect(quote(1500, 1, 15)).toMatchObject({ commission: 225, hostPayout: 1275, platform: 225 });
  });
});
