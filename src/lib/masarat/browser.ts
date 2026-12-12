export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function deliverFile(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  const touch = matchMedia("(pointer: coarse)").matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (e) {
      if ((e as DOMException).name === "AbortError") return;
    }
  }
  downloadBlob(blob, filename);
}

export function csvBlob(csv: string): Blob {
  return new Blob([`\ufeff${csv}`], { type: "text/csv;charset=utf-8" });
}

/** مستند Word من محتوى التقرير، مع منع انشطار صفوف الجدول بين الصفحات. */
export function wordBlob(title: string, bodyHtml: string): Blob {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${title}</title><style>
@page { size: A4 landscape; margin: 1.5cm; }
body { font-family: 'Tajawal', 'Sakkal Majalla', 'Arial', sans-serif; direction: rtl; text-align: right; font-size: 11pt; }
h1 { font-size: 18pt; margin: 0 0 4pt; } h2 { font-size: 13pt; margin: 12pt 0 4pt; } p { margin: 2pt 0; }
table { border-collapse: collapse; width: 100%; }
th, td { border: 1px solid #666; padding: 4pt; vertical-align: top; font-size: 9.5pt; }
th { background: #e8efee; }
tr { page-break-inside: avoid; } thead { display: table-header-group; }
</style></head><body>${bodyHtml}</body></html>`;
  return new Blob([`\ufeff${html}`], { type: "application/msword" });
}

export function speakArabic(text: string, rate = 0.85): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const synth = window.speechSynthesis;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ar-SA";
  utterance.rate = rate;
  const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith("ar"));
  if (voice) utterance.voice = voice;
  synth.cancel();
  synth.speak(utterance);
  return true;
}
