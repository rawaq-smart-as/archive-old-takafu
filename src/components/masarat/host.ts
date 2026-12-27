import { useEffect, useState } from "react";

/** دخول Google يمر عبر عنوان تخدمه Lovable فقط؛ على استضافة خارجية (مثل Vercel) يفتح صفحة 404. */
export function googleWorksOn(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || /(^|\.)lovable\.(app|dev)$/.test(hostname) || hostname.endsWith(".lovableproject.com");
}

export function useGoogleSignIn(): boolean {
  const [works, setWorks] = useState(true);
  useEffect(() => setWorks(googleWorksOn(window.location.hostname)), []);
  return works;
}

export const NO_GOOGLE_HERE =
  "الدخول بحساب Google غير متاح من هذا العنوان. استخدمي بدلاً منه «أرسلي لي رابط دخول إلى بريدي»: يصلكِ رابط يفتح حسابكِ مباشرة دون كلمة مرور.";
