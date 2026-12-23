
CREATE POLICY "Item photos: read own" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'item-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Item photos: upload own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'item-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Item photos: update own" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'item-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text)
  WITH CHECK (bucket_id = 'item-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Item photos: delete own" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'item-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
