import { issueSignedToken, list, presignUrl, put } from "@vercel/blob";

/** أقصى حجم لملف PDF واحد (5 ميغابايت). */
export const MAX_PDF_BYTES = 5 * 1024 * 1024;

/** مدة صلاحية رابط التنزيل الموقّع. */
const DOWNLOAD_LINK_MS = 5 * 60 * 1000;
/** مدة صلاحية رمز التوقيع الذي يصدر الرابط؛ أقل من سبعة أيام كحد أقصى. */
const SIGNED_TOKEN_MS = 60 * 60 * 1000;

export class PdfError extends Error {}

/** يتحقق من أن البايتات تبدأ بتوقيع PDF، لا بامتداد الملف وحده. */
export function isPdfBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

/** اسم مقروء وآمن للمسار: حروف عربية وإنجليزية وأرقام ونقاط وشرطات فقط. */
export function safeFileStem(name: string): string {
  const stem = name
    .replace(/\.pdf$/i, "")
    .replace(/[^\p{L}\p{N}_-]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return stem.slice(0, 80) || "file";
}

/** مسار الملف يبدأ دائماً بمعرّف المستخدمة من الجلسة، فلا يقدر أحد على الكتابة في مجلد غيره. */
function ownedPrefix(userId: string): string {
  if (!/^[A-Za-z0-9-]{8,64}$/.test(userId)) throw new PdfError("معرّف الحساب غير صالح.");
  return `${userId}/`;
}

/** يحفظ ملف PDF في الحاوية الخاصة ضمن مجلد المستخدمة. */
export async function storeOwnPdf(userId: string, name: string, bytes: Uint8Array) {
  if (bytes.byteLength === 0) throw new PdfError("الملف فارغ.");
  if (bytes.byteLength > MAX_PDF_BYTES) throw new PdfError("حجم الملف أكبر من 5 ميغابايت.");
  if (!isPdfBytes(bytes)) throw new PdfError("الملف ليس بصيغة PDF.");
  const pathname = `${ownedPrefix(userId)}${crypto.randomUUID()}-${safeFileStem(name)}.pdf`;
  const blob = await put(pathname, Buffer.from(bytes), {
    access: "private",
    contentType: "application/pdf",
    addRandomSuffix: false,
  });
  return { pathname: blob.pathname, name: safeFileStem(name) };
}

/** يعيد ملفات المستخدمة فقط، مع الصفحات حتى يكتمل السرد. */
export async function listOwnPdfs(userId: string) {
  const prefix = ownedPrefix(userId);
  const files: { pathname: string; size: number; uploadedAt: string }[] = [];
  let cursor: string | undefined;
  do {
    const page = await list(cursor ? { prefix, limit: 1000, cursor } : { prefix, limit: 1000 });
    for (const item of page.blobs) {
      files.push({
        pathname: item.pathname,
        size: item.size,
        uploadedAt: item.uploadedAt.toISOString(),
      });
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return files;
}

/** يصدر رابط تنزيل موقّعاً لملف يملكه المستخدم فقط؛ الرابط ينتهي خلال دقائق. */
export async function downloadLinkForOwnPdf(userId: string, pathname: string): Promise<string> {
  const prefix = ownedPrefix(userId);
  if (!pathname.startsWith(prefix) || pathname.includes("..") || pathname.length > 300) {
    throw new PdfError("هذا الملف غير متاح لحسابكِ.");
  }
  const token = await issueSignedToken({
    pathname,
    operations: ["get"],
    validUntil: Date.now() + SIGNED_TOKEN_MS,
  });
  const { presignedUrl } = await presignUrl(token, {
    operation: "get",
    pathname,
    access: "private",
    validUntil: Date.now() + DOWNLOAD_LINK_MS,
  });
  return presignedUrl;
}
