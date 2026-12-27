CREATE TABLE public.curriculum_distributions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid DEFAULT public.my_tenant_id() REFERENCES public.tenants(id), teacher_id uuid NOT NULL DEFAULT auth.uid(), local_id text NOT NULL, student_ref text, title text NOT NULL DEFAULT '', data jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(teacher_id,local_id)
);
CREATE TABLE public.plan_templates (LIKE public.curriculum_distributions INCLUDING ALL);
ALTER TABLE public.plan_templates ADD CONSTRAINT plan_templates_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id);
CREATE TABLE public.student_plans (LIKE public.curriculum_distributions INCLUDING ALL);
ALTER TABLE public.student_plans ADD CONSTRAINT student_plans_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id);
CREATE INDEX curriculum_distributions_tenant_idx ON public.curriculum_distributions(tenant_id);
CREATE INDEX plan_templates_tenant_idx ON public.plan_templates(tenant_id);
CREATE INDEX student_plans_tenant_idx ON public.student_plans(tenant_id);
CREATE INDEX student_plans_student_idx ON public.student_plans(teacher_id,student_ref,created_at);
GRANT SELECT,INSERT,UPDATE ON public.curriculum_distributions, public.plan_templates TO authenticated;
GRANT SELECT,INSERT ON public.student_plans TO authenticated;
GRANT ALL ON public.curriculum_distributions,public.plan_templates,public.student_plans TO service_role;
ALTER TABLE public.curriculum_distributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY library_read ON public.curriculum_distributions FOR SELECT TO authenticated USING (teacher_id=(SELECT auth.uid()) OR (tenant_id IS NOT NULL AND tenant_id=(SELECT public.my_tenant_id()) AND (SELECT public.my_role())='supervisor'));
CREATE POLICY library_insert ON public.curriculum_distributions FOR INSERT TO authenticated WITH CHECK (teacher_id=(SELECT auth.uid()) AND tenant_id IS NOT DISTINCT FROM (SELECT public.my_tenant_id()) AND COALESCE((SELECT public.my_role())::text,'teacher') IN ('admin','teacher'));
CREATE POLICY library_update ON public.curriculum_distributions FOR UPDATE TO authenticated USING (teacher_id=(SELECT auth.uid())) WITH CHECK (teacher_id=(SELECT auth.uid()) AND tenant_id IS NOT DISTINCT FROM (SELECT public.my_tenant_id()) AND COALESCE((SELECT public.my_role())::text,'teacher') IN ('admin','teacher'));
CREATE POLICY library_read ON public.plan_templates FOR SELECT TO authenticated USING (teacher_id=(SELECT auth.uid()) OR (tenant_id IS NOT NULL AND tenant_id=(SELECT public.my_tenant_id()) AND (SELECT public.my_role())='supervisor'));
CREATE POLICY library_insert ON public.plan_templates FOR INSERT TO authenticated WITH CHECK (teacher_id=(SELECT auth.uid()) AND tenant_id IS NOT DISTINCT FROM (SELECT public.my_tenant_id()) AND COALESCE((SELECT public.my_role())::text,'teacher') IN ('admin','teacher'));
CREATE POLICY library_update ON public.plan_templates FOR UPDATE TO authenticated USING (teacher_id=(SELECT auth.uid())) WITH CHECK (teacher_id=(SELECT auth.uid()) AND tenant_id IS NOT DISTINCT FROM (SELECT public.my_tenant_id()) AND COALESCE((SELECT public.my_role())::text,'teacher') IN ('admin','teacher'));
CREATE POLICY versions_read ON public.student_plans FOR SELECT TO authenticated USING (teacher_id=(SELECT auth.uid()) OR (tenant_id IS NOT NULL AND tenant_id=(SELECT public.my_tenant_id()) AND (SELECT public.my_role())='supervisor'));
CREATE POLICY versions_insert ON public.student_plans FOR INSERT TO authenticated WITH CHECK (teacher_id=(SELECT auth.uid()) AND tenant_id IS NOT DISTINCT FROM (SELECT public.my_tenant_id()) AND COALESCE((SELECT public.my_role())::text,'teacher') IN ('admin','teacher'));
CREATE TRIGGER library_updated BEFORE UPDATE ON public.curriculum_distributions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER template_updated BEFORE UPDATE ON public.plan_templates FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();