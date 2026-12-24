import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { assessmentSlot, assessmentSummary, attendanceRows, recordKey, setAttendance } from "@/lib/masarat/logic";
import { lessonsFor } from "@/lib/masarat/lessons";
import { SUBJECTS } from "@/lib/masarat/types";
import type { AppState, Student } from "@/lib/masarat/types";

import { Section } from "./parts";
import { SavedAudio } from "./AssessmentEvidence";

export function LearningSummary({ state, student }: { state: AppState; student: Student }) {
  const lessons = lessonsFor(state.customLessons, student.id).filter(lesson => state.records[recordKey(student.id, lesson.id)]);
  return <div className="space-y-3">
    <p>تقارير القياس المحفوظة لهذه الطالبة وحدها. لا تعني إجابة النشاط أو الحضور إتقان هدف في خطتها.</p>
    {lessons.length === 0 ? <p>لم تُسجَّل قياسات لهذا الملف بعد.</p> : lessons.map(lesson => {
      const record = state.records[recordKey(student.id, lesson.id)];
      if (!record) return null;
      const summary = assessmentSummary(record);
      return <article key={lesson.id} className="space-y-2 rounded-xl border p-3">
        <h3 className="font-bold">{lesson.title} — {SUBJECTS[lesson.subject].name}</h3><p>{record.date} {record.archived ? "· مؤرشف" : "· متابعة محفوظة"}</p>
        <div className="overflow-x-auto"><table className="report-sheet w-full"><thead><tr>{["التقويم", "نطقاً", "كتابةً", "الإجابة الكتابية", "تسجيلات الصوت"].map(label => <th key={label}>{label}</th>)}</tr></thead>
          <tbody>{(["pre", "post"] as const).map(phase => <tr key={phase}><td>{phase === "pre" ? "قبلي" : "بعدي"}</td><td>{record[phase].oral ?? "—"}</td><td>{record[phase].written ?? "—"}</td><td>{(phase === "pre" ? record.preWriting : record.postWriting) || "—"}</td><td>{state.attachments[student.id]?.[assessmentSlot(lesson.id, phase)]?.length ?? 0}</td></tr>)}</tbody></table></div>
        <p>نقاط القوة: {summary.strength}</p><p>الاحتياجات: {summary.need}</p><p>التوصيات: {record.notes || summary.recommendation}</p>
        <ul className="no-print space-y-2">{(["pre", "post"] as const).flatMap(phase => (state.attachments[student.id]?.[assessmentSlot(lesson.id, phase)] ?? []).map(file => <SavedAudio key={file.id} file={file} />))}</ul>
        <p className="text-sm text-muted-foreground">وصف مساعد من القياسات، وليس تشخيصاً؛ راجعي التوصية وفق خطة الطالبة.</p>
      </article>;
    })}
  </div>;
}

export function StudentLearningRecord({ state, student, update, onExport }: { state: AppState; student: Student; update: (fn: (state: AppState) => AppState) => void; onExport: (mode: "pdf" | "word") => void }) {
  const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [date, setDate] = useState(""); const [period, setPeriod] = useState("1"); const [subject, setSubject] = useState(SUBJECTS.arabic.name);
  const rows = attendanceRows(state, student.id, from, to);
  return <div className="space-y-3">
    <Section icon="📊" title="تقارير التقويم القبلي والبعدي والوصفية" defaultOpen={false} action={<div className="flex flex-wrap gap-2"><Button type="button" size="sm" onClick={() => onExport("pdf")}>طباعة تقرير التقويم PDF</Button><Button type="button" variant="outline" size="sm" onClick={() => onExport("word")}>تقرير التقويم Word</Button></div>}>
      <LearningSummary state={state} student={student} />
    </Section>
    <Section icon="🗓️" title="سجل الحضور والغياب حسب التاريخ" defaultOpen={false}>
      <div className="space-y-3">
        <p>اختاري تاريخ الحصة ومادتها ورقمها. الحضور والغياب والتأخر منفصلة عن الإنجاز.</p>
        <Label htmlFor="attendance-date">تاريخ الحضور</Label><Input id="attendance-date" type="date" value={date} onChange={e => setDate(e.target.value)} />
        <Label htmlFor="attendance-period">رقم حصة الحضور</Label><select id="attendance-period" value={period} onChange={e => setPeriod(e.target.value)} className="h-11 w-full rounded-lg border bg-background px-3">{[1,2,3,4,5,6,7].map(n => <option key={n}>{n}</option>)}</select>
        <Label htmlFor="attendance-subject">مادة الحضور</Label><select id="attendance-subject" value={subject} onChange={e => setSubject(e.target.value)} className="h-11 w-full rounded-lg border bg-background px-3">{Object.values(SUBJECTS).map(item => <option key={item.name}>{item.name}</option>)}</select>
        <div role="group" aria-label="تسجيل حالة الحضور" className="flex flex-wrap gap-2">{(["حضرت", "غياب", "متأخرة"] as const).map(status => <Button key={status} type="button" disabled={!date} variant="outline" onClick={() => update(s => setAttendance(s, student.id, date, Number(period), subject, status, new Date().toISOString()))}>{status}</Button>)}</div>
        <div className="grid gap-2 sm:grid-cols-2"><div><Label htmlFor="attendance-from">الحضور من تاريخ</Label><Input id="attendance-from" type="date" value={from} onChange={e => setFrom(e.target.value)} /></div><div><Label htmlFor="attendance-to">الحضور إلى تاريخ</Label><Input id="attendance-to" type="date" value={to} onChange={e => setTo(e.target.value)} /></div></div>
        <div className="overflow-x-auto"><table aria-label="سجل حضور الطالبة" className="report-sheet w-full"><thead><tr><th>التاريخ</th><th>الحصة</th><th>المادة</th><th>الحالة</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><td>{row.values["date"]}</td><td>{row.values["period"]}</td><td>{row.values["subject"]}</td><td>{row.values["status"]}</td></tr>)}</tbody></table></div>
        {rows.length === 0 && <p>لا حضور مسجل في النطاق المختار.</p>}
      </div>
    </Section>
  </div>;
}