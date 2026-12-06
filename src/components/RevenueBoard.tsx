import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { pkr } from '@/lib/format';
import { pakistanDate, revenueTotals, validRevenueDates } from '@/lib/revenue';
export function RevenueBoard() {
 const { user, isAdmin } = useAuth();
 const [from, setFrom] = useState(''); const [to, setTo] = useState('');
 const [range, setRange] = useState({ from: '', to: '' }); const [error, setError] = useState('');
 useEffect(() => { const today = pakistanDate(new Date()); const start = `${today.slice(0,7)}-01`; setFrom(start); setTo(today); setRange({ from: start, to: today }); }, []);
 const report = useQuery({ queryKey:['admin-revenue',user?.id,range.from,range.to], enabled:isAdmin && validRevenueDates(range.from,range.to), queryFn:async () => {
  const { data, error } = await supabase.rpc('admin_revenue_report',{ p_from:range.from,p_to:range.to }); if (error) throw error; return data;
 }});
 if (!isAdmin) return null;
 const totals = revenueTotals(report.data ?? []);
 const apply = (e: React.FormEvent) => { e.preventDefault(); if (!validRevenueDates(from,to)) { setError('Choose an end date on or after the start date'); return; } setError(''); setRange({ from,to }); };
 return <section className="mt-6 border-t border-border pt-6" aria-labelledby="revenue-heading"><h2 id="revenue-heading" className="flex items-center gap-2 text-xl font-semibold"><CalendarDays className="size-5 text-primary" />Revenue board</h2><p className="mt-2 text-sm text-muted-foreground">Earned platform share from completed rides. Dates use Pakistan time; deposits are excluded. Older rides use their recorded return date, or booking date if unavailable.</p><form onSubmit={apply} className="mt-5 flex flex-wrap items-end gap-3"><div className="min-w-0 flex-1"><Label htmlFor="revenue-from">From</Label><Input id="revenue-from" type="date" required value={from} onChange={e => setFrom(e.target.value)} /></div><div className="min-w-0 flex-1"><Label htmlFor="revenue-to">To</Label><Input id="revenue-to" type="date" required value={to} onChange={e => setTo(e.target.value)} /></div><Button type="submit">Apply dates</Button><Button type="button" variant="outline" size="icon" aria-label="Refresh revenue" title="Refresh revenue" disabled={report.isFetching} onClick={() => report.refetch()}><RefreshCw className="size-4" /></Button></form>{error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}{report.isError ? <p role="alert" className="mt-4 text-destructive">Could not load revenue. Refresh to retry.</p> : report.isLoading ? <p className="mt-4 text-muted-foreground">Loading revenue…</p> : <><dl className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{[['Platform revenue',pkr(totals.revenue)],['Rental total',pkr(totals.rental)],['Host payouts due',pkr(totals.payouts)],['Completed rides',String(totals.rides)]].map(([label,value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words text-xl font-semibold">{value}</dd></div>)}</dl><p className="mt-3 text-xs text-muted-foreground">{range.from} to {range.to} · Includes any historical platform fees already agreed in older bookings. Payouts shown are calculated earnings, not a record of transfers.</p><div className="mt-5 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-border text-muted-foreground"><tr><th className="py-3 pr-4">Date</th><th className="px-3">Rides</th><th className="px-3 text-right">Rental</th><th className="px-3 text-right">Revenue</th><th className="pl-3 text-right">Payouts</th></tr></thead><tbody>{report.data?.map(r => <tr key={r.day} className="border-b border-border"><td className="whitespace-nowrap py-3 pr-4">{r.day}</td><td className="px-3">{r.completed_rides}</td><td className="whitespace-nowrap px-3 text-right">{pkr(r.rental_total)}</td><td className="whitespace-nowrap px-3 text-right font-medium">{pkr(r.platform_revenue)}</td><td className="whitespace-nowrap pl-3 text-right">{pkr(r.host_payouts)}</td></tr>)}</tbody></table>{report.data?.length === 0 && <p className="py-6 text-sm text-muted-foreground">No completed rides in these dates.</p>}</div></>}</section>;
}
