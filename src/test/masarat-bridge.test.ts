import { describe, expect, it } from "vitest";
import { BRIDGE_CHOICES, bridgeCandidates, bridgeTargets, saveBridgeChoice } from "@/lib/masarat/logic";
import { defaultState } from "@/lib/masarat/store";
import type { ToolRecord } from "@/lib/masarat/types";
const now = "2026-12-28T08:30:00Z";
function setup() {
  const s = defaultState();
  s.students = [{id:"test",name:"طالبة اختبار",grade:"ثالث متوسط",track:"yaseer"}];
  s.caseFiles["test"] = {iep:{"goals.2.0":"قراءة الكلمات","goals.2.1":"تقرأ كلمات النص"}};
  const record:ToolRecord = {id:"source",studentId:null,values:{subject:"لغتي الخالدة",grade:"ثالث متوسط",week:"الأسبوع 1",topic:"الفهم القرائي؛ نص الاستماع"},updatedAt:now,history:[]};
  s.tools.records["distribution"] = [record,{...record,id:"other-subject",values:{...record.values,subject:"الرياضيات"}},{...record,id:"other-grade",values:{...record.values,grade:"أول متوسط"}},{...record,id:"holiday",values:{...record.values,topic:"إجازة — لا دروس"}}];
  return s;
}
const input = {studentId:"test",planId:"iep",targetId:"3",distributionId:"source",lesson:"الفهم القرائي",reason:"يدعم قراءة الكلمات في النص",connection:"قراءة الكلمات أولًا ثم فهم جمل النص"};
describe("اختيار الدرس الجسري", () => {
  it("يحتفظ برقم الهدف ويقتصر على مادة وصف الطالبة دون إجازات", () => {const s=setup();expect(bridgeTargets(s,"test","iep")[0]?.id).toBe("3");expect(bridgeCandidates(s,s.students[0]!,"iep").map(r=>r.id)).toEqual(["source"]);});
  it("يرفض هدفًا غير موجود ودرسًا خارج التوزيع ومادة مختلفة", () => {for(const change of [{targetId:"1"},{lesson:"درس آخر"},{distributionId:"other-subject"},{distributionId:"other-grade"}]){const s=setup();const r=saveBridgeChoice(s,{...input,...change},now);expect(r.error).not.toBeNull();expect(r.state).toBe(s);}});
  it("يشترط السبب وشرح الربط بالمنهج", () => {for(const change of [{reason:" "},{connection:" "}])expect(saveBridgeChoice(setup(),{...input,...change},now).error).not.toBeNull();});
  it("يرفض الإجازة والهدف الذي أزيل قبل الحفظ", () => {const s=setup();expect(saveBridgeChoice(s,{...input,distributionId:"holiday",lesson:"إجازة — لا دروس"},now).error).not.toBeNull();s.caseFiles["test"]={iep:{}};expect(saveBridgeChoice(s,input,now).error).not.toBeNull();});
  it("يبقي اختيار كل طالبة مستقلًا ولو تشابه الهدف والدرس", () => {const s=setup();s.students.push({...s.students[0]!,id:"second"});s.caseFiles["second"]=s.caseFiles["test"]!;const first=saveBridgeChoice(s,input,now).state;const second=saveBridgeChoice(first,{...input,studentId:"second"},now).state;expect(second.tools.records[BRIDGE_CHOICES]).toHaveLength(2);expect(new Set(second.tools.records[BRIDGE_CHOICES]?.map(r=>r.studentId)).size).toBe(2);});
  it("يحفظ الربط للطالبة وحدها ولا يغير الخطة والتوزيع والإنجاز", () => {const s=setup();const r=saveBridgeChoice(s,input,now);expect(r.error).toBeNull();expect(r.state.tools.records[BRIDGE_CHOICES]?.[0]).toMatchObject({studentId:"test",values:{skill:"قراءة الكلمات",goal:"تقرأ كلمات النص",lesson:input.lesson,reason:input.reason,connection:input.connection}});expect(r.state.caseFiles).toEqual(s.caseFiles);expect(r.state.tools.records["distribution"]).toEqual(s.tools.records["distribution"]);expect(r.state.tools.records["sessions"]).toEqual(s.tools.records["sessions"]);expect(r.state.archive).toEqual(s.archive);});
  it("لا يكرر الاختيار ويحفظ السبب القديم عند تعديله", () => {const s=saveBridgeChoice(setup(),input,now).state;expect(saveBridgeChoice(s,input,now).state).toBe(s);const edited=saveBridgeChoice(s,{...input,reason:"سبب راجعته المعلمة"},now).state;expect(edited.tools.records[BRIDGE_CHOICES]).toHaveLength(1);expect(edited.tools.records[BRIDGE_CHOICES]?.[0]?.history[0]?.values["reason"]).toBe(input.reason);});
});