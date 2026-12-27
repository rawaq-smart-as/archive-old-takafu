CREATE TABLE public.review_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  token text NOT NULL UNIQUE CHECK (token ~ '^[0-9a-f]{64}$'),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 200),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX review_links_owner_idx ON public.review_links (owner_id, created_at DESC);
GRANT SELECT ON public.review_links TO authenticated;
GRANT ALL ON public.review_links TO service_role;
ALTER TABLE public.review_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads her review links" ON public.review_links
  FOR SELECT TO authenticated USING (owner_id = auth.uid());

CREATE TABLE public.review_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id uuid NOT NULL REFERENCES public.review_links(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  reviewer text NOT NULL CHECK (char_length(reviewer) BETWEEN 1 AND 80),
  section text NOT NULL DEFAULT '' CHECK (char_length(section) <= 80),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX review_comments_owner_idx ON public.review_comments (owner_id, created_at DESC);
CREATE INDEX review_comments_link_idx ON public.review_comments (link_id);
GRANT SELECT ON public.review_comments TO authenticated;
GRANT ALL ON public.review_comments TO service_role;
ALTER TABLE public.review_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads comments on her links" ON public.review_comments
  FOR SELECT TO authenticated USING (owner_id = auth.uid());

CREATE FUNCTION public.create_review_link(_days integer, _note text)
RETURNS public.review_links
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
declare
  _uid uuid := auth.uid();
  _row public.review_links;
begin
  if _uid is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from public.tenant_members where user_id = _uid and role in ('supervisor', 'student')) then
    raise exception 'forbidden';
  end if;
  if _days is null or _days < 1 or _days > 30 then raise exception 'bad_days'; end if;
  insert into public.review_links (owner_id, token, note, expires_at)
  values (_uid,
          replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
          left(coalesce(_note, ''), 200),
          now() + make_interval(days => _days))
  returning * into _row;
  return _row;
end $$;

CREATE FUNCTION public.revoke_review_link(_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  update public.review_links set status = 'revoked'
   where id = _id and owner_id = auth.uid() and status = 'active';
  if not found then raise exception 'forbidden'; end if;
end $$;

CREATE FUNCTION public.review_state(_token text)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
declare
  _owner uuid;
  _state jsonb;
begin
  if _token is null or char_length(_token) <> 64 then return null; end if;
  select owner_id into _owner from public.review_links
   where token = _token and status = 'active' and expires_at > now();
  if not found then return null; end if;
  select tb.state into _state from public.teacher_backups tb
   where tb.user_id = _owner order by tb.saved_at desc limit 1;
  return coalesce(_state, '{"students": []}'::jsonb);
end $$;

CREATE FUNCTION public.add_review_comment(_token text, _reviewer text, _section text, _body text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
declare
  _link public.review_links;
  _name text := btrim(coalesce(_reviewer, ''));
  _text text := btrim(coalesce(_body, ''));
begin
  if _token is null or char_length(_token) <> 64 then raise exception 'review_closed'; end if;
  select * into _link from public.review_links
   where token = _token and status = 'active' and expires_at > now();
  if not found then raise exception 'review_closed'; end if;
  if char_length(_name) < 1 or char_length(_name) > 80 or char_length(_text) < 1 or char_length(_text) > 2000 then
    raise exception 'bad_comment';
  end if;
  if (select count(*) from public.review_comments where link_id = _link.id) >= 500 then
    raise exception 'review_full';
  end if;
  insert into public.review_comments (link_id, owner_id, reviewer, section, body)
  values (_link.id, _link.owner_id, _name, left(coalesce(_section, ''), 80), _text);
end $$;

REVOKE ALL ON FUNCTION public.create_review_link(integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.revoke_review_link(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_state(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.add_review_comment(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_review_link(integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_review_link(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_state(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_review_comment(text, text, text, text) TO anon, authenticated;