/**
 * رابط تقييم المنصة: الإدارة والإشراف يقرآن آخر نسخة محفوظة ويعلّقان دون حساب،
 * وكل ذلك عبر دوال قاعدة البيانات التي تتحقق من الرمز. يستورده المسار فقط، لا المكوّنات.
 */
import { supabase } from "@/integrations/supabase/client";

import { normalizeState } from "./store";
import { reviewCommentProblem, reviewError, validToken } from "./teamRules";
import type { ReviewApi, ReviewComment, ReviewLink, ReviewOwnerApi } from "./teamRules";

interface LinkRow {
  id: string;
  token: string;
  note: string;
  status: string;
  expires_at: string;
  created_at: string;
}

function toLink(row: LinkRow): ReviewLink {
  return {
    id: row.id,
    token: row.token,
    note: row.note,
    status: row.status === "revoked" ? "revoked" : "active",
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  };
}

export const reviewApi: ReviewApi = {
  load: async (token) => {
    if (!validToken(token)) return null;
    const { data, error } = await supabase.rpc("review_state", { _token: token });
    if (error) throw error;
    return data ? normalizeState(data) : null;
  },
  comment: async (token, reviewer, section, body) => {
    const problem = reviewCommentProblem(reviewer, body);
    if (problem) return problem;
    if (!validToken(token)) return reviewError("review_closed");
    const { error } = await supabase.rpc("add_review_comment", {
      _token: token,
      _reviewer: reviewer.trim(),
      _section: section,
      _body: body.trim(),
    });
    return error ? reviewError(error.message) : null;
  },
};

export const reviewOwnerApi: ReviewOwnerApi = {
  links: async () => {
    const { data, error } = await supabase
      .from("review_links")
      .select("id, token, note, status, expires_at, created_at")
      .order("created_at", { ascending: false })
      .order("id")
      .limit(100);
    if (error) throw error;
    return data.map(toLink);
  },
  create: async (days, note) => {
    const { data, error } = await supabase.rpc("create_review_link", { _days: days, _note: note });
    if (error) return { error: reviewError(error.message) };
    return toLink(data as LinkRow);
  },
  revoke: async (id) => {
    const { error } = await supabase.rpc("revoke_review_link", { _id: id });
    return error ? reviewError(error.message) : null;
  },
  comments: async () => {
    const { data, error } = await supabase
      .from("review_comments")
      .select("id, link_id, reviewer, section, body, created_at")
      .order("created_at", { ascending: false })
      .order("id")
      .limit(500);
    if (error) throw error;
    return data.map(
      (row): ReviewComment => ({
        id: row.id,
        linkId: row.link_id,
        reviewer: row.reviewer,
        section: row.section,
        body: row.body,
        createdAt: row.created_at,
      }),
    );
  },
};
