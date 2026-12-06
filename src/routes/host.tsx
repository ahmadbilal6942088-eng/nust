import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { RequireSignIn } from "@/components/SiteHeader";
import { OwnerTermsGate } from "@/components/TermsGate";
import { pkr } from "@/lib/format";
import { HostPhotoInput } from "@/components/HostPhotoInput";
import { uploadHostPhoto } from "@/lib/host-media";

export const Route = createFileRoute("/host")({
  head: () => ({ meta: [
    { title: "Become a host | CampusRide" },
    { name: "description", content: "List your idle motorcycle and earn from verified fellow students." },
    { property: "og:title", content: "Become a host | CampusRide" },
    { property: "og:description", content: "Turn your idle bike into passive income on campus." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: HostPage,
});

const bikeSchema = z.object({
  title: z.string().trim().min(3, "Give your bike a title").max(80),
  model: z.string().trim().max(60),
  location: z.string().trim().min(2, "Add a pickup spot").max(80),
  description: z.string().trim().max(1500),
  hourly_rate: z.coerce.number().min(50).max(100000),
  daily_rate: z.coerce.number().min(100).max(100000),
  weekend_rate: z.coerce.number().min(100).max(200000),
});

const empty = { title: "", model: "", location: "NUST H-12 hostels", description: "", hourly_rate: "200", daily_rate: "1500", weekend_rate: "2800" };

function HostPage() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState(empty);
  const [helmet, setHelmet] = useState(true);
  const [photos, setPhotos] = useState<File[]>([]);
  const [idPhotos, setIdPhotos] = useState<File[]>([]);
  const [licencePhotos, setLicencePhotos] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [resubmitId, setResubmitId] = useState<string | null>(null);
  const { data: reviews = [] } = useQuery({ enabled: !!user, queryKey: ["host-reviews", user?.id], queryFn: async () => {
    if (!user) return [];
    const result = await supabase.from("listing_reviews").select("*").eq("owner_id", user.id);
    if (result.error) throw result.error;
    return result.data;
  } });
  const { data: bikes = [] } = useQuery({ enabled: !!user, queryKey: ["my-bikes", user?.id], queryFn: async () => {
    if (!user) return [];
    const result = await supabase.from("bikes").select("*").eq("owner_id", user.id).order("created_at", { ascending: false });
    if (result.error) throw result.error;
    return result.data;
  } });

  if (loading) return null;
  if (!user) return <RequireSignIn what="host your bike" />;

  const refresh = () => { qc.invalidateQueries({ queryKey: ["host-reviews"] }); qc.invalidateQueries({ queryKey: ["my-bikes"] }); qc.invalidateQueries({ queryKey: ["bikes"] }); };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = bikeSchema.safeParse(form);
    if (!p.success) { toast.error(p.error.issues[0]?.message); return; }
    const idFile = idPhotos[0], licenceFile = licencePhotos[0];
    if (!photos.length || !idFile || !licenceFile) { toast.error("Add bike photos, your student ID and driving licence"); return; }
    setBusy(true);
    try {
      const bikePaths = await Promise.all(photos.map(file => uploadHostPhoto(file, user.id, 'bikes')));
      const idPath = await uploadHostPhoto(idFile, user.id, 'documents');
      const licencePath = await uploadHostPhoto(licenceFile, user.id, 'documents');
      let bikeId = resubmitId;
      if (bikeId) {
        const result = await supabase.from("bikes").update({ ...p.data, image_url: null, bike_photo_paths: bikePaths, helmet_included: helmet, approval_status: 'pending' }).eq("id", bikeId);
        if (result.error) throw result.error;
      } else {
        const result = await supabase.from("bikes").insert({ ...p.data, bike_photo_paths: bikePaths, helmet_included: helmet, owner_id: user.id }).select('id').single();
        if (result.error) throw result.error;
        bikeId = result.data.id;
        setResubmitId(bikeId);
      }
      const result = await supabase.from("listing_reviews").upsert({ bike_id: bikeId, owner_id: user.id, id_path: idPath, licence_path: licencePath, submitted_at: new Date().toISOString() });
      if (result.error) throw result.error;
      toast.success("Submitted for admin review");
      setForm(empty); setPhotos([]); setIdPhotos([]); setLicencePhotos([]); setResubmitId(null); refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to submit. Please try again."); }
    finally { setBusy(false); }

  };
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="page-width grid gap-12 py-10 lg:grid-cols-[1fr_1fr]">
      <OwnerTermsGate />
      <section>
        <h1 className="text-3xl font-semibold">{resubmitId ? "Resubmit your bike" : "List your bike"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">You keep basic mechanical fitness and valid registration; renters cover fuel, challans and accidental damage.</p>
        <form onSubmit={add} className="mt-6 space-y-4">
          <div><Label htmlFor="t">Title</Label><Input id="t" placeholder="Honda CD 70 near Ghazali hostel" value={form.title} onChange={set("title")} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="m">Model</Label><Input id="m" placeholder="Honda CD 70, 2022" value={form.model} onChange={set("model")} /></div>
            <div><Label htmlFor="l">Pickup spot</Label><Input id="l" value={form.location} onChange={set("location")} /></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><Label htmlFor="h">Hourly (PKR)</Label><Input id="h" type="number" value={form.hourly_rate} onChange={set("hourly_rate")} /></div>
            <div><Label htmlFor="d">Daily (PKR)</Label><Input id="d" type="number" value={form.daily_rate} onChange={set("daily_rate")} /></div>
            <div><Label htmlFor="w">Holidays (PKR per day)</Label><Input id="w" type="number" value={form.weekend_rate} onChange={set("weekend_rate")} /></div>
          </div>
          <HostPhotoInput label="Bike inspection photos (up to 6)" files={photos} onChange={setPhotos} multiple />
          <p className="text-xs text-muted-foreground">Front, back and both sides, including existing damage. JPG, PNG or WebP — photos are resized automatically for fast mobile loading.</p>
          <HostPhotoInput label="Student ID" files={idPhotos} onChange={setIdPhotos} />
          <HostPhotoInput label="Driving licence" files={licencePhotos} onChange={setLicencePhotos} />
          <p className="text-xs text-muted-foreground">ID and licence photos are private: only you and admins can view them.</p>
          <div><Label htmlFor="desc">Description</Label><Textarea id="desc" rows={4} value={form.description} onChange={set("description")} /></div>
          <label className="flex items-center gap-3 text-sm"><Switch checked={helmet} onCheckedChange={setHelmet} />Certified helmet included</label>
          <Button type="submit" disabled={busy}>{busy ? "Uploading & submitting…" : "Submit for review"}</Button>
          {resubmitId && <Button type="button" variant="ghost" disabled={busy} onClick={() => { setResubmitId(null); setForm(empty); setPhotos([]); setIdPhotos([]); setLicencePhotos([]); }}>Cancel editing</Button>}
        </form>
      </section>
      <section>
        <h2 className="text-xl font-semibold">My bikes</h2>
        {bikes.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No bikes yet.</p> : (
          <ul className="mt-4 space-y-3">
            {bikes.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4">
                <div><Link to="/bikes/$id" params={{ id: b.id }} className="font-medium hover:underline">{b.title}</Link><p className="text-sm text-muted-foreground">{pkr(b.daily_rate)} / day · {b.approval_status === 'approved' ? 'Approved' : b.approval_status === 'rejected' ? 'Changes requested' : 'Awaiting review'}</p>
                  {reviews.find(r => r.bike_id === b.id)?.review_note && <p className="mt-1 max-w-sm text-sm text-destructive">{reviews.find(r => r.bike_id === b.id)?.review_note}</p>}</div>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 text-xs"><Switch checked={b.available} onCheckedChange={async (v) => { await supabase.from("bikes").update({ available: v }).eq("id", b.id); refresh(); }} />{b.available ? "Listed" : "Unlisted"}</label>
                  <Button variant="outline" size="sm" onClick={async () => { const v = !b.available; if (!v && !confirm("Unlist this bike? Renters won't be able to book it until you list it again.")) return; await supabase.from("bikes").update({ available: v }).eq("id", b.id); refresh(); }}>{b.available ? "Unlist" : "List again"}</Button>
                  {b.approval_status !== 'approved' && <Button variant="outline" size="sm" disabled={busy} onClick={() => {
                    setResubmitId(b.id); setForm({ title: b.title, model: b.model, location: b.location, description: b.description, hourly_rate: String(b.hourly_rate), daily_rate: String(b.daily_rate), weekend_rate: String(b.weekend_rate) }); setHelmet(b.helmet_included); setPhotos([]); setIdPhotos([]); setLicencePhotos([]); window.scrollTo({ top: 0 });
                  }}>Resubmit</Button>}
                  <Button variant="ghost" size="sm" onClick={async () => { if (!confirm("Remove this listing?")) return; await supabase.from("bikes").delete().eq("id", b.id); refresh(); }}>Remove</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
