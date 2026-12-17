"use client";

/* بطاقات الإحصاء على الجوال: شرائح أفقية قابلة للتمرير (بدل 4 بطاقات تأخذ نصف الشاشة).
   تُعرض على الجوال فقط؛ الديسكتوب يستخدم StatCounter. */
export type StatChip = { key: string; label: string; value: number; active: boolean; onClick: () => void };

export default function StatChips({ items }: { items: StatChip[] }) {
  return (
    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] md:hidden">
      {items.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={c.onClick}
          aria-pressed={c.active}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition-colors ${c.active ? "border-[#1FA6A8] bg-[#1FA6A8] text-white" : "border-line bg-white text-ink"}`}
        >
          {c.label}
          <span className={`rounded-full px-1.5 text-[11px] font-extrabold ${c.active ? "bg-white/25" : "bg-surface text-[#0F6C73]"}`}>{c.value}</span>
        </button>
      ))}
    </div>
  );
}
