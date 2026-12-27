import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import type { ReactNode } from "react";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

import { TONE_PANEL, TONE_TILE, titleIcon } from "./icons";
import type { Tone } from "./icons";

/**
 * قسم المنصة: قائمة منسدلة ملوّنة بحسب عنوانها. الترويسة أيقونة خطية وعنوان يطوي ويفتح،
 * وبجانبه أزرار القسم (إضافة، تعديل، طباعة…). المحتوى المطوي يبقى في الصفحة فلا يضيع ما كُتب فيه.
 */
export function Section({
  icon,
  title,
  children,
  className,
  action,
  tone,
  defaultOpen = true,
  badge,
  sub = false,
}: {
  icon: string;
  title: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
  /** لون القائمة؛ بدونه يُؤخذ من رمز العنوان */
  tone?: Tone;
  defaultOpen?: boolean;
  /** نص قصير بجانب العنوان، مثل عدد الملفات */
  badge?: string;
  /** قائمة فرعية داخل قسم: أصغر وبلا ظل */
  sub?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  const look = titleIcon(icon, title);
  const color = tone ?? look.tone;
  const panel = TONE_PANEL[color];
  const Heading = sub ? "h3" : "h2";
  return (
    <section
      data-takafu-section={sub ? "sub" : "main"}
      data-open={open}
      className={cn(
        "relative min-w-0 overflow-hidden border bg-card",
        sub ? "rounded-xl" : "rounded-2xl shadow-soft",
        panel.border,
        className,
      )}
    >
      <span aria-hidden="true" className={cn("absolute inset-y-0 start-0 w-1.5", panel.bar)} />
      <div
        className={cn(
          "grid grid-cols-[minmax(0,1fr)] items-center gap-2 ps-4 pe-3 sm:flex sm:justify-between",
          sub ? "py-2" : "py-2.5 sm:ps-5 sm:pe-4",
          panel.head,
        )}
      >
        <Heading className={cn("min-w-0 font-bold", sub ? "text-base" : "text-lg")}>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => setOpen((value) => !value)}
            className="flex w-full min-w-0 items-center gap-2.5 rounded-lg text-start outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          >
            <span
              aria-hidden="true"
              className={cn("grid shrink-0 place-items-center rounded-lg bg-card", sub ? "size-8" : "size-9", TONE_TILE[color].split(" ")[1])}
            >
              <look.Icon className={sub ? "size-4" : "size-5"} />
            </span>
            <span className="min-w-0">{title}</span>
            {badge && (
              <span data-takafu-badge className="shrink-0 rounded-full bg-card px-2 py-0.5 text-xs font-bold text-muted-foreground">{badge}</span>
            )}
            <ChevronDown
              aria-hidden="true"
              className={cn("size-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
            />
          </button>
        </Heading>
        {action && <div className="flex min-w-0 flex-wrap items-center gap-1.5">{action}</div>}
      </div>
      <div id={bodyId} data-takafu-body hidden={!open} className={cn("ps-4 pe-3", sub ? "py-3" : "py-4 sm:ps-5 sm:pe-4")}>
        {children}
      </div>
    </section>
  );
}

const NO_CHOICE = "__none__";

/**
 * قائمة منسدلة المنصة: تُرسم لوحتها في طبقة مستقلة فوق الصفحة (Portal) فلا يقطعها قسم مطوي أو نافذة
 * أو حافة جدول، وتُفتح من اليمين لليسار وتلتف الأسماء الطويلة داخلها. placeholder يضيف خياراً فارغاً.
 */
export function Picker({
  id,
  value,
  onChange,
  options,
  placeholder,
  className,
  disabled = false,
  label,
  searchable = false,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly (string | { value: string; label: string })[];
  /** نص الخيار الفارغ؛ بدونه لا يمكن إفراغ القائمة */
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  /** اسم القائمة لقارئات الشاشة حين لا يرتبط بها Label */
  label?: string;
  searchable?: boolean;
}) {
  const [query, setQuery] = useState("");
  const items = options.map((option) => (typeof option === "string" ? { value: option, label: option } : option));
  // قيمة محفوظة لم تعد في القائمة تبقى ظاهرة كما كُتبت
  if (value && !items.some((item) => item.value === value)) items.unshift({ value, label: value });
  return (
    <Select
      dir="rtl"
      value={value || NO_CHOICE}
      disabled={disabled}
      onOpenChange={() => setQuery("")}
      onValueChange={(next) => onChange(next === NO_CHOICE ? "" : next)}
    >
      <SelectTrigger
        {...(id ? { id } : {})}
        {...(label ? { "aria-label": label } : {})}
        data-takafu-picker
        className={cn("h-11 min-w-0 gap-2 text-start text-base font-medium shadow-none [&>span]:min-w-0", className)}
      >
        <SelectValue placeholder={placeholder ?? ""} />
      </SelectTrigger>
      <SelectContent
        dir="rtl"
        collisionPadding={8}
        className="z-[70] max-w-[calc(100vw-1rem)]"
      >
        {searchable && <div className="p-2"><input aria-label="بحث في الخيارات" value={query} onChange={(e)=>setQuery(e.target.value)} onKeyDown={(e)=>e.stopPropagation()} className="w-full rounded-lg border bg-background p-2 text-sm" placeholder="ابحثي في الخيارات" /></div>}
        {(placeholder !== undefined || !value) && (
          <SelectItem value={NO_CHOICE} className="py-2 ps-8 pe-2 text-base text-muted-foreground">
            {placeholder ?? "—"}
          </SelectItem>
        )}
        {items.filter((item)=>!query || item.label.includes(query)).map((item) => (
          <SelectItem key={item.value} value={item.value} className="py-2 ps-8 pe-2 text-base whitespace-normal">
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
