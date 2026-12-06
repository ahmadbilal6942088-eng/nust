import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [
    { title: "Sign in | CampusRide" },
    { name: "description", content: "Sign in or create your CampusRide account to rent or host bikes." },
    { property: "og:title", content: "Sign in | CampusRide" },
    { property: "og:description", content: "Join the student bike-sharing community." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AuthPage,
});

const schema = z.object({ email: z.string().trim().email().max(255), password: z.string().min(8, "Password must be at least 8 characters").max(72), name: z.string().trim().max(80) });

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [form, setForm] = useState({ email: "", password: "", name: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = schema.safeParse(form);
    if (!p.success) { toast.error(p.error.issues[0]?.message); return; }
    setBusy(true);
    const { email, password, name } = p.data;
    const res = mode === "in"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { full_name: name } } });
    setBusy(false);
    if (res.error) { toast.error(res.error.message); return; }
    if (mode === "up" && !res.data.session) { toast.success("Check your email to confirm your account."); return; }
    navigate({ to: "/" });
  };

  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) { toast.error("Google sign-in failed"); return; }
    if (r.redirected) return;
    navigate({ to: "/" });
  };

  const sendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const e2 = z.string().trim().email().safeParse(form.email);
    if (!e2.success) { toast.error("Enter the email you signed up with"); return; }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(e2.data, { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`Reset link sent to ${e2.data} — check your email`);
    setMode("in");
  };

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-2xl font-semibold">{mode === "forgot" ? "Reset your password" : mode === "in" ? "Welcome back" : "Create your account"}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{mode === "forgot" ? "Enter your signup email and we'll send you a reset link." : "Rent or host bikes within your campus community."}</p>
      {mode === "forgot" ? (
        <form onSubmit={sendReset} className="mt-6 space-y-4">
          <div><Label htmlFor="email">Email</Label><Input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <Button type="submit" className="w-full rounded-md" disabled={busy}>Send reset link</Button>
        </form>
      ) : (
        <>
          <Button variant="outline" className="mt-6 w-full rounded-md" onClick={google}>Continue with Google</Button>
          <div className="my-5 text-center text-xs text-muted-foreground">or</div>
          <form onSubmit={submit} className="space-y-4">
            {mode === "up" && <div><Label htmlFor="name">Full name</Label><Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>}
            <div><Label htmlFor="email">Email</Label><Input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div><Label htmlFor="pw">Password</Label><Input id="pw" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
            <Button type="submit" className="w-full rounded-md" disabled={busy}>{mode === "in" ? "Sign in" : "Sign up"}</Button>
          </form>
          {mode === "in" && <button className="mt-3 w-full text-sm text-muted-foreground underline" onClick={() => setMode("forgot")}>Forgot password?</button>}
        </>
      )}
      {mode !== "forgot" && (
        <button className="mt-4 w-full text-sm text-muted-foreground underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>
          {mode === "in" ? "New here? Create an account" : "Already have an account? Sign in"}
        </button>
      )}
      {mode === "forgot" && (
        <button className="mt-4 w-full text-sm text-muted-foreground underline" onClick={() => setMode("in")}>Back to sign in</button>
      )}
    </div>
  );
}
