import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { Lock, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { RequireSignIn } from "@/components/SiteHeader";
import { pkr, quote } from "@/lib/format";
import { uploadAvatar, removeAvatar } from "@/lib/host-media";
import { ListingReviewQueue } from "@/components/ListingReviewQueue";
import { AdminReviewQueues } from "@/components/AdminReviewQueues";
import { RenterVerification } from "@/components/RenterVerification";
import { useContactPhone } from "@/components/PhoneOnboarding";
import { validPhone } from "@/lib/review-rules";
import { RevenueBoard } from "@/components/RevenueBoard";
import { PaymentQueue } from "@/components/PaymentQueue";
import { DEFAULT_SECURITY_DEPOSIT } from "@/lib/listing-rules";
import { AccountSecurity } from "@/components/AccountSecurity";
import { ThankYouEmailPreview } from "@/components/ThankYouEmailPreview";
import { useAvatarUrl } from "@/components/SiteHeader";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [
    { title: "Settings | CampusRide" },
    { name: "description", content: "Manage your CampusRide profile and platform settings." },
    { property: "og:title", content: "Settings | CampusRide" },
    { property: "og:description", content: "Profile and platform settings." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: SettingsPage,
});

const settingsSchema = z.object({
  commission_pct: z.coerce.number().min(0).max(50),
  security_deposit: z.coerce.number().min(0).max(100000),
});

function SettingsPage() {
  const { user, isAdmin, loading, refreshRole } = useAuth();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [vals, setVals] = useState({ commission_pct: "15", security_deposit: String(DEFAULT_SECURITY_DEPOSIT) });
  const [pay, setPay] = useState({ payment_account_title: "", payment_bank: "", payment_account_number: "", payment_wallet: "", payment_instructions: "" });

  const { data: profile } = useQuery({ enabled: !!user, queryKey: ["profile", user?.id], queryFn: async () => { if (!user) return null; return (await supabase.from("profiles").select("full_name, avatar_url").eq("id", user.id).maybeSingle()).data; } });
  const { data: avatarUrl } = useAvatarUrl(profile?.avatar_url);
  const { data: s } = useQuery({ queryKey: ["settings"], queryFn: async () => (await supabase.from("platform_settings").select("*").eq("id", 1).single()).data });
  const { data: adminExists } = useQuery({ enabled: !!user && !isAdmin, queryKey: ["admin-exists"], queryFn: async () => (await supabase.rpc("admin_exists")).data });

  useEffect(() => { if (profile) setName(profile.full_name); }, [profile]);
  const { data: myPhone } = useContactPhone();
  useEffect(() => { if (myPhone) setPhone(myPhone.phone); }, [myPhone]);
  useEffect(() => { if (s) { setVals({ commission_pct: String(s.commission_pct), security_deposit: String(s.security_deposit) }); setPay({ payment_account_title: s.payment_account_title, payment_bank: s.payment_bank, payment_account_number: s.payment_account_number, payment_wallet: s.payment_wallet, payment_instructions: s.payment_instructions }); } }, [s]);

  if (loading) return null;
  if (!user) return <RequireSignIn what="open settings" />;

  const changeAvatar = async (file: File | undefined) => {
    if (!file) return;
    try {
      const path = await uploadAvatar(file, user.id);
      if (profile?.avatar_url) await removeAvatar(profile.avatar_url);
      const { error } = await supabase.from("profiles").update({ avatar_url: path }).eq("id", user.id);
      if (error) throw error;
      toast.success("Profile photo updated");
      qc.invalidateQueries({ queryKey: ["profile", user.id] });
      qc.invalidateQueries({ queryKey: ["header-profile", user.id] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not upload photo");
    }
  };
  const deleteAvatar = async () => {
    if (!profile?.avatar_url) return;
    await removeAvatar(profile.avatar_url);
    const { error } = await supabase.from("profiles").update({ avatar_url: null }).eq("id", user.id);
    error ? toast.error(error.message) : toast.success("Profile photo removed");
    qc.invalidateQueries({ queryKey: ["profile", user.id] });
    qc.invalidateQueries({ queryKey: ["header-profile", user.id] });
  };

  const savePhone = async () => {
    const p = phone.trim();
    if (!validPhone(p)) { toast.error("Enter a valid phone number"); return; }
    const { error } = await supabase.from("contact_phones").upsert({ user_id: user.id, phone: p, updated_at: new Date().toISOString() });
    if (error) { toast.error(error.message); return; }
    qc.setQueryData(["my-phone", user.id], { phone: p });
    qc.invalidateQueries({ queryKey: ["chat-phone"] });
    toast.success("Phone saved");
  };
  const saveName = async () => {
    const n = name.trim().slice(0, 80);
    const { error } = await supabase.from("profiles").upsert({ id: user.id, full_name: n });
    error ? toast.error(error.message) : toast.success("Name saved");
  };
  const saveSettings = async () => {
    const p = settingsSchema.safeParse(vals);
    if (!p.success) { toast.error(p.error.issues[0]?.message); return; }
    const { error } = await supabase.from("platform_settings").update({ ...p.data, updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) { toast.error(error.message); return; }
    toast.success("Platform settings updated for all new bookings");
    qc.invalidateQueries({ queryKey: ["settings"] });
  };
  const savePay = async () => {
    const clean = Object.fromEntries(Object.entries(pay).map(([k, v]) => [k, v.trim()])) as typeof pay;
    const { error } = await supabase.from("platform_settings").update({ ...clean, updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) { toast.error(error.message); return; }
    toast.success("Payment details saved");
    qc.invalidateQueries({ queryKey: ["settings"] });
  };
  const claim = async () => {
    const { data, error } = await supabase.rpc("claim_owner_admin");
    if (error || !data) { toast.error("Owner access is already taken"); return; }
    await refreshRole();
    toast.success("You are now the platform owner");
  };

  const preview = quote(1500, 1, Number(vals.commission_pct) || 0);

  return (
    <div className="page-width max-w-3xl py-10">
      <h1 className="text-3xl font-semibold">Settings</h1>
      <section className="mt-8 rounded-xl border border-border p-6">
        <h2 className="font-semibold">Profile</h2>
        <p className="text-sm text-muted-foreground">{user.email}</p>
        <div className="mt-4 flex items-center gap-4">
          {avatarUrl ? (
            <img src={avatarUrl} alt="Your profile photo" className="size-16 rounded-full object-cover" />
          ) : (
            <span className="flex size-16 items-center justify-center rounded-full bg-muted text-xl font-semibold text-muted-foreground">{(name || user.email)?.[0]?.toUpperCase()}</span>
          )}
          <div className="flex flex-col gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input px-3 py-2 text-sm font-medium hover:bg-accent">
              <Camera className="size-4" /> {avatarUrl ? "Change photo" : "Add photo (optional)"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { void changeAvatar(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            {avatarUrl && <Button variant="ghost" className="h-8 px-2 text-xs text-muted-foreground" onClick={() => void deleteAvatar()}>Remove photo</Button>}
          </div>
        </div>
        <div className="mt-4 flex gap-2"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={80} /><Button onClick={saveName}>Save</Button></div>
        <div className="mt-3 flex gap-2"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone for calls, e.g. 0300 1234567" maxLength={16} inputMode="tel" /><Button variant="outline" onClick={savePhone}>Save phone</Button></div>
        <p className="mt-1 text-xs text-muted-foreground">Required for your account; shared only after the bike owner accepts your chat.</p>
      </section>

      <RenterVerification />
      <AccountSecurity />
      {isAdmin && <RevenueBoard />}
      {isAdmin && <AdminReviewQueues />}
      {isAdmin && <PaymentQueue />}
      {isAdmin && <ListingReviewQueue />}
      {isAdmin && <ThankYouEmailPreview />}
      {isAdmin ? (
        <section className="mt-6 rounded-xl border border-primary p-6">
          <h2 className="flex items-center gap-2 font-semibold"><Lock className="size-4 text-primary" />Owner controls</h2>
          <p className="text-sm text-muted-foreground">Only you can change how each payment is split. Changes apply to new bookings instantly.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="c">Commission (% of rental)</Label><Input id="c" type="number" value={vals.commission_pct} onChange={(e) => setVals({ ...vals, commission_pct: e.target.value })} /></div>
            <div><Label htmlFor="dp">Deposit (PKR)</Label><Input id="dp" type="number" value={vals.security_deposit} onChange={(e) => setVals({ ...vals, security_deposit: e.target.value })} /></div>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">On a {pkr(1500)} day: host gets {pkr(preview.hostPayout)}, renter pays {pkr(preview.total)}, platform earns {pkr(preview.platform)}.</p>
          <Button className="mt-4" onClick={saveSettings}>Save owner settings</Button>
          <div className="mt-8 border-t border-border pt-6">
            <h3 className="font-semibold">Your payment details</h3>
            <p className="text-sm text-muted-foreground">Renters see these on their trip and send the rent here.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="pt">Account title</Label><Input id="pt" value={pay.payment_account_title} onChange={(e) => setPay({ ...pay, payment_account_title: e.target.value })} maxLength={80} /></div>
              <div><Label htmlFor="pb">Bank</Label><Input id="pb" value={pay.payment_bank} onChange={(e) => setPay({ ...pay, payment_bank: e.target.value })} maxLength={80} /></div>
              <div><Label htmlFor="pa">Account number / IBAN</Label><Input id="pa" value={pay.payment_account_number} onChange={(e) => setPay({ ...pay, payment_account_number: e.target.value })} maxLength={40} /></div>
              <div><Label htmlFor="pw">JazzCash / Easypaisa number</Label><Input id="pw" value={pay.payment_wallet} onChange={(e) => setPay({ ...pay, payment_wallet: e.target.value })} maxLength={40} /></div>
              <div className="sm:col-span-2"><Label htmlFor="pi">Instructions (optional)</Label><Input id="pi" value={pay.payment_instructions} onChange={(e) => setPay({ ...pay, payment_instructions: e.target.value })} maxLength={200} /></div>
            </div>
            <Button className="mt-4" onClick={savePay}>Save payment details</Button>
          </div>
        </section>
      ) : adminExists === false ? (
        <section className="mt-6 rounded-xl border border-dashed border-border p-6">
          <h2 className="font-semibold">Claim owner access</h2>
          <p className="mt-1 text-sm text-muted-foreground">No owner is set yet. The first account to claim this controls commission, fees and deposits — do this from your own account.</p>
          <Button className="mt-4" onClick={claim}>Make me the owner</Button>
        </section>
      ) : null}
    </div>
  );
}
