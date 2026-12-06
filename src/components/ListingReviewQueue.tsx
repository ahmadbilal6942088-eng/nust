import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { useEvidenceUrls } from '@/lib/host-media';
import { canApproveListing } from '@/lib/listing-rules';
import type { Database } from '@/integrations/supabase/types';
type Bike = Database['public']['Tables']['bikes']['Row'];
type Review = Database['public']['Tables']['listing_reviews']['Row'];
function ReviewItem({ bike, review }: { bike: Bike; review: Review }) {
  const qc = useQueryClient();
  const [checks, setChecks] = useState({ id: review.id_checked, licence: review.licence_checked, photos: review.photos_checked });
  const [note, setNote] = useState(review.review_note);
  const [busy, setBusy] = useState(false);
  const paths = [review.id_path, review.licence_path, ...bike.bike_photo_paths];
  const { data: urls = {}, isLoading, error } = useEvidenceUrls(paths);
  const decide = async (approve: boolean) => {
    setBusy(true);
    const { error } = await supabase.rpc('review_listing', { p_bike_id: bike.id, p_approve: approve, p_id_checked: checks.id, p_licence_checked: checks.licence, p_photos_checked: checks.photos, p_note: note.trim() });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(approve ? 'Listing approved' : 'Listing returned to host');
    await Promise.all(['review-queue', 'bikes', 'my-bikes', 'host-reviews', 'bike'].map(key => qc.invalidateQueries({ queryKey: [key] })));
  };
  return <article className="space-y-4 rounded-lg border border-border p-4">
    <div><h3 className="font-semibold">{bike.title}</h3><p className="text-sm text-muted-foreground">{bike.model} · {bike.location}</p><p className="mt-1 text-xs text-muted-foreground">Submitted {new Date(review.submitted_at).toLocaleDateString()}</p></div>
    {isLoading ? <p className="text-sm">Loading evidence…</p> : error ? <p className="text-sm text-destructive">Evidence could not be loaded. Refresh to try again.</p> : <div className="grid grid-cols-2 gap-3">{paths.map((path, index) => <a key={path} href={urls[path]} target="_blank" rel="noreferrer" className="min-w-0"><p className="mb-1 text-xs font-medium">{index === 0 ? 'Host ID' : index === 1 ? 'Driving licence' : `Bike inspection ${index - 1}`}</p>{urls[path] ? <img src={urls[path]} alt={index === 0 ? 'Submitted host ID' : index === 1 ? 'Submitted driving licence' : 'Bike inspection photo'} className="aspect-[4/3] w-full rounded-lg border border-border object-contain bg-muted" /> : <p className="text-sm text-destructive">Photo unavailable</p>}</a>)}</div>}
    <div className="flex flex-col gap-3">{(['id','licence','photos'] as const).map(key => <label key={key} className="flex items-center gap-2 text-sm"><Checkbox checked={checks[key]} onCheckedChange={value => setChecks({ ...checks, [key]: value === true })} />{key === 'id' ? 'Host ID verified' : key === 'licence' ? 'Driving licence verified' : 'Bike photos inspected'}</label>)}</div>
    <Textarea aria-label={`Review notes for ${bike.title}`} placeholder="Review notes / reason for returning to host" maxLength={1500} value={note} onChange={e => setNote(e.target.value)} />
    <div className="flex flex-wrap gap-2"><Button disabled={busy || isLoading || !!error || paths.some(p => !urls[p]) || !canApproveListing(checks.id, checks.licence, checks.photos, bike.bike_photo_paths.length)} onClick={() => decide(true)}><Check />Approve listing</Button><Button variant="outline" disabled={busy || !note.trim()} onClick={() => decide(false)}><X />Return to host</Button></div>
  </article>;
}
export function ListingReviewQueue() {
  const { data, isLoading, error } = useQuery({ queryKey: ['review-queue'], queryFn: async () => {
    const bikes = await supabase.from('bikes').select('*').eq('approval_status', 'pending').order('created_at');
    if (bikes.error) throw bikes.error;
    const reviews = await supabase.from('listing_reviews').select('*');
    if (reviews.error) throw reviews.error;
    return { bikes: bikes.data, reviews: reviews.data };
  } });
  return <section className="mt-10 border-t border-border pt-8"><h2 className="text-xl font-semibold">Host verification & bike inspections</h2><div className="mt-4 space-y-4">{isLoading ? <p>Loading submissions…</p> : error ? <p className="text-destructive">Unable to load submissions.</p> : data?.bikes.length ? data.bikes.map(bike => { const review = data.reviews.find(r => r.bike_id === bike.id); return review ? <ReviewItem key={`${bike.id}-${review.submitted_at}`} bike={bike} review={review} /> : <article key={bike.id} className="rounded-lg border border-border p-4"><h3 className="font-medium">{bike.title}</h3><p className="text-sm text-muted-foreground">Waiting for the host’s ID, licence and inspection photos.</p></article>; }) : <p className="text-sm text-muted-foreground">No listings awaiting review.</p>}</div></section>;
}
