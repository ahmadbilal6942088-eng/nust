ALTER TABLE public.messages ADD COLUMN attachment_path text;
ALTER TABLE public.messages ADD COLUMN attachment_kind text CHECK (attachment_kind IN ('image','video','audio','voice','file'));
ALTER TABLE public.messages ADD COLUMN attachment_name text;
ALTER TABLE public.messages ADD CONSTRAINT messages_attachment_owner CHECK (attachment_path IS NULL OR attachment_path LIKE sender_id::text || '/%');

CREATE POLICY "Sender uploads chat media" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'chat-media' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Chat parties view media" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'chat-media' AND ((storage.foldername(name))[1] = auth.uid()::text
    OR EXISTS (SELECT 1 FROM public.messages m WHERE m.attachment_path = storage.objects.name AND m.recipient_id = auth.uid())));