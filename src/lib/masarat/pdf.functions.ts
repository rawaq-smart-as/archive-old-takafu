import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "../../integrations/supabase/auth-middleware";
import {
  MAX_PDF_BYTES,
  PdfError,
  downloadLinkForOwnPdf,
  listOwnPdfs,
  storeOwnPdf,
} from "./pdf.server";

/** ترميز Base64 يزيد الحجم نحو الثلث، والحد هنا يطابق MAX_PDF_BYTES. */
const MAX_BASE64_CHARS = Math.ceil(MAX_PDF_BYTES / 3) * 4;

const uploadInput = z.object({
  name: z.string().trim().min(1).max(160),
  contentBase64: z
    .string()
    .min(8)
    .max(MAX_BASE64_CHARS)
    .regex(/^[A-Za-z0-9+/=\s]+$/),
});

/** يرفع ملف PDF إلى الحاوية الخاصة باسم الحساب المسجَّل فقط. */
export const uploadOwnPdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => uploadInput.parse(data))
  .handler(async ({ data, context }) => {
    try {
      const bytes = new Uint8Array(Buffer.from(data.contentBase64, "base64"));
      return await storeOwnPdf(context.userId, data.name, bytes);
    } catch (error) {
      if (error instanceof PdfError) throw new Error(error.message);
      console.error("pdf upload failed", error);
      throw new Error("تعذّر رفع الملف الآن. أعيدي المحاولة بعد قليل.");
    }
  });

/** يعرض ملفات الحساب الحالي فقط. */
export const listOwnPdfFiles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    try {
      return await listOwnPdfs(context.userId);
    } catch (error) {
      console.error("pdf list failed", error);
      throw new Error("تعذّر عرض الملفات الآن. أعيدي المحاولة بعد قليل.");
    }
  });

const downloadInput = z.object({ pathname: z.string().min(1).max(300) });

/** يعيد رابط تنزيل موقّعاً وقصير الصلاحية لملف يملكه الحساب. */
export const ownPdfDownloadLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => downloadInput.parse(data))
  .handler(async ({ data, context }) => {
    try {
      return { url: await downloadLinkForOwnPdf(context.userId, data.pathname) };
    } catch (error) {
      if (error instanceof PdfError) throw new Error(error.message);
      console.error("pdf download link failed", error);
      throw new Error("تعذّر تجهيز رابط التنزيل. أعيدي المحاولة بعد قليل.");
    }
  });
