import { GatewayError } from "@lovable.dev/ai-gateway";

/** أقصى مدة لاستدعاء نموذج واحد؛ تمنع تعلّق الطلب دون نهاية. */
export const MODEL_TIMEOUT_MS = 60_000;

const BUSY = "الخدمة مشغولة الآن. انتظري قليلاً ثم أعيدي المحاولة.";
const TIMEOUT = "انتهت مهلة الرد من الخدمة. أعيدي المحاولة بعد قليل.";

/**
 * يحوّل خطأ استدعاء النموذج إلى رسالة عربية مفهومة للمعلمة، ويسجّل التفاصيل في الخادم فقط.
 * لا يعيد نص الخطأ الأصلي للمتصفح لأنه قد يحمل تفاصيل داخلية.
 */
export function gatewayFailure(
  label: string,
  error: unknown,
  messages: { payment: string; fallback: string },
): string {
  if (error instanceof GatewayError) {
    console.error(`${label} gateway error`, error.toJSON());
    if (error.code === "payment_required") return messages.payment;
    if (error.code === "rate_limited") return BUSY;
    return messages.fallback;
  }
  if (error instanceof DOMException && error.name === "TimeoutError") {
    console.error(`${label} timed out`);
    return TIMEOUT;
  }
  console.error(`${label} failed`, error);
  return messages.fallback;
}
