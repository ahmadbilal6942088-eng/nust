import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, MapPin, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { MeowButton } from "@/components/MeowButton";
import { supabase } from "@/integrations/supabase/client";
import { pkr } from "@/lib/format";
import { useEvidenceUrls } from "@/lib/host-media";
import hostelPhoto from "@/assets/hostel-bike-stand.jpg";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "CampusRide | Rent bikes from fellow students" },
    { name: "description", content: "Find student-owned motorcycles near your hostel with CampusRide. Hourly, daily and holiday rentals." },
    { property: "og:title", content: "CampusRide | Rent bikes from fellow students" },
    { property: "og:description", content: "Verified student hosts, helmets included, live availability." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Index,
});

export const bikesQuery = { queryKey: ["bikes"], queryFn: async () => {
  const { data, error } = await supabase.from("bikes").select("*").eq("approval_status", "approved").eq("available", true).order("created_at", { ascending: false });
  if (error) throw error;
  return data;
} };

function Index() {
  const qc = useQueryClient();
  const { data: bikes = [], isLoading } = useQuery(bikesQuery);
  const { data: photoUrls = {} } = useEvidenceUrls(bikes.flatMap(b => b.bike_photo_paths.slice(0, 1)));
  const [q, setQ] = useState("");

  useEffect(() => {
    const ch = supabase.channel("bikes-live").on("postgres_changes", { event: "*", schema: "public", table: "bikes" }, () => qc.invalidateQueries({ queryKey: ["bikes"] })).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [qc]);

  const shown = useMemo(() => bikes.filter((b) => `${b.title} ${b.model} ${b.location}`.toLowerCase().includes(q.toLowerCase())), [bikes, q]);

  return (
    <div className="page-width pb-10 pt-10 sm:pt-14">
      <section className="max-w-2xl border-b border-border pb-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Student-to-student rentals</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">A bike when you need one.</h1>
        <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">Rent a motorcycle from a fellow student near your hostel. Choose a bike, agree a time and ride.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => document.getElementById("hostel-bikes")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })}>Browse bikes <ArrowRight /></Button>
          <Button variant="outline" asChild><Link to="/host">List your bike</Link></Button>
          <MeowButton />
        </div>
        <p className="mt-5 text-xs text-muted-foreground">Verified hosts · Helmet included · Clear rental prices</p>
      </section>

      <section id="hostel-bikes" className="mt-10 scroll-mt-24" aria-labelledby="available-bikes">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h2 id="available-bikes" className="text-2xl font-semibold">Available bikes</h2>
            <p className="mt-1 text-sm text-muted-foreground">Student-owned motorcycles near your hostel.</p>
          </div>
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search bikes or pickup spots" className="pl-9" aria-label="Search bikes" />
          </div>
        </div>

        {isLoading ? <p className="mt-8 text-muted-foreground">Loading bikes…</p> : shown.length === 0 ? (
          <div className="mt-6 border border-dashed border-border p-10 text-center">
            <p className="font-medium">{bikes.length ? "No bikes match your search." : "No bikes listed yet."}</p>
            {!bikes.length && <p className="mt-1 text-sm text-muted-foreground">Be the first host — your bike appears here after approval.</p>}
          </div>
        ) : (
          <div className="mt-6 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {shown.map((b) => (
              <Link key={b.id} to="/bikes/$id" params={{ id: b.id }} className="group">
                <div className="relative aspect-square overflow-hidden rounded-md border border-border bg-muted">
                  <img src={(b.bike_photo_paths[0] ? photoUrls[b.bike_photo_paths[0]] : undefined) || b.image_url || hostelPhoto} alt={b.title} className="h-full w-full object-cover" loading="lazy" />
                </div>
                <div className="mt-3">
                  <p className="font-semibold group-hover:underline">{b.title}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="size-3.5" />{b.location}</p>
                  <p className="mt-2 text-sm"><span className="font-semibold">{pkr(b.daily_rate)}</span> / day <span className="text-muted-foreground">· {pkr(b.hourly_rate)} / hour</span></p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
