<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep the initial campus photo experience in the index route and use asset pointer imports for uploaded media to preserve originals and keep binaries out of source.
- Data lives in Lovable Cloud; booking money fields are computed by a database trigger from platform_settings so clients can never set prices or payout splits.
- New booking quotes and the database pricing trigger charge rental only; retain historical fee fields for existing bookings so booked totals are never rewritten.
- Booking checks renter-term acceptance before insertion and reopens the terms on a database rejection; successful acceptance updates the shared query cache immediately.
- Only users with the admin role (user_roles table, first claimed via claim_owner_admin) may edit platform_settings; enforced by RLS, not UI.
- Live updates use realtime subscriptions inside useEffect with channel cleanup; shared site chrome lives in __root.tsx.
- Host evidence uses immutable private Storage paths, signed photo URLs, and database-enforced listing approval; identity documents never become public.
- Listing approval is an atomic admin-only database RPC with all verification flags required; public browsing filters approved rows and host management reads owner rows.
- Outgoing email copy lives in one browser-safe template module shared by the in-app preview and the server send path, so what the owner reviews is byte-identical to what is sent; delivery uses the existing connector mail seam and is skipped when no mail transport is configured.
- Record the actual ride start and deadline in a database handover trigger; preserve the scheduled pickup time so late handovers do not consume rental time.
- Inspection submission and review use explicit authenticated grants and latest-record checks; expose reviews in Trips as well as chat so missing chat messages cannot strand rides.

- Private renter identity data lives in a dedicated RLS-protected table and bucket; review RPCs authorize the admin in the database so client controls cannot grant privileges.
- Cancellation requests use an admin-only atomic review RPC; preserve the booked deadline and record cancellation approval separately so pending requests never stop the clock.
- Shared phone onboarding gates app use after authentication, not account discovery before login, to protect existing accounts and cover social sign-in.

- Revenue reports use an admin-authorized database RPC grouped by Pakistan completion date; preserve historical fee amounts and distinguish earned commission from rental collections and payout transfers.
