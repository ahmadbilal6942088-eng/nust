import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { Phone, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { RequireSignIn } from "@/components/SiteHeader";
import { InspectionCard } from "@/components/InspectionVideo";
import { ChatAttachButtons, ChatAttachment } from "@/components/ChatMedia";

export const Route = createFileRoute("/messages")({
  validateSearch: z.object({ with: z.string().uuid().optional(), bike: z.string().uuid().optional() }),
  head: () => ({ meta: [
    { title: "Messages | CampusRide" },
    { name: "description", content: "Chat live with bike owners and renters on CampusRide." },
    { property: "og:title", content: "Messages | CampusRide" },
    { property: "og:description", content: "Real-time chat between student hosts and renters." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: MessagesPage,
});

function MessagesPage() {
  const { user, loading } = useAuth();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/messages" });
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  const { data: msgs = [] } = useQuery({ enabled: !!user, queryKey: ["messages", user?.id], queryFn: async () => (await supabase.from("messages").select("*").order("created_at")).data ?? [] });

  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("messages-live").on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => qc.invalidateQueries({ queryKey: ["messages"] })).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, qc]);

  const partners = useMemo(() => {
    const ids = new Set<string>();
    msgs.forEach((m) => ids.add(m.sender_id === user?.id ? m.recipient_id : m.sender_id));
    if (search.with) ids.add(search.with);
    return [...ids];
  }, [msgs, user, search.with]);

  const { data: names = {} } = useQuery({ enabled: partners.length > 0, queryKey: ["names", partners.join()], queryFn: async () => {
    const { data } = await supabase.from("profiles").select("id, full_name").in("id", partners);
    return Object.fromEntries((data ?? []).map((p) => [p.id, p.full_name]));
  } });

  const bikeIds = useMemo(() => {
    const ids = new Set<string>();
    msgs.forEach((m) => m.bike_id && ids.add(m.bike_id));
    if (search.bike) ids.add(search.bike);
    return [...ids];
  }, [msgs, search.bike]);

  const { data: owners = {} } = useQuery({ enabled: bikeIds.length > 0, queryKey: ["chat-bike-owners", bikeIds.join()], queryFn: async () => {
    const { data } = await supabase.from("bikes").select("id, owner_id").in("id", bikeIds);
    return Object.fromEntries((data ?? []).map((b) => [b.owner_id, true]));
  } });

  const labelFor = (id: string) => names[id]?.trim() || (owners[id] ? "Bike owner" : "Student");

  const active = search.with ?? partners[0];
  const thread = msgs.filter((m) => m.sender_id === active || m.recipient_id === active);

  const { data: acceptances = [] } = useQuery({ enabled: !!user, queryKey: ["chat-acceptances", user?.id], queryFn: async () => { if (!user) return []; return (await supabase.from("chat_acceptances").select("*").or(`requester_id.eq.${user.id},owner_id.eq.${user.id}`)).data ?? []; } });
  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("acceptances-live").on("postgres_changes", { event: "*", schema: "public", table: "chat_acceptances" }, () => qc.invalidateQueries({ queryKey: ["chat-acceptances"] })).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, qc]);

  const ownerId = active ? (owners[active] ? active : owners[user?.id ?? ""] ? user?.id ?? null : null) : null;
  const requesterId = active && ownerId ? (ownerId === active ? user?.id ?? null : active) : null;
  const accepted = !!ownerId && acceptances.some((a) => a.owner_id === ownerId && a.requester_id === requesterId);
  const isOwnerSide = !!user && ownerId === user.id;

  const { data: phone } = useQuery({ enabled: !!user && !!active && accepted, queryKey: ["chat-phone", user?.id, active, accepted], refetchInterval: 15000, queryFn: async () => { if (!active) return null; const { data, error } = await supabase.rpc("get_chat_phone", { p_partner: active }); if (error) throw error; return data; } });

  const acceptChat = async () => {
    if (!user || !active || !requesterId) return;
    const { error } = await supabase.from("chat_acceptances").insert({ owner_id: user.id, requester_id: requesterId });
    if (error) { toast.error(error.message); return; }
    toast.success("Chat accepted — your number is now shared");
    qc.invalidateQueries({ queryKey: ["chat-acceptances"] });
  };
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [thread.length]);

  if (loading) return null;
  if (!user) return <RequireSignIn what="chat with bike owners" />;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || !active) return;
    if (body.length > 2000) { toast.error("Message is too long"); return; }
    setText("");
    const { error } = await supabase.from("messages").insert({ sender_id: user.id, recipient_id: active, body, bike_id: search.bike ?? null });
    if (error) toast.error(error.message);
  };

  return (
    <div className="page-width py-8">
      <h1 className="text-3xl font-semibold">Messages</h1>
      <div className="mt-6 grid h-[65vh] overflow-hidden rounded-xl border border-border md:grid-cols-[260px_1fr]">
        <aside className="hidden overflow-y-auto border-r border-border md:block">
          {partners.length === 0 && <p className="p-5 text-sm text-muted-foreground">No conversations yet. Open a bike and tap “Chat with owner”.</p>}
          {partners.map((p) => (
            <button key={p} onClick={() => navigate({ search: { with: p } })} className={`block w-full border-b border-border px-5 py-4 text-left text-sm ${p === active ? "bg-muted font-semibold" : ""}`}>{labelFor(p)}</button>
          ))}
        </aside>
        <section className="flex min-h-0 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3 font-semibold">
            <span className="py-1">{active ? labelFor(active) : "Select a conversation"}</span>
            {active && (accepted
              ? (phone
                ? <Button size="sm" variant="outline" asChild><a href={`tel:${phone.replace(/\s/g, "")}`}><Phone className="size-4" />{phone}</a></Button>
                : <span className="text-xs font-normal text-muted-foreground">No phone number shared</span>)
              : isOwnerSide
                ? <Button size="sm" onClick={acceptChat}>Accept chat</Button>
                : <span className="text-xs font-normal text-muted-foreground">Number shared once the owner accepts your chat</span>)}
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-5">
            {thread.map((m) => (
              <div key={m.id} className={`flex ${m.sender_id === user.id ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${m.sender_id === user.id ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{m.inspection_id ? <InspectionCard inspectionId={m.inspection_id} viewerId={user.id} /> : m.attachment_path && m.attachment_kind ? <ChatAttachment path={m.attachment_path} kind={m.attachment_kind} name={m.attachment_name} /> : m.body}</div>
              </div>
            ))}
            <div ref={bottom} />
          </div>
          {active && (
            <form onSubmit={send} className="flex gap-2 border-t border-border p-3">
              <ChatAttachButtons userId={user.id} onSend={async (a) => { const { error } = await supabase.from("messages").insert({ sender_id: user.id, recipient_id: active, bike_id: search.bike ?? null, ...a }); if (error) toast.error(error.message); }} />
              <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about pickup, fuel level, helmet…" maxLength={2000} />
              <Button type="submit" size="icon" aria-label="Send"><Send /></Button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
