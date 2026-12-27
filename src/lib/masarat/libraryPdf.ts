import { readPdf } from "./pdfRead";
import { hideStudentNames, redactStudentIdentifiers, splitPlanText, mergeIepSuggestions, PLAN_MAX_PARTS, MAX_PDF_MB, needsPdfRead } from "./logic";
import type { Attachment, IepReader, IepSuggestion } from "./types";
import type { LibraryPlan } from "./curriculumLibrary";

/** Event-only parsing. A saved attempt (including failure) is not repeated without an explicit request. */
export async function readLibraryPdf(file:Blob, attachment:Attachment, plan:LibraryPlan, names:string[], reader:IepReader|undefined, explicit=false, extract:typeof readPdf=readPdf):Promise<Attachment> {
  if (!needsPdfRead(attachment,explicit)) return attachment;
  if (file.size > MAX_PDF_MB*1024*1024) return {...attachment,parse_status:"needs_manual",notes:`حجم الملف أكبر من ${MAX_PDF_MB} ميجابايت؛ بقي محفوظاً للتعديل اليدوي. قسّميه قبل إعادة القراءة.`};
  let text="";
  try {
    const extracted=await extract(file);
    text=extracted.text;
    if (extracted.ocrPages || !reader) return {...attachment,extracted_text:text,parse_status:"needs_manual"};
    const redacted=redactStudentIdentifiers(hideStudentNames(text,names),"");
    const parts=splitPlanText(redacted).filter((p)=>p.length>=100);
    if (!parts.length || parts.length>PLAN_MAX_PARTS) return {...attachment,extracted_text:text,parse_status:"needs_manual"};
    const found:IepSuggestion[]=[];
    for (const part of parts) {
      const result=await reader(part);
      if (!result.ok) return {...attachment,extracted_text:text,parse_status:"needs_manual",notes:result.error};
      found.push(result.suggestion);
    }
    const suggestion=mergeIepSuggestions(found);
    const rows=suggestion?.goals.filter((g)=>g.short.trim() || g.instructional.trim()).slice(0,12).map((g,i)=>({skill:g.short || g.instructional,goal:g.instructional || g.short,week:plan.rows[i]?.week ?? 1,lessons:plan.rows[i]?.lessons ?? 1,day:plan.rows[i]?.day ?? "",period:plan.rows[i]?.period ?? 0})) ?? [];
    if (!rows.length) return {...attachment,extracted_text:text,parse_status:"needs_manual"};
    return {...attachment,extracted_text:text,structured_content:{plan:JSON.stringify({...plan,rows})},parse_status:"parsed",readAt:new Date().toISOString()};
  } catch {return {...attachment,extracted_text:text,parse_status:"needs_manual",notes:"تعذّرت قراءة الملف؛ بقي محفوظاً ويمكنكِ تحرير الخطة يدوياً أو طلب إعادة القراءة."};}
}