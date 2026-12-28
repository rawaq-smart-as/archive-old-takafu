import { describe, expect, it } from "vitest";

import {
  MAX_ZIP_FILE_MB,
  normalizeArabicText,
  parseZip,
  readZipEntry,
  suggestZipTarget,
  zipStudentId,
} from "@/lib/masarat/zip";
import type { AppState, Student } from "@/lib/masarat/types";

const encoder = new TextEncoder();

function u16(value: number): number[] {
  return [value & 0xff, (value >> 8) & 0xff];
}

function u32(value: number): number[] {
  return [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >>> 24) & 0xff];
}

async function deflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new ReadableStream({
    start(controller) {
      const copy = new ArrayBuffer(data.byteLength);
      new Uint8Array(copy).set(data);
      controller.enqueue(copy);
      controller.close();
    },
  }).pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

interface Source {
  name: string;
  data: Uint8Array;
  method?: 0 | 8;
  encrypted?: boolean;
}

/** يبني ملفاً مضغوطاً حقيقياً: رؤوس محلية ثم الفهرس المركزي ثم EOCD. */
async function buildZip(sources: Source[]): Promise<Uint8Array> {
  const local: number[] = [];
  const central: number[] = [];
  for (const source of sources) {
    const method = source.method ?? 0;
    const nameBytes = encoder.encode(source.name);
    const compressed = method === 8 ? await deflateRaw(source.data) : source.data;
    const offset = local.length;
    const flags = (source.encrypted ? 1 : 0) | 0x800;
    local.push(
      ...u32(0x04034b50), ...u16(20), ...u16(flags), ...u16(method), ...u16(0), ...u16(0),
      ...u32(0), ...u32(compressed.length), ...u32(source.data.length),
      ...u16(nameBytes.length), ...u16(0), ...nameBytes, ...compressed,
    );
    central.push(
      ...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(flags), ...u16(method), ...u16(0), ...u16(0),
      ...u32(0), ...u32(compressed.length), ...u32(source.data.length),
      ...u16(nameBytes.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset),
      ...nameBytes,
    );
  }
  const eocd = [
    ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(sources.length), ...u16(sources.length),
    ...u32(central.length), ...u32(local.length), ...u16(0),
  ];
  return new Uint8Array([...local, ...central, ...eocd]);
}

const students: Student[] = [
  { id: "s-jumana", name: "جمانة الايداء", grade: "ثالث متوسط", track: "ld" },
  { id: "s-ghala", name: "غلا البقمي", grade: "أول متوسط", track: "yaseer" },
];

const state = { students } as unknown as AppState;

describe("قراءة الملف المضغوط", () => {
  it("يقرأ أسماء الملفات وأحجامها من الفهرس", async () => {
    const zip = await buildZip([
      { name: "تقرير فني.pdf", data: encoder.encode("abc") },
      { name: "صور/", data: new Uint8Array() },
    ]);
    const read = parseZip(zip);
    expect(read.problem).toBeNull();
    expect(read.entries.map((entry) => entry.name)).toEqual(["تقرير فني.pdf", "صور/"]);
    expect(read.entries[0]?.size).toBe(3);
    expect(read.entries[1]?.directory).toBe(true);
  });

  it("يفكّ الملف المخزّن بلا ضغط", async () => {
    const zip = await buildZip([{ name: "بيانات.txt", data: encoder.encode("جمانة") }]);
    const read = parseZip(zip);
    const entry = read.entries[0];
    expect(entry).toBeDefined();
    const data = await readZipEntry(zip, entry!);
    expect(new TextDecoder().decode(data)).toBe("جمانة");
  });

  it("يفكّ الملف المضغوط بخوارزمية deflate", async () => {
    const text = "خطة التدخل الفردية لجمانة في الرياضيات ".repeat(40);
    const zip = await buildZip([{ name: "خطة-رياضيات.docx", data: encoder.encode(text), method: 8 }]);
    const read = parseZip(zip);
    expect(read.entries[0]?.method).toBe(8);
    const data = await readZipEntry(zip, read.entries[0]!);
    expect(new TextDecoder().decode(data)).toBe(text);
  });

  it("يرفض الملفات التي ليست مضغوطة", () => {
    const read = parseZip(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]));
    expect(read.problem).toBe("not-zip");
  });

  it("يشير إلى الملفات المحمية بكلمة مرور", async () => {
    const zip = await buildZip([{ name: "سري.pdf", data: encoder.encode("x"), encrypted: true }]);
    expect(parseZip(zip).entries[0]?.encrypted).toBe(true);
  });

  it("حدّ الملف الواحد هو حدّ المرفقات", () => {
    expect(MAX_ZIP_FILE_MB).toBe(20);
  });
});

describe("توزيع محتويات الملف المضغوط بالاسم", () => {
  it("يطبّع التشكيل والحروف المتشابهة", () => {
    expect(normalizeArabicText("جُمانَة-الْإِيدَاء.pdf")).toBe("جمانه الايداء pdf");
  });

  it("يطابق الطالبة من اسم الملف وحده", () => {
    expect(zipStudentId(state, "جمانة الايداء - تقرير فني.pdf")).toBe("s-jumana");
    expect(zipStudentId(state, "لا اسم لطالبة هنا.pdf")).toBeNull();
  });

  it("يقترح النموذج الذي يدلّ عليه اسم الملف", () => {
    const target = suggestZipTarget(state, "جمانة الايداء - تقرير فني عن الحالة.pdf");
    expect(target.ownerId).toBe("s-jumana");
    expect(target.slot).toBe("technical-report");
    expect(target.reason).toContain("جمانة الايداء");
  });

  it("يفرّق بين توزيع الرياضيات وتوزيع لغتي", () => {
    expect(suggestZipTarget(state, "توزيع-رياضيات-ثالث-متوسط-ف1-1448.pdf").slot).toBe("iep-math");
    expect(suggestZipTarget(state, "توزيع الأسابيع الدراسية لأهداف البرنامج التربوي الفردي.pdf").slot).toBe("iep");
  });

  it("يترك الموضع فارغاً حين لا يدلّ الاسم على شيء", () => {
    const target = suggestZipTarget(state, "صورة ١٢٣٤.jpg");
    expect(target.slot).toBe("");
    expect(target.reason).toContain("اختاري الموضع");
  });

  it("يقترح ملفات المعلمة حين لا توجد طالبة في الاسم", () => {
    const target = suggestZipTarget({ students: [] } as unknown as AppState, "محضر اجتماع فريق العمل.pdf");
    expect(target.slot).toBe("meeting");
    expect(target.ownerId).toBe("");
  });
});
