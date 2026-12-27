/**
 * قراءة نص PDF على جهاز المعلمة فقط: PDF.js للنص، وللصفحات الممسوحة ضوئياً قراءة ضوئية (Tesseract.js)
 * تعمل في المتصفح نفسه. لا يُرسل الملف ولا صور صفحاته إلى أي خادم. تُستدعى من معالجات الأحداث فقط.
 */
import { repairPdfArabic } from "./logic";

export const MAX_PDF_PAGES = 40;
export const MAX_OCR_PAGES = 15;
/** صفحة فيها أقل من هذا العدد من الحروف تُعدّ صورة ممسوحة وتُقرأ ضوئياً. */
const MIN_PAGE_LETTERS = 25;
const OCR_WIDTH = 1700;

export type PdfReadFailure = "encrypted" | "too-many-pages" | "too-many-scanned" | "ocr-unavailable" | "damaged";

export class PdfReadError extends Error {
  constructor(readonly reason: PdfReadFailure) {
    super(reason);
  }
}

export interface PdfReadResult {
  text: string;
  pages: number;
  /** عدد الصفحات التي قُرئت ضوئياً لأنها صور */
  ocrPages: number;
}

function letters(text: string): number {
  return (text.match(/[\u0621-\u064Aa-zA-Z]/g) ?? []).length;
}

export async function readPdf(
  file: Blob,
  onProgress: (note: string) => void = () => undefined,
): Promise<PdfReadResult> {
  const [{ getDocument, GlobalWorkerOptions }, workerModule] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?raw"),
  ]);
  const workerUrl = URL.createObjectURL(new Blob([workerModule.default], { type: "text/javascript" }));
  GlobalWorkerOptions.workerSrc = workerUrl;
  let loadingTask: import("pdfjs-dist").PDFDocumentLoadingTask | null = null;
  let ocr: import("tesseract.js").Worker | null = null;
  try {
    loadingTask = getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    let document: import("pdfjs-dist").PDFDocumentProxy;
    try {
      document = await loadingTask.promise;
    } catch (cause) {
      throw new PdfReadError(cause instanceof Error && cause.name === "PasswordException" ? "encrypted" : "damaged");
    }
    if (document.numPages > MAX_PDF_PAGES) throw new PdfReadError("too-many-pages");
    const pages: string[] = [];
    const scanned: number[] = [];
    for (let number = 1; number <= document.numPages; number += 1) {
      onProgress(`جارٍ قراءة الصفحة ${number} من ${document.numPages}…`);
      const page = await document.getPage(number);
      const content = await page.getTextContent();
      let text = "";
      for (const item of content.items) {
        if (!("str" in item)) continue;
        text += item.str;
        text += item.hasEOL ? "\n" : " ";
      }
      pages.push(text);
      if (letters(text) < MIN_PAGE_LETTERS) scanned.push(number);
    }
    if (scanned.length > MAX_OCR_PAGES) throw new PdfReadError("too-many-scanned");
    if (scanned.length > 0) {
      onProgress("الملف ممسوح ضوئياً؛ جارٍ تجهيز القراءة الضوئية للعربية (قد تأخذ دقيقة أول مرة)…");
      try {
        const { createWorker } = await import("tesseract.js");
        ocr = await createWorker("ara");
      } catch (cause) {
        console.error("OCR engine not loaded", cause);
        throw new PdfReadError("ocr-unavailable");
      }
      for (const [index, number] of scanned.entries()) {
        onProgress(`جارٍ القراءة الضوئية للصفحة ${index + 1} من ${scanned.length} (صفحات مصوّرة)…`);
        const page = await document.getPage(number);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(3, OCR_WIDTH / base.width) });
        const canvas = window.document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas, viewport }).promise;
        const result = await ocr.recognize(canvas);
        pages[number - 1] = result.data.text;
        canvas.width = 0;
      }
    }
    return { text: repairPdfArabic(pages.join("\n\n")), pages: document.numPages, ocrPages: scanned.length };
  } finally {
    if (ocr) await ocr.terminate().catch(() => undefined);
    if (loadingTask) await loadingTask.destroy();
    URL.revokeObjectURL(workerUrl);
  }
}
