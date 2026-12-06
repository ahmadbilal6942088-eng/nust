import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
function StudentCard({ path }: { path: string }) {
 const { data: url } = useQuery({ queryKey: ['private-student-card', path], queryFn: async () => {
  const { data, error } = await supabase.storage.from('renter-verification').createSignedUrl(path, 300); if (error) throw error; return data.signedUrl;
 }});
 return url ? <a href={url} target="_blank" rel="noreferrer" className="text-primary underline">View private student card</a> : <p className="text-sm">Loading student card…</p>;
}
export function AdminReviewQueues() {
 const { isAdmin, user } = useAuth(); const qc = useQueryClient(); const [notes, setNotes] = useState<Record<string,string>>({}); const [busy, setBusy] = useState<string | null>(null);
 const identities = useQuery({ queryKey: ['identity-review-queue', user?.id], enabled: isAdmin, refetchInterval: 15000, queryFn: async () => { const { data, error } = await supabase.from('renter_verifications').select('*').eq('status','pending').order('submitted_at'); if (error) throw error; return data; }});
 const cancellations = useQuery({ queryKey: ['cancellations', 'admin', user?.id], enabled: isAdmin, refetchInterval: 15000, queryFn: async () => { const { data, error } = await supabase.from('cancellation_requests').select('*, bookings(status, ride_started_at, end_at, total, bikes(title))').eq('status','pending').order('created_at'); if (error) throw error; return data; }});
 if (!isAdmin) return null;
 const review = async (kind: 'identity' | 'cancel', id: string, approve: boolean) => {
  const note = notes[id]?.trim() ?? ''; if (!approve && !note) { toast.error('Add a reason before rejecting'); return; } setBusy(id);
  const result = kind === 'identity' ? await supabase.rpc('review_renter_verification', { p_user_id: id, p_approve: approve, p_note: note }) : await supabase.rpc('review_booking_cancellation', { p_request_id: id, p_approve: approve, p_note: note });
  setBusy(null); if (result.error) { toast.error(result.error.message); return; }
  await Promise.all([qc.invalidateQueries({ queryKey: ['identity-review-queue'] }), qc.invalidateQueries({ queryKey: ['renter-verification'] }), qc.invalidateQueries({ queryKey: ['cancellations'] }), qc.invalidateQueries({ queryKey: ['bookings'] })]); toast.success(approve ? 'Approved' : 'Changes requested');
 };
 const controls = (kind: 'identity' | 'cancel', id: string) => <><Input className="mt-3" aria-label="Admin review note" placeholder="Review note (required for rejection)" value={notes[id] ?? ''} maxLength={500} onChange={e => setNotes({ ...notes, [id]: e.target.value })} /><div className="mt-3 flex gap-2"><Button size="sm" disabled={busy !== null} onClick={() => review(kind,id,true)}>{kind === 'cancel' ? 'Approve cancellation' : 'Approve renter'}</Button><Button size="sm" variant="outline" disabled={busy !== null} onClick={() => review(kind,id,false)}>Reject</Button></div></>;
 return <><section className="mt-6 border-t border-border pt-6"><h2 className="font-semibold">Renter identity reviews ({identities.data?.length ?? 0})</h2>{identities.isError && <p role="alert">Could not load identity reviews.</p>}{identities.data?.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Nothing waiting.</p>}<ul className="mt-4 space-y-4">{identities.data?.map(r => <li key={r.user_id} className="rounded-md border border-border p-4"><h3 className="font-medium">{r.full_name}</h3><p className="text-sm">{r.university} · Student ID: {r.student_number}</p><p className="text-sm">CNIC: {r.cnic_number}</p><StudentCard path={r.student_card_path} />{controls('identity',r.user_id)}</li>)}</ul></section><section className="mt-6 border-t border-border pt-6"><h2 className="font-semibold">Cancellation requests ({cancellations.data?.length ?? 0})</h2>{cancellations.isError && <p role="alert">Could not load cancellation requests.</p>}{cancellations.data?.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Nothing waiting.</p>}<ul className="mt-4 space-y-4">{cancellations.data?.map(r => <li key={r.id} className="rounded-md border border-border p-4"><h3 className="font-medium">{r.bookings?.bikes?.title ?? 'Bike booking'}</h3><p className="text-sm">Reason: {r.reason}</p><p className="text-sm whitespace-pre-wrap">{r.details}</p><p className="text-xs text-muted-foreground">Booking: {r.booking_id} · Status: {r.bookings?.status} · Requested: {new Date(r.created_at).toLocaleString()}</p>{r.bookings?.ride_started_at && <p className="text-sm">Started: {new Date(r.bookings.ride_started_at).toLocaleString()}. Approval stops the clock; it does not confirm bike return or automatically refund payment.</p>}{controls('cancel',r.id)}</li>)}</ul></section></>;
}
