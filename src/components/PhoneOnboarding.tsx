import { useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouterState } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { validPhone } from '@/lib/review-rules';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
export function useContactPhone() {
 const { user } = useAuth();
 return useQuery({ queryKey: ['my-phone', user?.id], enabled: !!user, queryFn: async () => {
  if (!user) return null;
  const { data, error } = await supabase.from('contact_phones').select('phone').eq('user_id', user.id).maybeSingle();
  if (error) throw error; return data;
 }});
}
export function PhoneOnboarding({ children }: { children: ReactNode }) {
 const { user, loading } = useAuth(); const qc = useQueryClient(); const phoneQuery = useContactPhone();
 const path = useRouterState({ select: s => s.location.pathname });
 const [phone, setPhone] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
 if (!user || path === '/reset-password') return children;
 if (loading || phoneQuery.isLoading) return <p className="page-width py-10">Loading your account…</p>;
 if (phoneQuery.data?.phone) return children;
 const save = async (e: React.FormEvent) => {
  e.preventDefault(); if (!validPhone(phone)) { setError('Enter a valid phone number'); return; }
  setBusy(true); setError('');
  const { error: saveError } = await supabase.from('contact_phones').upsert({ user_id: user.id, phone: phone.trim(), updated_at: new Date().toISOString() });
  setBusy(false); if (saveError) { setError(saveError.message); return; }
  qc.setQueryData(['my-phone', user.id], { phone: phone.trim() });
 };
 return <section className="mx-auto max-w-md px-5 py-12"><h1 className="text-2xl font-semibold">Complete your account</h1><p className="mt-2 text-sm text-muted-foreground">A phone number is required for new and existing accounts. It is shared in chat only after the bike owner accepts.</p><form onSubmit={save} className="mt-6 space-y-4"><Label htmlFor="required-phone">Phone number</Label><Input id="required-phone" type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} maxLength={16} required />{(error || phoneQuery.isError) && <p role="alert" className="text-sm text-destructive">{error || 'Could not load your number. Please retry.'}</p>}<Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save and continue'}</Button><Button variant="ghost" type="button" onClick={() => supabase.auth.signOut()}>Sign out</Button></form></section>;
}
