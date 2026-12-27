import { HardDriveUpload } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { deviceMovedTo, markDeviceMoved, readDeviceFile, readDeviceState } from "@/lib/masarat/deviceRescue";
import { loadFile, saveFile } from "@/lib/masarat/files";
import { allAttachments, mergeDeviceState } from "@/lib/masarat/logic";
import type { AppState } from "@/lib/masarat/types";

/**
 * بيانات بقيت على هذا الجهاز من قبل الحفظ في الحساب: تُعرض على المعلمة لتنقلها إلى حسابها بضغطة.
 * النقل إضافي: لا يُحذف شيء من الحساب ولا من الجهاز.
 */
export function DeviceRescue({ state, update, email }: { state: AppState; update: (fn: (s: AppState) => AppState) => void; email: string }) {
  const [device, setDevice] = useState<AppState | null>(null);
  const [busy, setBusy] = useState("");
  const [done, setDone] = useState("");
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setDevice(deviceMovedTo(email) ? null : readDeviceState());
  }, [email]);

  if (done) return <p role="status" className="no-print border-b border-primary bg-secondary px-4 py-3 md:ms-52 font-bold">{done}</p>;
  if (!device || hidden) return null;
  const files = allAttachments(device);

  const move = async () => {
    setBusy("جارٍ نقل بيانات هذا الجهاز إلى حسابكِ…");
    let moved = 0;
    let missing = 0;
    for (const [index, file] of files.entries()) {
      setBusy(`جارٍ نقل الملفات إلى حسابكِ… ${index + 1} من ${files.length}`);
      try {
        if (await loadFile(file.id)) continue;
        const blob = await readDeviceFile(file.id);
        if (!blob) { missing += 1; continue; }
        await saveFile(file.id, blob);
        moved += 1;
      } catch {
        missing += 1;
      }
    }
    update((current) => mergeDeviceState(current, device));
    markDeviceMoved(email);
    setBusy("");
    setDone(`نُقلت بيانات هذا الجهاز إلى حسابكِ: ${device.students.length} طالبة و${moved} ملفاً.${missing ? ` تعذّر العثور على ${missing} ملف على الجهاز؛ أعيدي إرفاقه.` : ""} تُحفظ الآن تلقائياً.`);
  };

  return (
    <div role="region" aria-label="بيانات محفوظة على هذا الجهاز" className="no-print border-b border-primary bg-secondary px-4 py-3 md:ms-52">
      <p className="font-bold">
        وُجدت على هذا الجهاز بيانات سابقة لم تُنقل إلى حسابكِ: {device.students.length} طالبة و{files.length} ملفاً مرفقاً.
      </p>
      <p className="mt-1 text-sm leading-relaxed">النقل يضيف الناقص فقط: لا يُحذف شيء من حسابكِ ولا من هذا الجهاز.</p>
      {busy ? (
        <p role="status" className="mt-2 font-bold">{busy}</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          <Button onClick={() => void move()}>
            <HardDriveUpload aria-hidden="true" />
            انقليها إلى حسابي الآن
          </Button>
          <Button variant="outline" onClick={() => setHidden(true)}>ليس الآن</Button>
        </div>
      )}
    </div>
  );
}
