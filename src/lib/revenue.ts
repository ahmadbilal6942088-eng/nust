export type RevenueDay = { day: string; completed_rides: number; rental_total: number; platform_revenue: number; host_payouts: number };
export function validRevenueDates(from: string, to: string) {
 return /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && Number.isFinite(Date.parse(from)) && Number.isFinite(Date.parse(to)) && from <= to;
}
export function revenueTotals(rows: RevenueDay[]) {
 return rows.reduce((a, r) => ({ rides: a.rides + Number(r.completed_rides), rental: a.rental + Number(r.rental_total), revenue: a.revenue + Number(r.platform_revenue), payouts: a.payouts + Number(r.host_payouts) }), { rides: 0, rental: 0, revenue: 0, payouts: 0 });
}
export function pakistanDate(now: Date) { return new Date(now.getTime() + 5 * 3600000).toISOString().slice(0,10); }
