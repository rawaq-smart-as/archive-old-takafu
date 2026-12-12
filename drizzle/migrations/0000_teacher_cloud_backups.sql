CREATE TABLE public.teacher_backups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  state jsonb NOT NULL,
  students integer NOT NULL DEFAULT 0,
  files integer NOT NULL DEFAULT 0,
  saved_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX teacher_backups_user_saved_idx ON public.teacher_backups (user_id, saved_at DESC);
GRANT SELECT, INSERT ON public.teacher_backups TO authenticated;
GRANT ALL ON public.teacher_backups TO service_role;
ALTER TABLE public.teacher_backups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Teacher reads own backups" ON public.teacher_backups FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Teacher adds own backups" ON public.teacher_backups FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Teacher reads own files" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'teacher-files' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Teacher uploads own files" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'teacher-files' AND (storage.foldername(name))[1] = (select auth.uid())::text);