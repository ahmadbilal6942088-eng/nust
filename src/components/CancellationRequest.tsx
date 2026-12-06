import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { cancellationReasons, validCancellation } from '@/lib/review-rules';
export function CancellationRequest({ bookingId }: { bookingId: string }) {
 const qc = useQueryClient(); const [open, setOpen] = useState(false); const [reason, setReason] = useState(''); const [details, setDetails] = useState(''); const [busy, setBusy] = useState(false);
 const submit = async () => {
  if (!validCancellation(reason, details)) { toast.error('Select a reason; explain it if you choose Other'); return; }
  setBusy(true); const { error } = await supabase.rpc('request_booking_cancellation', { p_booking_id: bookingId, p_reason: reason, p_details: details }); setBusy(false);
  if (error) { toast.error(error.message); return; } setOpen(false); await qc.invalidateQueries({ queryKey: ['cancellations'] }); toast.success('Cancellation sent to admin for review');
 };
 return <><Button size="sm" variant="ghost" onClick={() => setOpen(true)}>Request cancellation</Button><Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Request cancellation</DialogTitle><DialogDescription>Only the admin can approve cancellation. An active ride timer continues until approval. Return arrangements and refunds must be agreed with CampusRide.</DialogDescription></DialogHeader><Select value={reason} onValueChange={setReason}><SelectTrigger aria-label="Cancellation reason"><SelectValue placeholder="Select a reason" /></SelectTrigger><SelectContent>{cancellationReasons.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent></Select><Textarea aria-label="Cancellation details" placeholder="Explain your reason" maxLength={500} value={details} onChange={e => setDetails(e.target.value)} /><Button disabled={busy} onClick={submit}>{busy ? 'Submitting…' : 'Submit cancellation request'}</Button></DialogContent></Dialog></>;
}
