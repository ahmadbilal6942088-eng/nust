alter table public.profiles add column avatar_url text;

-- Avatars are not sensitive: anyone may view them, only the owner may change them.
create policy "Avatars readable" on storage.objects for select to anon, authenticated using (bucket_id = 'avatars');
create policy "Own avatar upload" on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Own avatar update" on storage.objects for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Own avatar delete" on storage.objects for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);