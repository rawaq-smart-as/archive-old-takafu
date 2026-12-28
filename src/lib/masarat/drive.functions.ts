import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "../../integrations/supabase/auth-middleware";
import { SAFE_DRIVE_ID } from "./drive";
import type { DriveFolderInfo } from "./drive";
import { DriveError, driveBelongsTo, driveConfigured, folderLinks, studentFolder, uploadToFolder } from "./drive.server";

const BUCKET = "teacher-files";
const id = z.string().regex(SAFE_DRIVE_ID);

function emailOf(claims: Record<string, unknown>): string | null {
  const email = claims["email"];
  return typeof email === "string" && email.includes("@") ? email : null;
}

/** مجلد الطالبة وروابط تقاريرها؛ يعيد null لأي حساب غير صاحبة Drive المتصل. */
export const studentDriveFolder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ studentId: id }).parse(data))
  .handler(async ({ data, context }): Promise<DriveFolderInfo | null> => {
    try {
      const email = emailOf(context.claims);
      if (!driveConfigured() || !email || !(await driveBelongsTo(email))) return null;
      const folder = await studentFolder(data.studentId);
      if (!folder) return null;
      return { url: folder.url, restricted: folder.restricted, links: await folderLinks(folder.id) };
    } catch (error) {
      if (!(error instanceof DriveError)) console.error("drive folder lookup failed", error);
      return null;
    }
  });

/** يحفظ نسخة من مرفق واحد تملكه صاحبة الحساب في مجلد الطالبة المقيّد، مرة واحدة فقط. */
export const syncReportToDrive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ studentId: id, fileId: id, name: z.string().trim().min(1).max(200) }).parse(data))
  .handler(async ({ data, context }): Promise<{ url: string }> => {
    try {
      const email = emailOf(context.claims);
      if (!driveConfigured() || !email || !(await driveBelongsTo(email))) {
        throw new DriveError("حفظ Drive متاح لصاحبة حساب Drive المتصل فقط.");
      }
      const folder = await studentFolder(data.studentId);
      if (!folder) throw new DriveError("لا يوجد مجلد Drive لهذه الطالبة.");
      if (!folder.restricted) {
        throw new DriveError("مجلد Drive مشارك مع آخرين، فلم يُحفظ فيه شيء. اجعلي مشاركته «مقيّد» ثم أعيدي المحاولة.");
      }
      const existing = (await folderLinks(folder.id))[data.fileId];
      if (existing) return { url: existing };
      const { data: content, error } = await context.supabase.storage.from(BUCKET).download(`${context.userId}/${data.fileId}`);
      if (error || !content) throw new DriveError("الملف غير موجود في حسابكِ على المنصة.");
      return { url: await uploadToFolder({ folderId: folder.id, studentId: data.studentId, fileId: data.fileId, name: data.name, content }) };
    } catch (error) {
      if (error instanceof DriveError) throw new Error(error.message);
      console.error("drive sync failed", error);
      throw new Error("تعذّر حفظ الملف في Drive الآن. أعيدي المحاولة بعد قليل.");
    }
  });
