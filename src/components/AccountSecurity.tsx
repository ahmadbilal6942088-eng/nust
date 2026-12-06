import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ShieldCheck } from "lucide-react";
import type { UserIdentity } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

const label = (p: string) => (p === "google" ? "Google" : p === "email" ? "Email & password" : p);

export function AccountSecurity() {
  const [ids, setIds] = useState<UserIdentity[]>([]);
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data } = await supabase.auth.getUserIdentities();
    setIds(data?.identities ?? []);
  };
  useEffect(() => { load(); }, []);

  const hasPassword = ids.some((i) => i.provider === "email");

  const change = async () => {
    if (next.length < 8) { toast.error("New password must be at least 8 characters"); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser(
      hasPassword ? { password: next, current_password: cur } as never : { password: next },
    );
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    setCur(""); setNext("");
    toast.success("Password updated");
    load();
  };

  const unlink = async (i: UserIdentity) => {
    if (ids.length < 2) { toast.error("You need at least one sign-in method"); return; }
    const { error } = await supabase.auth.unlinkIdentity(i);
    if (error) { toast.error(error.message); return; }
    toast.success(`${label(i.provider)} disconnected`);
    load();
  };

  const signOutAll = async () => {
    const { error } = await supabase.auth.signOut({ scope: "global" });
    if (error) { toast.error(error.message); return; }
    toast.success("Signed out on all devices");
  };

  return (
    <section className="mt-6 rounded-xl border border-border p-6">
      <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-4 text-primary" />Security</h2>

      <h3 className="mt-4 text-sm font-medium">{hasPassword ? "Change password" : "Set a password"}</h3>
      <p className="text-xs text-muted-foreground">At least 8 characters. Passwords found in known data leaks are rejected.</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        {hasPassword && <Input type="password" autoComplete="current-password" placeholder="Current password" value={cur} onChange={(e) => setCur(e.target.value)} />}
        <Input type="password" autoComplete="new-password" placeholder="New password" value={next} onChange={(e) => setNext(e.target.value)} />
        <Button onClick={change} disabled={busy}>Update</Button>
      </div>

      <h3 className="mt-6 text-sm font-medium">Connected accounts</h3>
      <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
        {ids.map((i) => (
          <li key={i.identity_id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <span>{label(i.provider)} <span className="text-muted-foreground">· {String(i.identity_data?.["email"] ?? "")}</span></span>
            {ids.length > 1 && <Button size="sm" variant="outline" onClick={() => unlink(i)}>Disconnect</Button>}
          </li>
        ))}
        {ids.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">Loading…</li>}
      </ul>

      <Button variant="outline" className="mt-6" onClick={signOutAll}>Sign out on all devices</Button>
    </section>
  );
}
