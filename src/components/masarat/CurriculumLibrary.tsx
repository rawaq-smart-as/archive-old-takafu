import { useRef, useState } from "react";
import { BookOpen, Download, Plus, Save, Upload, Archive, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LIBRARY_ARCHIVE, LIBRARY_DISTRIBUTIONS, LIBRARY_TEMPLATES, LIBRARY_TERMS, LIBRARY_VERSIONS, libraryPlanSchema } from "@/lib/masarat/curriculumLibrary";
import type { LibraryPlan, LibraryRow } from "@/lib/masarat/curriculumLibrary";
import { addAttachment, applyLibraryPlan, archiveLibrary, exportLibrary, importLibrary, libraryPlan, matchingLibrary, saveLibraryPlan } from "@/lib/masarat/logic";
import { downloadBlob } from "@/lib/masarat/browser";
import { loadFile, saveFile } from "@/lib/masarat/files";
import { SCHOOL_DAYS } from "@/lib/masarat/caseForms";
import { TRACKS } from "@/lib/masarat/tracks";
import { GRADES, SUBJECTS } from "@/lib/masarat/types";
import type { AppState, Student, ToolRecord } from "@/lib/masarat/types";
import { Picker, Section } from "./parts";

type Update = (fn: (s: AppState) => AppState) => void;
const uid = () => `lib-${crypto.randomUUID()}`;
const blankRow = (): LibraryRow => ({skill:"",goal:"",week:1,lessons:1,day:"",period:0});
const blankPlan = (): LibraryPlan => ({title:"",grade:"أول متوسط",subject:"arabic",track:"yaseer",term:"الأول",rows:[blankRow()]});

export function LibraryChooser({state, update, student, onOpen}: {state:AppState;update:Update;student:Student;onOpen:(form:string)=>void}) {
  const [subject,setSubject] = useState("arabic");
  const [term,setTerm] = useState("الأول");
  const [selected,setSelected] = useState("");
  const [search,setSearch] = useState("");
  const [message,setMessage] = useState("");
  const records = [...(state.tools.records[LIBRARY_DISTRIBUTIONS] ?? []),...(state.tools.records[LIBRARY_TEMPLATES] ?? [])];
  const matches = matchingLibrary(records,student,subject,term).filter((r) => (libraryPlan(r)?.title ?? "").includes(search));
  const choice = matches.find((r) => r.id === selected);
  const apply = () => {
    if (!choice) return;
    const result = applyLibraryPlan(state,student,choice,new Date().toISOString(),uid);
    if (result.error) { setMessage(result.error); return; }
    update((s) => applyLibraryPlan(s,student,choice,new Date().toISOString(),uid).state);
    setMessage(result.warning);
  };
  return <Section icon="📚" title="إضافة من مكتبة الخطط والتوزيعات">
    <p className="text-sm text-muted-foreground">الصف والحالة من ملف الطالبة. تُنسخ الخطة إلى ملفها ولا يتغير القالب الأصلي.</p>
    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div><Label>المرحلة / الصف</Label><Input value={student.grade} readOnly /></div>
      <div><Label htmlFor="library-subject">مادة الخطة</Label><Picker id="library-subject" value={subject} onChange={(v)=>{setSubject(v);setSelected("");}} options={Object.entries(SUBJECTS).map(([value,s])=>({value,label:s.name}))} /></div>
      <div><Label htmlFor="library-term">فصل الخطة</Label><Picker id="library-term" value={term} onChange={(v)=>{setTerm(v);setSelected("");}} options={LIBRARY_TERMS} /></div>
      <div><Label>مسار الطالبة</Label><Input value={student.track ? TRACKS[student.track].label : "حدّدي حالة الطالبة أولاً"} readOnly /></div>
    </div>
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      <div><Label htmlFor="library-search">بحث في الخطط المناسبة</Label><Input id="library-search" value={search} onChange={(e)=>{setSearch(e.target.value);setSelected("");}} /></div>
      <div><Label htmlFor="library-choice">التوزيع / الخطة المناسبة</Label><Picker id="library-choice" value={choice?.id ?? ""} onChange={setSelected} placeholder="اختاري الخطة" options={matches.map((r)=>({value:r.id,label:libraryPlan(r)?.title ?? r.id}))} /></div>
    </div>
    {!matches.length && <p className="mt-3 text-sm">لا توجد قوالب مطابقة؛ أضيفي قالباً من قسم «التوزيع» لصف الطالبة وحالتها.</p>}
    <div className="mt-3 flex flex-wrap gap-2"><Button disabled={!choice} onClick={apply}><Plus aria-hidden="true"/>إضافة الخطة للطالبة</Button><Button variant="outline" onClick={()=>onOpen(subject === "math" ? "iep-math" : "iep")}><BookOpen aria-hidden="true"/>فتح خطة المادة</Button></div>
    {message && <p role="status" className="mt-3 rounded-xl bg-accent p-3">{message}</p>}
    <p className="mt-3 text-sm text-muted-foreground">النسخ المحفوظة لهذه الطالبة: {(state.tools.records[LIBRARY_VERSIONS] ?? []).filter((r)=>r.studentId===student.id).length}. الإصدارات السحابية تحفظ أيضاً التعديلات اللاحقة.</p>
  </Section>;
}

export function CurriculumLibrary({state,update}: {state:AppState;update:Update}) {
  const [draft,setDraft] = useState<{id:string;tool:string;plan:LibraryPlan}|null>(null);
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const [search,setSearch] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const rows = [LIBRARY_DISTRIBUTIONS,LIBRARY_TEMPLATES].flatMap((tool)=>(state.tools.records[tool] ?? []).map((record)=>({tool,record,plan:libraryPlan(record)}))).filter((r)=>r.plan?.title.includes(search));
  const edit = (key:keyof Omit<LibraryPlan,"rows">, value:string) => setDraft((d)=>d ? {...d,plan:{...d.plan,[key]:value}} : d);
  const editRow = (i:number,key:keyof LibraryRow,value:string|number) => setDraft((d)=>d ? {...d,plan:{...d.plan,rows:d.plan.rows.map((r,n)=>n===i?{...r,[key]:value}:r)}} : d);
  const save = () => {
    if (!draft) return;
    const parsed = libraryPlanSchema.safeParse(draft.plan);
    if (!parsed.success) {setMessage("اكتبي عنواناً ومهارة وهدفاً لكل صف، وأسبوعاً من 1 إلى 20 وعدد حصص من 1 إلى 35. الحد 12 هدفاً لكل قالب.");return;}
    update((s)=>saveLibraryPlan(s,draft.tool,draft.id,parsed.data,new Date().toISOString()));
    setDraft(null);setMessage("أُضيف القالب إلى المكتبة؛ انتظري ظهور تأكيد الحفظ في الحساب قبل إغلاق الصفحة.");
  };
  const attach = async (record:ToolRecord,file:File) => {
    if (!/\.(pdf|doc|docx)$/i.test(file.name)) {setMessage("اختاري ملف PDF أو Word.");return;}
    if (file.size > 20*1024*1024) {setMessage("حجم الملف يتجاوز 20 ميجابايت؛ قسّميه قبل الرفع.");return;}
    setBusy(true);
    try { const id=uid();await saveFile(id,file);update((s)=>addAttachment(s,"teacher",record.id,{id,name:file.name,size:file.size,addedAt:new Date().toISOString()}));setMessage("رُفع الملف إلى الحفظ السحابي الخاص. لا تُرسل ملفات الطالبات إلى المستودع."); }
    catch {setMessage("تعذّر رفع الملف إلى الحساب. تحققي من اتصالكِ وجلسة الدخول ثم أعيدي المحاولة؛ لم يُحذف شيء.");}
    finally {setBusy(false);}
  };
  const downloadFile = async (id:string,name:string) => {
    setBusy(true);
    try {const file=await loadFile(id);if(!file) throw Error();downloadBlob(file,name);}catch{setMessage("تعذّر تنزيل الملف؛ تحققي من اتصالكِ بالحساب.");}finally{setBusy(false);}
  };
  return <Section icon="📚" title="مكتبة التوزيع والخطط الثابتة" action={<Button onClick={()=>setDraft({id:uid(),tool:LIBRARY_DISTRIBUTIONS,plan:blankPlan()})}><Plus aria-hidden="true"/>توزيع / قالب جديد</Button>}>
    <p className="text-muted-foreground">مكتبتكِ الخاصة للمرحلة المتوسطة: لغتي الخالدة والرياضيات، لكل فصل ومسار. لا حذف؛ التعديل يحفظ النسخة السابقة، والقالب لا يتغير بتعديل ملف الطالبة.</p>
    <div className="mt-3 flex flex-wrap gap-2">
      <Button variant="outline" onClick={()=>downloadBlob(new Blob([JSON.stringify(exportLibrary(state),null,2)],{type:"application/json"}),"مكتبة-تكافؤ.json")}><Download aria-hidden="true"/>تصدير المكتبة JSON</Button>
      <Button variant="outline" onClick={()=>input.current?.click()}><Upload aria-hidden="true"/>استيراد المكتبة JSON</Button>
      <Button variant="outline" onClick={()=>{update((s)=>archiveLibrary(s,new Date().toISOString(),uid()));setMessage("حُفظت نسخة مستقلة في أرشيف مكتبتكِ الخاص.");}}><Archive aria-hidden="true"/>حفظ نسخة في الأرشيف</Button>
    </div>
    <p className="mt-2 text-sm text-muted-foreground">تصدير المكتبة يشمل الحقول دون المرفقات؛ لحفظ الملفات معها استخدمي النسخة الاحتياطية الكاملة في «التخزين والسحابة».</p>
    <input ref={input} type="file" accept=".json,application/json" className="hidden" aria-label="ملف مكتبة JSON" onChange={async(e)=>{const file=e.target.files?.[0];e.target.value="";if(!file)return;if(file.size>10*1024*1024){setMessage("ملف JSON أكبر من 10 ميجابايت.");return;}try{const data:unknown=JSON.parse(await file.text());importLibrary(state,data,new Date().toISOString(),uid);update((s)=>importLibrary(s,data,new Date().toISOString(),uid));setMessage("استُوردت القوالب الناقصة فقط؛ بقيت جميع القوالب السابقة.");}catch{setMessage("الملف ليس تصديراً صالحاً لمكتبة تكافؤ. لم يتغير شيء.");}}}/>
    {message && <p role="status" className="mt-3 rounded-xl bg-accent p-3">{message}</p>}
    {draft && <div className="mt-4 rounded-2xl border p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div><Label htmlFor="template-title">عنوان القالب</Label><Input id="template-title" value={draft.plan.title} onChange={(e)=>edit("title",e.target.value)}/></div>
        <div><Label htmlFor="template-kind">نوع المكتبة</Label><Picker id="template-kind" value={draft.tool} onChange={(tool)=>setDraft((d)=>d?{...d,tool}:d)} options={[{value:LIBRARY_DISTRIBUTIONS,label:"توزيع المنهج"},{value:LIBRARY_TEMPLATES,label:"قالب خطة فردية"}]} disabled={rows.some((r)=>r.record.id===draft.id)}/></div>
        <div><Label htmlFor="template-grade">صف القالب</Label><Picker id="template-grade" value={draft.plan.grade} onChange={(v)=>edit("grade",v)} options={GRADES}/></div>
        <div><Label htmlFor="template-subject">مادة القالب</Label><Picker id="template-subject" value={draft.plan.subject} onChange={(v)=>edit("subject",v)} options={Object.entries(SUBJECTS).map(([value,s])=>({value,label:s.name}))}/></div>
        <div><Label htmlFor="template-term">فصل القالب</Label><Picker id="template-term" value={draft.plan.term} onChange={(v)=>edit("term",v)} options={LIBRARY_TERMS}/></div>
        <div><Label htmlFor="template-track">مسار القالب</Label><Picker id="template-track" value={draft.plan.track} onChange={(v)=>edit("track",v)} options={Object.entries(TRACKS).map(([value,t])=>({value,label:t.label}))}/></div>
      </div>
      <div className="mt-4 max-w-full overflow-x-auto"><table className="w-full min-w-[800px] border-collapse text-sm"><caption className="pb-2 text-start font-bold">المهارات والأهداف وتوزيع الأسابيع والجدول</caption><thead><tr>{["المهارة / الوحدة","الهدف التدريسي","الأسبوع","عدد الحصص","اليوم","الحصة"].map((h)=><th key={h} className="border p-2">{h}</th>)}</tr></thead><tbody>{draft.plan.rows.map((r,i)=><tr key={i}>
        <td className="border p-2"><Input aria-label={`مهارة ${i+1}`} value={r.skill} onChange={(e)=>editRow(i,"skill",e.target.value)}/></td>
        <td className="border p-2"><Input aria-label={`هدف ${i+1}`} value={r.goal} onChange={(e)=>editRow(i,"goal",e.target.value)}/></td>
        <td className="border p-2"><Input aria-label={`أسبوع ${i+1}`} type="number" min={1} max={20} value={r.week} onChange={(e)=>editRow(i,"week",Number(e.target.value))}/></td>
        <td className="border p-2"><Input aria-label={`عدد حصص ${i+1}`} type="number" min={1} max={35} value={r.lessons} onChange={(e)=>editRow(i,"lessons",Number(e.target.value))}/></td>
        <td className="border p-2"><Picker label={`يوم ${i+1}`} value={r.day} onChange={(v)=>editRow(i,"day",v)} options={SCHOOL_DAYS} placeholder="اختياري"/></td>
        <td className="border p-2"><Picker label={`حصة ${i+1}`} value={String(r.period || "")} onChange={(v)=>editRow(i,"period",Number(v))} options={Array.from({length:7},(_,n)=>({value:String(n+1),label:`الحصة ${n+1}`}))} placeholder="اختياري"/></td>
      </tr>)}</tbody></table></div>
      <div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" disabled={draft.plan.rows.length>=12} onClick={()=>setDraft((d)=>d?{...d,plan:{...d.plan,rows:[...d.plan.rows,blankRow()]}}:d)}><Plus aria-hidden="true"/>إضافة مهارة وهدف</Button><Button onClick={save}><Save aria-hidden="true"/>حفظ القالب</Button><Button variant="outline" onClick={()=>setDraft(null)}>إلغاء التعديل</Button></div>
    </div>}
    <div className="mt-4"><Label htmlFor="template-search">بحث في مكتبتكِ</Label><Input id="template-search" value={search} onChange={(e)=>setSearch(e.target.value)}/></div>
    {!rows.length && <p className="mt-4">لا توجد قوالب بعد؛ أضيفي توزيعكِ المعتمد أو استوردي نسخة مكتبتكِ. لم تُضف بيانات تجريبية.</p>}
    <div className="mt-4 grid gap-3 sm:grid-cols-2">{rows.map(({record,tool,plan})=>plan && <article key={record.id} className="min-w-0 rounded-2xl border p-4">
      <h3 className="font-bold">{plan.title}</h3><p className="mt-1 text-sm">{plan.grade} · {SUBJECTS[plan.subject].name} · {TRACKS[plan.track].label} · الفصل {plan.term}</p><p className="mt-1 text-sm">{plan.rows.length} مهارات وأهداف · {record.history.length} إصدارات سابقة</p>
      <div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" onClick={()=>setDraft({id:record.id,tool,plan})}><Pencil aria-hidden="true"/>تعديل القالب</Button><label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border p-2 text-sm"><Upload aria-hidden="true" size={16}/>إرفاق PDF / Word<input type="file" accept=".pdf,.doc,.docx" disabled={busy} className="hidden" aria-label={`إرفاق ملف — ${plan.title}`} onChange={(e)=>{const file=e.target.files?.[0];e.target.value="";if(file)void attach(record,file);}}/></label></div>
      {(state.attachments["teacher"]?.[record.id] ?? []).map((f)=><Button key={f.id} variant="ghost" className="mt-2 max-w-full whitespace-normal" disabled={busy} onClick={()=>void downloadFile(f.id,f.name)}><Download aria-hidden="true"/>{f.name}</Button>)}
    </article>)}</div>
    <details className="mt-4 rounded-xl border p-3"><summary className="cursor-pointer font-bold">أرشيف المكتبة ({(state.tools.records[LIBRARY_ARCHIVE] ?? []).length})</summary>{(state.tools.records[LIBRARY_ARCHIVE] ?? []).map((r)=><Button variant="outline" key={r.id} className="mt-2" onClick={()=>downloadBlob(new Blob([r.values["bundle"] ?? ""],{type:"application/json"}),`أرشيف-${r.id}.json`)}><Download aria-hidden="true"/>{r.updatedAt}</Button>)}</details>
  </Section>;
}
