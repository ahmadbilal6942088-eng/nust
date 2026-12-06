import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { validCnic } from '@/lib/review-rules';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
export function useRenterVerification() {
 const { user } = useAuth();
 return useQuery({ queryKey: ['renter-verification', user?.id], enabled: !!user, queryFn: async () => {
  if (!user) return null;
  const { data, error } = await supabase.from('renter_verifications').select('*').eq('user_id', user.id).maybeSingle();
  if (error) throw error; return data;
 }});
}
export function RenterVerification() {
 const { user } = useAuth(); const qc = useQueryClient(); const { data: verification, isLoading, isError } = useRenterVerification();
 const [form, setForm] = useState({ full_name: '', university: '', student_number: '', cnic_number: '' });
 const [file, setFile] = useState<File>(); const [busy, setBusy] = useState(false);
 if (!user) return null;
 const submit = async (e: React.FormEvent) => {
  e.preventDefault(); if (!file || !validCnic(form.cnic_number)) { toast.error('Add a student-card photo and a 13-digit CNIC number'); return; }
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) { toast.error('Choose a JPG, PNG or WebP photo under 10 MB'); return; }
  setBusy(true);
  try {
   const path = `${user.id}/${crypto.randomUUID()}.${file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'}`;
   const upload = await supabase.storage.from('renter-verification').upload(path, file, { upsert: false }); if (upload.error) throw upload.error;
   const { error } = await supabase.from('renter_verifications').upsert({ user_id: user.id, ...form, student_card_path: path }); if (error) throw error;
   await qc.invalidateQueries({ queryKey: ['renter-verification'] }); toast.success('Submitted for admin review');
  } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not submit verification'); } finally { setBusy(false); }
 };
 return <section className="mt-6 border-t border-border pt-6"><h2 className="font-semibold">Renter verification</h2><p className="mt-1 text-sm text-muted-foreground">Your student card and CNIC details are private to you and the CampusRide admin. Admin approval is required before booking.</p>{isLoading ? <p>Loading…</p> : isError ? <p role="alert">Could not load verification. Refresh to retry.</p> : verification?.status === 'approved' ? <p className="mt-3 font-medium">Approved — you can rent bikes.</p> : verification?.status === 'pending' ? <p className="mt-3">Awaiting admin review.</p> : <form onSubmit={submit} className="mt-4 space-y-4">{verification?.review_note && <p role="alert" className="text-sm text-destructive">Changes requested: {verification.review_note}</p>}{(['full_name','university','student_number','cnic_number'] as const).map(key => <div key={key}><Label htmlFor={`verify-${key}`}>{({ full_name: 'Full name (as on student card)', university: 'University / institution', student_number: 'Student / registration number', cnic_number: 'CNIC number (13 digits)' })[key]}</Label><Input id={`verify-${key}`} required minLength={key === 'cnic_number' ? 13 : 2} maxLength={key === 'cnic_number' ? 13 : 100} value={form[key]} onChange={e => setForm({ ...form, [key]: key === 'cnic_number' ? e.target.value.replace(/\D/g,'') : e.target.value })} /></div>)}<div><Label htmlFor="student-card">Student-card photo</Label><Input id="student-card" type="file" accept="image/jpeg,image/png,image/webp" required onChange={e => setFile(e.target.files?.[0])} /></div><Button disabled={busy} type="submit">{busy ? 'Submitting…' : 'Submit for admin review'}</Button></form>}</section>;
}
