import { useEffect, useRef } from "react";
import { Cat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { scheduleMeow } from "@/lib/meow";

export function MeowButton() {
  const audio = useRef<AudioContext | null>(null);
  const playing = useRef<OscillatorNode | null>(null);

  useEffect(
    () => () => {
      void audio.current?.close();
      audio.current = null;
    },
    [],
  );

  const meow = async () => {
    // Browsers only allow sound after a click, so the context is created here.
    const ctx = (audio.current ??= new AudioContext());
    if (ctx.state !== "running") await ctx.resume();
    if (audio.current !== ctx) return;
    playing.current?.stop();
    playing.current = scheduleMeow(ctx);
  };

  return (
    <Button type="button" variant="outline" onClick={meow}>
      <Cat /> Meow
    </Button>
  );
}
