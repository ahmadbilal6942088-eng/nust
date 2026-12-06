import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const MAX_BYTES = 100 * 1024 * 1024;
export type InspectionKind = "pickup" | "return";
export const kindLabel: Record<InspectionKind, string> = { pickup: "pickup (before ride)", return: "return (before giving back)" };

type Booking = { id: string; renter_id: string; owner_id: string; bike_id: string };

/** Renter records/uploads a 360° walk-around video; it is posted into the chat with the owner. */
export function UploadInspection({ booking, kind, label }: { booking: Booking; kind: InspectionKind; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const qc = useQueryClient();

  const onFile = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("video/")) { toast.error("Please choose a video"); return; }
    if (file.size > MAX_BYTES) { toast.error("Video must be under 100 MB — record a shorter clip"); return; }
    setBusy(true);
    setUploadError("");
    try {
      const ext = (file.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${booking.renter_id}/${booking.id}/${kind}-${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage.from("inspection-videos").upload(path, file, { contentType: file.type });
      if (up.error) throw up.error;
      const { data: ins, error } = await supabase.from("booking_inspections")
        .insert({ booking_id: booking.id, kind, video_path: path, renter_id: booking.renter_id, owner_id: booking.owner_id })
        .select("id").single();
      if (error || !ins) throw new Error(error?.message ?? "Could not save video");
      const message = await supabase.from("messages").insert({ sender_id: booking.renter_id, recipient_id: booking.owner_id, bike_id: booking.bike_id, inspection_id: ins.id, body: `360° ${kind} inspection video` });
      toast.success(message.error ? "Video saved in Trips — the owner can review it there" : "Video shared — waiting for the owner to approve");
      await Promise.all([qc.invalidateQueries({ queryKey: ["inspections"] }), qc.invalidateQueries({ queryKey: ["messages"] })]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Video could not be submitted. Please try again.";
      setUploadError(message);
      toast.error(message);
    } finally { setBusy(false); if (input.current) input.current.value = ""; }
  };

  return (
    <>
      <input ref={input} aria-label={`Choose ${kind} inspection video`} type="file" accept="video/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <Button size="sm" variant="outline" disabled={busy} onClick={() => input.current?.click()}>
        <Video className="size-4" />{busy ? "Uploading…" : label ?? `Share 360° ${kind} video`}
      </Button>
      {uploadError && <p role="alert" className="w-full text-sm text-destructive">{uploadError}</p>}
    </>
  );
}

/** Shows an inspection video (signed URL) with owner approve / re-record actions. */
export function InspectionCard({ inspectionId, viewerId }: { inspectionId: string; viewerId: string }) {
  const qc = useQueryClient();
  const { data: ins, error: inspectionError } = useQuery({ queryKey: ["inspections", inspectionId], queryFn: async () => {
    const result = await supabase.from("booking_inspections").select("*").eq("id", inspectionId).maybeSingle();
    if (result.error) throw result.error;
    return result.data;
  } });
  const { data: url, error: videoError } = useQuery({ enabled: !!ins, queryKey: ["inspection-url", ins?.video_path], staleTime: 50 * 60 * 1000, queryFn: async () => {
    if (!ins) return null;
    const result = await supabase.storage.from("inspection-videos").createSignedUrl(ins.video_path, 3600);
    if (result.error) throw result.error;
    return result.data?.signedUrl ?? null;
  } });
  if (inspectionError) return <p role="alert" className="text-sm text-destructive">Could not load inspection. Please refresh and try again.</p>;
  if (!ins) return <p className="text-xs opacity-70">Inspection video</p>;

  const review = async (status: "approved" | "rejected") => {
    let owner_note = "";
    if (status === "rejected") {
      owner_note = window.prompt("What should the renter re-record? (e.g. scratch on tank not shown)")?.trim() ?? "";
      if (!owner_note) { toast.error("Please add a note"); return; }
    }
    const { error } = await supabase.from("booking_inspections").update({ status, owner_note: owner_note.slice(0, 500) }).eq("id", ins.id);
    if (error) { toast.error(error.message); return; }
    toast.success(status === "approved" ? "Inspection approved" : "Renter asked to re-record");
    qc.invalidateQueries({ queryKey: ["inspections"] });
  };

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold">360° {kindLabel[ins.kind as InspectionKind]} video</p>
      {url ? <video src={url} controls playsInline className="max-h-72 w-64 max-w-full rounded-lg bg-background" /> : <p className="text-xs opacity-70">Loading video…</p>}
      {videoError && <p role="alert" className="text-sm text-destructive">Could not open this video. Please refresh and try again.</p>}
      <p className="text-xs">{ins.status === "approved" ? "Approved by owner ✓" : ins.status === "rejected" ? `Re-record requested: ${ins.owner_note}` : "Waiting for owner approval"}</p>
      {ins.owner_id === viewerId && ins.status === "pending" && (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => review("approved")}>Approve</Button>
          <Button size="sm" variant="ghost" onClick={() => review("rejected")}>Ask to re-record</Button>
        </div>
      )}
    </div>
  );
}
