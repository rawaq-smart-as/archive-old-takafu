import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BRIDGE_CHOICES, bridgeCandidates, bridgeSourceError, bridgeTargets, saveBridgeChoice } from "@/lib/masarat/logic";
import type { AppState, Student } from "@/lib/masarat/types";
import { Picker, Section } from "./parts";

export function BridgeLessonPicker({ state, student, update }: { state: AppState; student: Student; update: (fn: (s: AppState) => AppState) => void }) {
  const [planId, setPlanId] = useState("iep");
  const [targetId, setTargetId] = useState("");
  const [distributionId, setDistributionId] = useState("");
  const [lesson, setLesson] = useState("");
  const [reason, setReason] = useState("");
  const [connection, setConnection] = useState("");
  const [message, setMessage] = useState("");
  const targets = bridgeTargets(state, student.id, planId);
  const target = targets.find((t) => t.id === targetId);
  const candidates = bridgeCandidates(state, student, planId);
  const source = candidates.find((r) => r.id === distributionId);
  const selectedSource = (state.tools.records["distribution"] ?? []).find((r) => r.id === distributionId);
  const sourceError = selectedSource ? bridgeSourceError(student, planId, selectedSource) : distributionId ? "لم يعد سجل التوزيع المختار موجودًا؛ اختاري أسبوعًا آخر." : null;
  const lessons = (source?.values["topic"] ?? "").split(/[؛\n]/).map((x) => x.trim()).filter(Boolean);
  const choices = (state.tools.records[BRIDGE_CHOICES] ?? []).filter((r) => r.studentId === student.id);
  const reset = () => { setTargetId(""); setDistributionId(""); setLesson(""); setReason(""); setConnection(""); setMessage(""); };
  const save = () => {
    const input = { studentId: student.id, planId, targetId, distributionId, lesson, reason, connection };
    const result = saveBridgeChoice(state, input, new Date().toISOString());
    if (result.error) { setMessage(result.error); return; }
    update((s) => saveBridgeChoice(s, input, new Date().toISOString()).state);
    setMessage("حُفظ الاختيار وسبب الربط في ملف الطالبة؛ انتظري تأكيد الحفظ في حسابكِ. لم تتغير الخطة ولم يُسجل إنجاز.");
  };
  return <Section icon="📚" title={`اختيار درس جسري — ${student.name}`}>
    <p className="text-sm text-muted-foreground">اختاري مهارة من خطة الطالبة، ثم درسًا من منهج صفها للمادة نفسها. هذه خيارات للمراجعة، لا توصية آلية؛ تؤكدين ملاءمتها بكتابة سبب الاختيار وكيف يخدم الدرس المهارة.</p>
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      <div><Label htmlFor="bridge-student">الطالبة للدرس الجسري</Label><Picker id="bridge-student" value={student.id} onChange={(id) => { reset(); update((s) => ({ ...s, activeStudentId: id })); }} options={state.students.map((s) => ({ value: s.id, label: `${s.name} — ${s.grade} — ${bridgeTargets(state, s.id, "iep").length + bridgeTargets(state, s.id, "iep-math").length} أهداف في الملف` }))}/></div>
      <div><Label htmlFor="bridge-subject">مادة الدرس الجسري</Label><Picker id="bridge-subject" value={planId} onChange={(id) => { setPlanId(id); reset(); }} options={[{value:"iep",label:"لغتي الخالدة"},{value:"iep-math",label:"الرياضيات"}]}/></div>
      <div><Label htmlFor="bridge-target">المهارة المستهدفة من خطة الطالبة</Label><Picker searchable id="bridge-target" value={targetId} onChange={(id) => {setTargetId(id);setReason("");setConnection("");setMessage("");}} options={targets.map((t) => ({value:t.id,label:`الهدف ${t.id}: ${t.skill || t.goal}`}))} placeholder="اختاري المهارة / الهدف"/></div>
      <div><Label htmlFor="bridge-week">الأسبوع من توزيع المنهج</Label><Picker searchable id="bridge-week" value={distributionId} disabled={!target} onChange={(id) => {setDistributionId(id);setLesson("");setReason("");setConnection("");setMessage("");}} options={candidates.map((r) => ({value:r.id,label:`${r.values["week"]} — ${r.values["topic"]}`}))} placeholder="توزيع الصف والمادة المطابقين"/></div>
      <div><Label htmlFor="bridge-lesson">درس المنهج المختار</Label><Picker searchable id="bridge-lesson" value={lesson} disabled={!source} onChange={(v) => {setLesson(v);setReason("");setConnection("");setMessage("");}} options={lessons} placeholder="اختاري درسًا من الأسبوع"/></div>
    </div>
    {!targets.length && <p className="mt-3">لا توجد مهارات أو أهداف مكتوبة لهذه المادة؛ أكملي خطة الطالبة أولًا. لا نستخدم توزيع المنهج بدلًا منها.</p>}
    <p className="mt-3 text-sm text-muted-foreground">تظهر فقط دروس صف الطالبة «{student.grade}» لمادة الخطة «{planId === "iep-math" ? "الرياضيات" : "لغتي الخالدة"}». تُستبعد المواد والصفوف الأخرى منعًا لعدم التطابق، وكذلك أسابيع الإجازة والمراجعة والاختبارات.</p>
    {sourceError && <p role="alert" className="mt-3">لا يمكن حفظ الاختيار: {sourceError} يبقى الاختيار السابق محفوظًا للمراجعة دون حذفه.</p>}
    {target && <p className="mt-3 whitespace-pre-wrap">المهارة: {target.skill || "—"} · الهدف التدريسي: {target.goal || "—"}</p>}
    {source && <p className="mt-2 whitespace-pre-wrap text-sm">المصدر: {source.values["source"] || "التوزيع المحفوظ"} · {source.values["dateRange"]}</p>}
    <div className="mt-3 grid gap-3"><div><Label htmlFor="bridge-reason">سبب اختيار هذا الدرس</Label><Textarea id="bridge-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="لماذا يناسب احتياج الطالبة؟"/></div><div><Label htmlFor="bridge-connection">كيف تربط المهارة بدرس المنهج؟</Label><Textarea id="bridge-connection" value={connection} onChange={(e) => setConnection(e.target.value)} placeholder="وضحي النشاط الجسري الذي يدعم المهارة ويساعدها في درس الصف."/></div></div>
    <Button className="mt-3" disabled={!target || !source || !lesson} onClick={save}>حفظ اختيار الدرس الجسري</Button>
    {message && <p role="status" className="mt-3">{message}</p>}
    <p className="mt-3 text-sm text-muted-foreground">التوزيع ليس خطة تدخل جاهزة؛ الاختيار لا يعدّل الأهداف أو الحصص أو القياس ولا يعني تنفيذ الدرس أو إتقانه.</p>
    <h3 className="mt-4 font-bold">الاختيارات المحفوظة لهذه الطالبة ({choices.length})</h3>
    {choices.map((r) => <article key={r.id} className="mt-2 rounded-xl border p-3"><h4 className="font-bold">{r.values["lesson"]}</h4><p>{r.values["subject"]} · {r.values["week"]}</p><p className="whitespace-pre-wrap">المهارة: {r.values["skill"]} · الهدف: {r.values["goal"]}</p><p className="whitespace-pre-wrap">سبب الاختيار: {r.values["reason"]}</p><p className="whitespace-pre-wrap">الربط بالمنهج: {r.values["connection"]}</p><p className="text-sm">المصدر: {r.values["source"] || "التوزيع المحفوظ"} · {r.values["dateRange"]}</p><p className="text-sm">اختيار للتخطيط فقط · {r.history.length} تعديلات سابقة</p><Button variant="outline" className="mt-2" onClick={() => {setPlanId(r.values["planId"] ?? "iep");setTargetId(r.values["targetId"] ?? "");setDistributionId(r.values["distributionId"] ?? "");setLesson(r.values["lesson"] ?? "");setReason(r.values["reason"] ?? "");setConnection(r.values["connection"] ?? "");setMessage("");}}>مراجعة سبب الاختيار</Button></article>)}
  </Section>;
}