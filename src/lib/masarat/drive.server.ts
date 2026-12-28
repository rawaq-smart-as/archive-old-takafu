import { SAFE_DRIVE_ID, driveQueryValue, isRestricted } from "./drive";
import type { DriveAccess } from "./drive";

const GATEWAY = "https://connector-gateway.lovable.dev/google_drive";
const FOLDER_MIME = "application/vnd.google-apps.folder";
/** يطابق حد المرفقات في المنصة. */
export const MAX_DRIVE_BYTES = 20 * 1024 * 1024;

export class DriveError extends Error {}

function headers(): Record<string, string> | null {
  const lovable = process.env["LOVABLE_API_KEY"];
  const drive = process.env["GOOGLE_DRIVE_API_KEY"];
  if (!lovable || !drive) return null;
  return { Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": drive };
}

export function driveConfigured(): boolean {
  return headers() !== null;
}

async function call(path: string, init?: RequestInit & { headers?: Record<string, string> }): Promise<unknown> {
  const auth = headers();
  if (!auth) throw new DriveError("حفظ Drive غير مهيأ على هذا الموقع.");
  const response = await fetch(`${GATEWAY}${path}`, {
    ...init,
    headers: { ...auth, ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(50_000),
  });
  if (!response.ok) {
    const body = await response.text();
    console.error(`drive request failed [${response.status}]: ${body}`);
    throw new DriveError(`تعذّر الاتصال بـ Drive الآن (رمز ${response.status}). لم يتغير شيء في ملفاتكِ.`);
  }
  return response.json();
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** حساب Drive المتصل يُستخدم فقط إذا كان بريده هو بريد الحساب المسجَّل في المنصة. */
export async function driveBelongsTo(email: string): Promise<boolean> {
  const about = await call("/drive/v3/about?fields=user(emailAddress)");
  const user = isObject(about) ? about["user"] : null;
  const address = isObject(user) ? user["emailAddress"] : null;
  return typeof address === "string" && address.trim().toLowerCase() === email.trim().toLowerCase();
}

interface DriveFile extends DriveAccess {
  id: string;
  webViewLink: string;
  appProperties?: Record<string, string>;
}

function files(value: unknown): { list: DriveFile[]; next: string | null } {
  if (!isObject(value) || !Array.isArray(value["files"])) return { list: [], next: null };
  const list = value["files"].filter(
    (f): f is DriveFile => isObject(f) && typeof f["id"] === "string" && typeof f["webViewLink"] === "string",
  );
  const next = value["nextPageToken"];
  return { list, next: typeof next === "string" ? next : null };
}

/** مجلد الطالبة الذي أنشأته المنصة في Drive، يُعرف بعلامة داخلية لا باسمه. */
export async function studentFolder(studentId: string): Promise<{ id: string; url: string; restricted: boolean } | null> {
  if (!SAFE_DRIVE_ID.test(studentId)) throw new DriveError("معرّف الطالبة غير صالح.");
  const q = `mimeType='${FOLDER_MIME}' and trashed=false and appProperties has { key='masaratStudent' and value='${driveQueryValue(studentId)}' }`;
  const found = files(
    await call(`/drive/v3/files?pageSize=5&fields=${encodeURIComponent("files(id,webViewLink,shared,permissions(type,role))")}&q=${encodeURIComponent(q)}`),
  ).list[0];
  return found ? { id: found.id, url: found.webViewLink, restricted: isRestricted(found) } : null;
}

/** معرّف المرفق في المنصة ← رابط نسخته داخل المجلد. */
export async function folderLinks(folderId: string): Promise<Record<string, string>> {
  const links: Record<string, string> = {};
  const q = `'${driveQueryValue(folderId)}' in parents and trashed=false`;
  let token: string | null = null;
  for (let page = 0; page < 10; page += 1) {
    const result = files(
      await call(
        `/drive/v3/files?pageSize=200&fields=${encodeURIComponent("nextPageToken,files(id,webViewLink,appProperties)")}&q=${encodeURIComponent(q)}${token ? `&pageToken=${encodeURIComponent(token)}` : ""}`,
      ),
    );
    for (const file of result.list) {
      const key = file.appProperties?.["masaratFile"];
      if (key && !links[key]) links[key] = file.webViewLink;
    }
    token = result.next;
    if (!token) break;
  }
  return links;
}

/** يرفع نسخة واحدة إلى المجلد؛ لا يغيّر صلاحيات ولا ينقل أو يحذف الأصل. */
export async function uploadToFolder(input: {
  folderId: string;
  studentId: string;
  fileId: string;
  name: string;
  content: Blob;
}): Promise<string> {
  if (input.content.size === 0) throw new DriveError("الملف فارغ.");
  if (input.content.size > MAX_DRIVE_BYTES) throw new DriveError("حجم الملف أكبر من 20 ميغابايت.");
  const boundary = `masarat-${crypto.randomUUID()}`;
  const meta = JSON.stringify({
    name: input.name,
    parents: [input.folderId],
    appProperties: { masaratFile: input.fileId, masaratStudent: input.studentId },
  });
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${input.content.type || "application/octet-stream"}\r\n\r\n`,
    input.content,
    `\r\n--${boundary}--`,
  ]);
  const created = await call("/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink", {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body,
  });
  const link = isObject(created) ? created["webViewLink"] : null;
  if (typeof link !== "string") throw new DriveError("لم يُعد Drive رابط الملف.");
  return link;
}
