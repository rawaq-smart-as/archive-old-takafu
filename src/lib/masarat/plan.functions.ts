import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { buildInterventionPlan } from "./plan.server";
import { extractIepFromText } from "./iep.server";
import { answerTeacher } from "./assistant.server";
import { GRADES } from "./types";

const score = z.object({
  oral: z.number().min(0).max(100).nullable(),
  written: z.number().min(0).max(100).nullable(),
});

const planInput = z.object({
  grade: z.enum(GRADES),
  subject: z.enum(["arabic", "math"]),
  skill: z.string().trim().min(1).max(200),
  pre: score,
  post: score,
  difficulties: z.string().trim().min(10).max(2000),
});

/** يُعدّ خطة تدخل لطالبة واحدة؛ لا يستقبل اسمها ولا يحفظ شيئاً على الخادم. */
export const generateInterventionPlan = createServerFn({ method: "POST" })
  .inputValidator((data) => planInput.parse(data))
  .handler(async ({ data }) => buildInterventionPlan(data));

/** يرتّب نص خطة PDF بعد أن حجب المتصفح اسم الطالبة وهويتها؛ لا يستقبل ملف PDF نفسه. */
export const extractIndividualPlan = createServerFn({ method: "POST" })
  .inputValidator((data) => z.string().trim().min(100).max(60_000).parse(data))
  .handler(async ({ data }) => extractIepFromText(data));

const chatInput = z.object({
  brief: z.string().max(14_000),
  turns: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(12_000),
      }),
    )
    .min(1)
    .max(24),
});

/** محادثة المساعدة الذكية لتحضير الدروس؛ لا تستقبل اسم طالبة ولا تحفظ شيئاً على الخادم. */
export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((data) => chatInput.parse(data))
  .handler(async ({ data }) => answerTeacher(data));
