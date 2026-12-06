import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileText, Mic, Paperclip, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const MAX = 50 * 1024 * 1024;
type Kind = "image" | "video" | "audio" | "voice" | "file";
type Send = (a: { attachment_path: string; attachment_kind: Kind; attachment_name: string; body: string }) => Promise<void>;

const kindOf = (t: string): Kind => t.startsWith("image/") ? "image" : t.startsWith("video/") ? "video" : t.startsWith("audio/") ? "audio" : "file";
const labels: Record<Kind, string> = { image: "📷 Photo", video: "🎬 Video", audio: "🎵 Audio", voice: "🎤 Voice message", file: "📎 File" };

async function upload(userId: string, blob: Blob, name: string) {
  const ext = (name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8);
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("chat-media").upload(path, blob, { contentType: blob.type || "application/octet-stream" });
  if (error) throw error;
  return path;
}

/** Attach button (photos, videos, files) + hold-free voice recorder. */
export function ChatAttachButtons({ userId, onSend }: { userId: string; onSend: Send }) {
  const input = useRef<HTMLInputElement>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);

  const sendBlob = async (blob: Blob, name: string, kind: Kind) => {
    if (blob.size > MAX) { toast.error("Files must be under 50 MB"); return; }
    setBusy(true);
    try {
      const path = await upload(userId, blob, name);
      await onSend({ attachment_path: path, attachment_kind: kind, attachment_name: name.slice(0, 200), body: labels[kind] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed"); }
    finally { setBusy(false); }
  };

  const toggleVoice = async () => {
    if (recording) { rec.current?.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const type = mr.mimeType || "audio/webm";
        const blob = new Blob(chunks, { type });
        if (blob.size > 0) void sendBlob(blob, `voice.${type.includes("mp4") ? "m4a" : "webm"}`, "voice");
      };
      rec.current = mr;
      mr.start();
      setRecording(true);
    } catch { toast.error("Microphone access was blocked"); }
  };

  return (
    <>
      <input ref={input} type="file" className="hidden" accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt" onChange={(e) => { const f = e.target.files?.[0]; if (f) void sendBlob(f, f.name, kindOf(f.type)); e.target.value = ""; }} />
      <Button type="button" size="icon" variant="ghost" aria-label="Attach photo, video or file" disabled={busy || recording} onClick={() => input.current?.click()}><Paperclip /></Button>
      <Button type="button" size="icon" variant={recording ? "destructive" : "ghost"} aria-label={recording ? "Stop and send voice message" : "Record voice message"} disabled={busy} onClick={toggleVoice}>{recording ? <Square /> : <Mic />}</Button>
    </>
  );
}

/** Renders a chat attachment using a short-lived private link. */
export function ChatAttachment({ path, kind, name }: { path: string; kind: string; name: string | null }) {
  const { data: url } = useQuery({ queryKey: ["chat-media", path], staleTime: 50 * 60 * 1000, queryFn: async () => (await supabase.storage.from("chat-media").createSignedUrl(path, 3600)).data?.signedUrl ?? null });
  if (!url) return <span className="text-xs opacity-70">Loading…</span>;
  if (kind === "image") return <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={name ?? "Photo"} className="max-h-64 max-w-full rounded-lg" /></a>;
  if (kind === "video") return <video src={url} controls playsInline className="max-h-72 w-64 max-w-full rounded-lg" />;
  if (kind === "audio" || kind === "voice") return <audio src={url} controls className="w-60 max-w-full" />;
  return <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-2 underline"><FileText className="size-4" />{name ?? "File"}</a>;
}
