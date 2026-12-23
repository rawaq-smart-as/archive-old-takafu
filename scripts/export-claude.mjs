// Packs the tracked source into a few Markdown files an assistant (claude.ai) can read,
// plus nothing else: no secrets, no lockfiles, no binary bytes, no student data.
// Usage: bun scripts/export-claude.mjs [outDir]   (default /tmp/claude-export)
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { extname, join } from "node:path";

const out = process.argv[2] ?? "/tmp/claude-export";
const BINARY = new Set([".webp", ".png", ".jpg", ".jpeg", ".ico", ".gif", ".woff", ".woff2", ".pdf", ".zip"]);
const SKIP = (p) =>
  p === ".env" || /(^|\/)(bun\.lockb?|package-lock\.json|pnpm-lock\.yaml)$/.test(p) || p.startsWith("public/downloads/");

const PARTS = [
  {
    file: "takafu-claude-1-rules-logic.md",
    title: "الجزء ١: قواعد المشروع والمنطق والصفحات والإعدادات",
    match: (p) => !p.startsWith("src/components/") && !p.startsWith("src/test/") && !p.startsWith("src/hooks/"),
  },
  {
    file: "takafu-claude-2-platform-screens.md",
    title: "الجزء ٢: شاشات المنصة (src/components/masarat)",
    match: (p) => p.startsWith("src/components/masarat/"),
  },
  {
    file: "takafu-claude-3-ui-tests.md",
    title: "الجزء ٣: عناصر الواجهة العامة والاختبارات",
    match: () => true,
  },
];

const files = execSync("git ls-files", { encoding: "utf8" }).split("\n").filter(Boolean);
const commit = execSync("git log -1 --format=%h", { encoding: "utf8" }).trim();
const stamp = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";

const buckets = PARTS.map(() => []);
const binaries = [];
const skipped = [];
for (const p of files) {
  if (SKIP(p)) { skipped.push(p); continue; }
  if (BINARY.has(extname(p).toLowerCase())) { binaries.push(p); continue; }
  buckets[PARTS.findIndex((part) => part.match(p))].push(p);
}

const fence = (text) => {
  const longest = Math.max(2, ...[...text.matchAll(/`+/g)].map((m) => m[0].length));
  return "`".repeat(longest + 1);
};

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const report = [];
PARTS.forEach((part, i) => {
  const lines = [
    `# منصة تكافؤ — ${part.title}`,
    "",
    `نسخة الكود: ${commit} — ${stamp} — الملف ${i + 1} من ${PARTS.length}.`,
    "",
    "هذا كود مشروع «منصة تكافؤ — برنامج يسير: تجسير المهارات» (TanStack Start + React + Tailwind v4، بالعربية RTL).",
    "اقرأ `AGENTS.md` و`src/lib/masarat/AGENTS.md` في الجزء ١ قبل اقتراح أي تعديل، والتزم بها.",
    "لا يحتوي الملف على بيانات طالبات ولا مفاتيح سرية؛ لا تطلبها ولا تضفها إلى الكود.",
    "",
    "## فهرس هذا الجزء",
    "",
    ...buckets[i].map((p) => `- ${p}`),
    "",
  ];
  if (i === 0) {
    lines.push("## ملفات غير نصية (بالاسم فقط)", "", ...binaries.map((p) => `- ${p}`), "");
    lines.push("## ملفات مستبعدة عمداً", "", ...skipped.map((p) => `- ${p}`), "");
  }
  for (const p of buckets[i]) {
    const text = readFileSync(p, "utf8");
    const f = fence(text);
    lines.push(`## FILE: ${p}`, "", f + (extname(p).slice(1) || "text"), text.replace(/\n$/, ""), f, "");
  }
  const body = lines.join("\n");
  writeFileSync(join(out, part.file), body);
  report.push(`${part.file}: ${buckets[i].length} files, ${Buffer.byteLength(body)} bytes`);
});
console.log(report.join("\n"));
console.log(`binary listed: ${binaries.length}, skipped: ${skipped.length}, total tracked: ${files.length}`);
