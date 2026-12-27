DROP POLICY "Owner reads her review links" ON public.review_links;
CREATE POLICY "Owner reads her review links" ON public.review_links
  FOR SELECT TO authenticated USING (owner_id = (select auth.uid()));
DROP POLICY "Owner reads comments on her links" ON public.review_comments;
CREATE POLICY "Owner reads comments on her links" ON public.review_comments
  FOR SELECT TO authenticated USING (owner_id = (select auth.uid()));