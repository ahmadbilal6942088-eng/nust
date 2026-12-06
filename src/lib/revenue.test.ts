import { describe, it, expect } from 'vitest';
import { pakistanDate, revenueTotals, validRevenueDates } from './revenue';
describe('revenue report', () => {
 it('keeps rental collection distinct from the 15 percent platform share', () => expect(revenueTotals([{ day:'2026-12-06', completed_rides:1, rental_total:1500, platform_revenue:225, host_payouts:1275 }])).toEqual({ rides:1, rental:1500, revenue:225, payouts:1275 }));
 it('adds daily earnings without adding a security deposit', () => expect(revenueTotals([{ day:'2026-12-06', completed_rides:1, rental_total:1500, platform_revenue:225, host_payouts:1275 }, { day:'2026-12-05', completed_rides:1, rental_total:200, platform_revenue:30, host_payouts:170 }]).revenue).toBe(255));
 it('rejects an inverted date range', () => expect(validRevenueDates('2026-12-06','2026-12-05')).toBe(false));
 it('includes a one-day range', () => expect(validRevenueDates('2026-12-06','2026-12-06')).toBe(true));
 it('uses Pakistan dates at the day boundary', () => expect(pakistanDate(new Date('2026-12-05T20:00:00Z'))).toBe('2026-12-06'));
});
