import { describe, expect, it } from "vitest";
import { applyLibraryPlan, archiveLibrary, exportLibrary, importLibrary, matchingLibrary, saveLibraryPlan } from "@/lib/masarat/logic";
import { LIBRARY_ARCHIVE, LIBRARY_DISTRIBUTIONS, LIBRARY_TEMPLATES, LIBRARY_VERSIONS } from "@/lib/masarat/curriculumLibrary";
import type { LibraryPlan } from "@/lib/masarat/curriculumLibrary";
import { mirrorRows } from "@/lib/masarat/dbRows";
import { defaultState } from "@/lib/masarat/store";
import type { Student } from "@/lib/masarat/types";
const student:Student = {id:"test-student",name:"طالبة اختبار",grade:"ثاني متوسط",track:"ld"};
const plan:LibraryPlan = {title:"قالب اختبار",grade:"ثاني متوسط",subject:"math",track:"ld",term:"الثاني",rows:[{skill:"الجمع",goal:"تجمع عددين",week:2,lessons:3,day:"الأحد",period:2}]};
const now = "2026-12-27T13:00:00Z";
function setup() { const s=defaultState();s.students=[student];return saveLibraryPlan(s,LIBRARY_TEMPLATES,"template",plan,now); }
let n=0;const id=()=>`test-${++n}`;
describe("مكتبة التوزيع والخطط",()=>{
  it("تفلتر الصف والمادة والفصل والمسار دون حذف القوالب الأخرى",()=>{
    const s=setup();const list=s.tools.records[LIBRARY_TEMPLATES] ?? [];
    expect(matchingLibrary(list,student,"math","الثاني")).toHaveLength(1);
    expect(matchingLibrary(list,{...student,track:"yaseer"},"math","الثاني")).toHaveLength(0);
    expect(matchingLibrary(list,{...student,grade:"أول متوسط"},"math","الثاني")).toHaveLength(0);
    expect(matchingLibrary(list,student,"arabic","الثاني")).toHaveLength(0);
    expect(matchingLibrary(list,student,"math","الأول")).toHaveLength(0);
    expect(s.tools.records[LIBRARY_TEMPLATES]).toHaveLength(1);
  });
  it("تنسخ المهارات والأهداف والأسابيع والجدول للرياضيات فقط ويبقى القالب ثابتاً",()=>{
    const s=setup();s.caseFiles[student.id]={iep:{longGoal:"هدف لغتي السابق"}};
    const record=s.tools.records[LIBRARY_TEMPLATES]![0]!;
    const result=applyLibraryPlan(s,student,record,now,id);
    expect(result.error).toBeNull();
    expect(result.state.caseFiles[student.id]?.["iep-math"]).toMatchObject({"goals.0.0":"الجمع","goals.0.1":"تجمع عددين","grid.0.1":"الجمع"});
    expect(result.state.caseFiles[student.id]?.["weeks"]).toMatchObject({"weeks.0.0":"الأسبوع 2","weeks.0.1":"الرياضيات — تجمع عددين (3 حصص)"});
    expect(result.state.caseFiles[student.id]?.["iep"]).toEqual({longGoal:"هدف لغتي السابق"});
    expect(result.state.tools.records["curriculum"]?.[0]?.values["skill"]).toBe("الجمع");
    expect(result.state.tools.records[LIBRARY_VERSIONS]).toHaveLength(2);
    expect(result.state.tools.records[LIBRARY_TEMPLATES]).toEqual(s.tools.records[LIBRARY_TEMPLATES]);
  });
  it("تبقى الصفوف المكتوبة والتواريخ والحصص المشغولة ولا تتكرر الأهداف عند الإضافة مرتين",()=>{
    const s=setup();s.caseFiles[student.id]={"iep-math":{"goals.0.2":"2026-12-20","grid.0.1":"درس سابق"}};
    const record=s.tools.records[LIBRARY_TEMPLATES]![0]!;
    const once=applyLibraryPlan(s,student,record,now,id);
    expect(once.state.caseFiles[student.id]?.["iep-math"]).toMatchObject({"goals.0.2":"2026-12-20","goals.1.1":"تجمع عددين","grid.0.1":"درس سابق"});
    const twice=applyLibraryPlan(once.state,student,record,now,id);
    expect(twice.state.caseFiles[student.id]).toEqual(once.state.caseFiles[student.id]);
    expect(twice.state.tools.records["curriculum"]).toHaveLength(1);
  });
  it("ترفض الإضافة بالكامل عند امتلاء الأهداف فلا تضيع بقية الخطة",()=>{
    const s=setup();const values:Record<string,string>={};for(let i=0;i<12;i++)values[`goals.${i}.1`]=`سابق ${i}`;
    s.caseFiles[student.id]={"iep-math":values};
    const result=applyLibraryPlan(s,student,s.tools.records[LIBRARY_TEMPLATES]![0]!,now,id);
    expect(result.error).not.toBeNull();expect(result.state).toBe(s);
  });
  it("تستورد إضافياً: اختلاف قالب بنفس المعرف لا يستبدل الأصل ولا يكرر نسخة مطابقة",()=>{
    const s=setup();const bundle=exportLibrary(s);bundle.templates[0]!.plan.title="عنوان مختلف";
    const next=importLibrary(s,bundle,now,id);
    expect(next.tools.records[LIBRARY_TEMPLATES]).toHaveLength(2);
    expect(next.tools.records[LIBRARY_TEMPLATES]?.find((r)=>r.id==="template")?.values["title"]).toBe(plan.title);
    expect(importLibrary(next,bundle,now,id).tools.records[LIBRARY_TEMPLATES]).toHaveLength(2);
  });
  it("تحفظ تعديل القالب السابق والأرشيف وتنتج سطور الجداول الدائمة",()=>{
    const s=setup();const edited=saveLibraryPlan(s,LIBRARY_TEMPLATES,"template",{...plan,title:"نسخة جديدة"},now);
    expect(edited.tools.records[LIBRARY_TEMPLATES]?.[0]?.history[0]?.values["title"]).toBe(plan.title);
    const archived=archiveLibrary(edited,now,"archive");expect(archived.tools.records[LIBRARY_ARCHIVE]).toHaveLength(1);
    const distributed=saveLibraryPlan(archived,LIBRARY_DISTRIBUTIONS,"distribution",plan,now);
    distributed.caseFiles[student.id]={"iep-math":{"goals.0.1":"هدف"}};
    const rows=mirrorRows(distributed);
    expect(rows.curriculum_distributions).toHaveLength(1);expect(rows.plan_templates).toHaveLength(2);expect(rows.student_plans[0]).toMatchObject({student_ref:student.id});
  });
});
