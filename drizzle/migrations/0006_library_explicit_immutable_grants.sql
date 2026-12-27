REVOKE ALL ON public.curriculum_distributions,public.plan_templates,public.student_plans FROM anon;
REVOKE DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.curriculum_distributions,public.plan_templates FROM authenticated;
REVOKE UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.student_plans FROM authenticated;
GRANT SELECT,INSERT,UPDATE ON public.curriculum_distributions,public.plan_templates TO authenticated;
GRANT SELECT,INSERT ON public.student_plans TO authenticated;