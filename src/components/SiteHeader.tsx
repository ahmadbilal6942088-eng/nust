import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bike, Menu, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { NotificationsBell } from "@/components/NotificationsBell";
import { useTheme } from "@/lib/theme";
import { getAvatarUrl } from "@/lib/host-media";

export function useAvatarUrl(path: string | null | undefined) {
  return useQuery({
    enabled: !!path,
    queryKey: ["avatar", path],
    staleTime: 30 * 60 * 1000,
    queryFn: () => getAvatarUrl(path!),
  });
}

export function SiteHeader() {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();
  const { data: profile } = useQuery({
    enabled: !!user,
    queryKey: ["header-profile", user?.id],
    queryFn: async () => (await supabase.from("profiles").select("avatar_url").eq("id", user!.id).maybeSingle()).data,
  });
  const { data: avatarUrl } = useAvatarUrl(profile?.avatar_url);
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="page-width flex h-16 items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 text-xl font-semibold tracking-tight"><Bike className="size-6 text-primary" strokeWidth={1.8} />CampusRide</Link>
        <nav className="hidden items-center gap-5 text-sm md:flex" aria-label="Main navigation">
          <Link to="/" activeOptions={{ exact: true }} activeProps={{ className: "text-foreground" }} className="text-muted-foreground hover:text-foreground">Bikes</Link>
          <Link to="/how-it-works" activeProps={{ className: "text-foreground" }} className="text-muted-foreground hover:text-foreground">How it works</Link>
          {user && <Link to="/trips" activeProps={{ className: "text-foreground" }} className="text-muted-foreground hover:text-foreground">Trips</Link>}
          {user && <Link to="/messages" activeProps={{ className: "text-foreground" }} className="text-muted-foreground hover:text-foreground">Messages</Link>}
        </nav>
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="sm" className="hidden sm:inline-flex" asChild><Link to="/host">List a bike</Link></Button>
          <Button variant="ghost" size="icon" onClick={toggle} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
            {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>
          {user && <NotificationsBell />}
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2 px-2.5" aria-label="Account menu">
                  <Menu className="size-4" />
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="" className="size-6 rounded-full object-cover" />
                  ) : (
                    <span className="flex size-6 items-center justify-center rounded-full bg-muted text-xs font-semibold">{user.email?.[0]?.toUpperCase() ?? "?"}</span>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem asChild><Link to="/trips">Trips &amp; bookings</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link to="/messages">Messages</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link to="/host">My bikes</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link to="/settings">{isAdmin ? "Owner settings" : "Settings"}</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link to="/how-it-works">How it works</Link></DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={async () => { await supabase.auth.signOut(); navigate({ to: "/" }); }}>Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : <Button size="sm" asChild><Link to="/auth">Sign in</Link></Button>}
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-8 border-t border-border py-6">
      <div className="page-width flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
        <span>CampusRide · Student-to-student motorcycle rentals</span>
        <span>Independent student project · Not affiliated with NUST</span>
      </div>
    </footer>
  );
}

export function RequireSignIn({ what }: { what: string }) {
  return (
    <div className="page-width py-20 text-center">
      <h1 className="text-2xl font-semibold">Sign in to {what}</h1>
      <p className="mt-2 text-muted-foreground">You need a CampusRide account for this.</p>
      <Button className="mt-6" asChild><Link to="/auth">Sign in</Link></Button>
    </div>
  );
}
