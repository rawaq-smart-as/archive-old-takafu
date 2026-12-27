import {cleanup,render,screen,fireEvent} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {SmartIepImport} from "@/components/masarat/SmartIepImport";
import type {Attachment} from "@/lib/masarat/types";
vi.mock("@/lib/masarat/files",()=>({loadFile:vi.fn(),saveFile:vi.fn(),privateFileUrl:vi.fn()}));
vi.mock("@/lib/masarat/pdfRead",()=>({readPdf:vi.fn(),MAX_OCR_PAGES:15,MAX_PDF_PAGES:40,PdfReadError:class extends Error{reason="damaged"}}));
import {readPdf} from "@/lib/masarat/pdfRead";
afterEach(cleanup);
it("opening and remounting a saved or failed PDF never rereads or overwrites manual values",()=>{
 const reader=vi.fn();const apply=vi.fn();const persist=vi.fn();
 const files:Attachment[]=[{id:"saved",name:"saved.pdf",size:10,addedAt:"2026-12-27",parse_status:"parsed",extracted_text:"نص محفوظ",structured_content:{longGoal:"اقتراح سابق"}},{id:"manual",name:"manual.pdf",size:10,addedAt:"2026-12-27",parse_status:"needs_manual",extracted_text:""}];
 const props={student:{id:"test",name:"طالبة اختبار",grade:"ثاني متوسط" as const},attached:files,reader,onApply:apply,onPersist:persist,caseFile:{iep:{longGoal:"هدف يدوي معتمد"}}};
 const first=render(<SmartIepImport {...props}/>);
 fireEvent.click(screen.getByText("النتيجة المحفوظة — saved.pdf"));
 expect(screen.getByText("اقتراح سابق")).toBeInTheDocument();
 expect(screen.getByText("النتيجة المحفوظة — manual.pdf")).toBeInTheDocument();
 first.unmount();render(<SmartIepImport {...props}/>);
 expect(readPdf).not.toHaveBeenCalled();expect(reader).not.toHaveBeenCalled();expect(apply).not.toHaveBeenCalled();expect(persist).not.toHaveBeenCalled();
});
