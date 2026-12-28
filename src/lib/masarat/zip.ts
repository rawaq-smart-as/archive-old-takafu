/**
 * قراءة ملف مضغوط (ZIP) على جهاز المعلمة: فتح محتواه واقتراح موضع كل ملف.
 * لا يرفع شيئاً ولا يغيّر البيانات؛ الحفظ يحدث فقط بعد مراجعة المعلمة لقائمة التوزيع.
 */
import { CASE_FORMS } from "./caseForms";
import type { AppState } from "./types";

/** حدّ الملف الواحد داخل الملف المضغوط، ميغابايت؛ مطابق لحد المرفقات. */
export const MAX_ZIP_FILE_MB = 20;

export interface ZipEntry {
  /** اسم الملف كما كُتب داخل المضغوط */
  name: string;
  directory: boolean;
  encrypted: boolean;
  /** 0 = مخزّن بلا ضغط، 8 = deflate */
  method: number;
  /** الحجم بعد فك الضغط */
  size: number;
  compressedSize: number;
  /** موضع رأس الملف المحلي داخل المضغوط */
  offset: number;
  /** الاسم كُتب بترميز غير UTF-8 فقد يظهر ناقصاً أو محرفاً */
  nameUncertain: boolean;
}

export type ZipProblem = "empty" | "not-zip" | "zip64" | "corrupt";

export interface ZipRead {
  entries: ZipEntry[];
  problem: ZipProblem | null;
}

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

function viewOf(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** يحوّل مصفوفة bytes إلى ArrayBuffer مستقل يصلح للرفع. */
export function toArrayBuffer(data: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(data.byteLength);
  new Uint8Array(copy).set(data);
  return copy;
}

/** يقرأ فهرس الملف المضغوط دون فكّ محتواه. */
export function parseZip(bytes: Uint8Array): ZipRead {
  if (bytes.length < 22) return { entries: [], problem: "empty" };
  const view = viewOf(bytes);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === EOCD) {
      end = i;
      break;
    }
  }
  if (end < 0) return { entries: [], problem: "not-zip" };

  const total = view.getUint16(end + 10, true);
  const centralOffset = view.getUint32(end + 16, true);
  if (total === 0xffff || centralOffset === 0xffffffff) return { entries: [], problem: "zip64" };

  const entries: ZipEntry[] = [];
  let p = centralOffset;
  for (let n = 0; n < total; n++) {
    if (p + 46 > bytes.length || view.getUint32(p, true) !== CENTRAL) return { entries: [], problem: "corrupt" };
    const flags = view.getUint16(p + 8, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const raw = bytes.subarray(p + 46, p + 46 + nameLen);
    const name = new TextDecoder("utf-8").decode(raw);
    entries.push({
      name,
      directory: name.endsWith("/") || name.endsWith("\\"),
      encrypted: (flags & 0x1) !== 0,
      method: view.getUint16(p + 10, true),
      size: view.getUint32(p + 24, true),
      compressedSize: view.getUint32(p + 20, true),
      offset: view.getUint32(p + 42, true),
      nameUncertain: (flags & 0x800) === 0 && raw.some((b) => b > 0x7f),
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return { entries, problem: null };
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("متصفحك لا يدعم فك ضغط الملفات؛ حدّثيه ثم أعيدي المحاولة.");
  }
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(toArrayBuffer(data));
      controller.close();
    },
  }).pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** يفكّ ملفاً واحداً من المضغوط. يرمي خطأً واضحاً عند التلف أو الصيغة غير المدعومة. */
export async function readZipEntry(bytes: Uint8Array, entry: ZipEntry): Promise<Uint8Array> {
  const view = viewOf(bytes);
  if (entry.offset + 30 > bytes.length || view.getUint32(entry.offset, true) !== LOCAL) {
    throw new Error("رأس الملف داخل المضغوط تالف.");
  }
  const nameLen = view.getUint16(entry.offset + 26, true);
  const extraLen = view.getUint16(entry.offset + 28, true);
  const start = entry.offset + 30 + nameLen + extraLen;
  const compressedSize = entry.compressedSize || view.getUint32(entry.offset + 18, true);
  const end = start + compressedSize;
  if (end > bytes.length) throw new Error("بيانات الملف داخل المضغوط ناقصة.");
  const data = bytes.subarray(start, end);
  if (entry.method === 0) return new Uint8Array(data);
  if (entry.method === 8) return inflateRaw(data);
  throw new Error("صيغة ضغط غير مدعومة في هذا الملف.");
}

/** يطبّع النص العربي: يزيل التشكيل ويوحّد الحروف ويهمل الرموز الفاصلة. */
export function normalizeArabicText(text: string): string {
  return text
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[_\-.]+/g, " ")
    .replace(/[^\u0600-\u06FF0-9a-zA-Z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** يطابق اسم الملف مع طالبة واحدة فقط؛ يعيد null عند الغموض أو عدم المطابقة. */
export function zipStudentId(state: AppState, fileName: string): string | null {
  const text = normalizeArabicText(fileName);
  const full = state.students.filter((student) => {
    const name = normalizeArabicText(student.name);
    return name.length > 2 && text.includes(name);
  });
  if (full.length === 1) return full[0]?.id ?? null;
  const firsts = state.students
    .map((student) => ({ id: student.id, first: normalizeArabicText(student.name).split(" ")[0] ?? "" }))
    .filter((student) => student.first.length >= 4 && text.includes(student.first));
  const unique = firsts.filter((student) => firsts.filter((other) => other.first === student.first).length === 1);
  return unique.length === 1 ? unique[0]?.id ?? null : null;
}

/** كل قاعدة: كلمات يجب أن كلها في اسم الملف ← موضع الحفظ. الأولى المطابقة تفوز. */
const SLOT_RULES: readonly { keywords: string[]; slot: string }[] = [
  { keywords: ["تقرير فني"], slot: "technical-report" },
  { keywords: ["طلب ولي"], slot: "guardian-request" },
  { keywords: ["موافقه"], slot: "guardian-consent" },
  { keywords: ["اهليه"], slot: "eligibility" },
  { keywords: ["تقرير نهائي"], slot: "final" },
  { keywords: ["محضر"], slot: "meeting" },
  { keywords: ["بيانات"], slot: "assessment" },
  { keywords: ["رياضيات"], slot: "iep-math" },
  { keywords: ["لغتي", "عربي", "لغه"], slot: "iep" },
  { keywords: ["خطة", "برنامج تربوي", "iep"], slot: "iep" },
  { keywords: ["توزيع"], slot: "iep" },
];

export interface ZipTarget {
  /** معرّف الطالبة، أو معرّف ملفات المعلمة، أو "" حين لا يتضح الموضع */
  ownerId: string;
  /** معرّف النموذج أو الموضع، أو "" حين لا يتضح */
  slot: string;
  /** لماذا اقتُرح هذا الموضع، بصيغة تفهمها المعلمة */
  reason: string;
}

/** يقترح موضع ملف واحد من المضغوط بحسب اسمه وحده، دون قراءة محتواه. */
export function suggestZipTarget(state: AppState, fileName: string): ZipTarget {
  const text = normalizeArabicText(fileName);
  const studentId = zipStudentId(state, fileName);
  const student = studentId ? state.students.find((item) => item.id === studentId) : undefined;
  const rule = SLOT_RULES.find((item) => item.keywords.every((keyword) => text.includes(keyword)));
  if (!rule) {
    return { ownerId: studentId ?? "", slot: "", reason: "اسم الملف لا يدلّ على نموذج واضح؛ اختاري الموضع بنفسكِ." };
  }
  const form = CASE_FORMS.find((item) => item.id === rule.slot);
  const label = form ? `نموذج (${form.number}) ${form.title}` : rule.slot;
  const keyword = rule.keywords[0] ?? "";
  const reason = student
    ? `اسم الطالبة «${student.name}» موجود في اسم الملف، وكلمة «${keyword}» تدلّ على ${label}.`
    : `كلمة «${keyword}» تدلّ على ${label}؛ لم يتضح اسم الطالبة من اسم الملف.`;
  return { ownerId: studentId ?? "", slot: rule.slot, reason };
}
