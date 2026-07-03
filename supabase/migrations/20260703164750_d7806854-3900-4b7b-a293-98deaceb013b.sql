
CREATE POLICY "job_docs_read_storage" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'job-documents' AND public.can_view_job(((storage.foldername(name))[1])::uuid, auth.uid()));

CREATE POLICY "job_docs_insert_storage" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'job-documents' AND public.can_view_job(((storage.foldername(name))[1])::uuid, auth.uid()));

CREATE POLICY "job_docs_delete_storage" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'job-documents' AND public.can_view_job(((storage.foldername(name))[1])::uuid, auth.uid()));
