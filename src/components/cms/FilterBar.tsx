"use client";

/* شريط الفلاتر الموحّد لجداول الطلبات في الـCMS (رسائل التواصل، الشكاوى، الالتحاق، التقييم):
   - ديسكتوب: صف واحد = بحث | فلاتر أساسية | «فلاتر إضافية (n)» (قائمة منبثقة) | زر إعادة تعيين (أيقونة)
   - جوال: بحث + زر «فلترة (n)» يفتح لوحة من الأسفل فيها كل الفلاتر */
import { useEffect, useState } from "react";
import { useCmsLang } from "@/lib/cms/i18n";

export type FilterItem = { key: string; label: string; node: React.ReactNode; width?: string };

const ICON = {
  search: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>,
  sliders: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" /></svg>,
  reset: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>,
  x: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>,
};

export default function FilterBar({
  searchId,
  query,
  onQuery,
  placeholder,
  primary,
  extra = [],
  extraCount = 0,
  activeCount,
  onReset,
}: {
  searchId: string;
  query: string;
  onQuery: (v: string) => void;
  placeholder: string;
  /** فلاتر ظاهرة في الصف على الديسكتوب */
  primary: FilterItem[];
  /** فلاتر داخل «فلاتر إضافية» */
  extra?: FilterItem[];
  /** عدد الفلاتر الإضافية المفعّلة (يظهر على الزر) */
  extraCount?: number;
  /** عدد كل الفلاتر المفعّلة (يظهر على زر الجوال) */
  activeCount: number;
  onReset: () => void;
}) {
  const { lang } = useCmsLang();
  const t = (ar: string, e: string) => (lang === "en" ? e : ar);
  const [pop, setPop] = useState(false);
  const [sheet, setSheet] = useState(false);

  // إغلاق اللوحة السفلية بزر Esc + منع تمرير الصفحة خلفها
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSheet(false); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [sheet]);

  const badge = (n: number) => (
    <span className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-extrabold ${n ? "bg-[#1FA6A8] text-white" : "bg-surface text-ink-soft"}`}>{n}</span>
  );

  return (
    <div className="rounded-2xl border border-line bg-white p-3 shadow-sm">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* بحث فوري + زر عدسة */}
        <div className="relative min-w-0 flex-1 md:min-w-[220px]">
          <input
            id={searchId}
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder={placeholder}
            className="w-full rounded-xl border border-line bg-surface/60 py-2.5 pe-12 ps-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-soft focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/20"
          />
          <button type="button" onClick={() => document.getElementById(searchId)?.focus()} aria-label={t("بحث", "Search")} title={t("بحث", "Search")} className="absolute inset-y-1 end-1 flex w-10 items-center justify-center rounded-lg bg-[#1FA6A8] text-white transition-colors hover:bg-[#0F6C73]">{ICON.search}</button>
        </div>

        {/* ديسكتوب: الفلاتر الأساسية في نفس الصف */}
        {primary.map((f) => (
          <div key={f.key} className={`hidden md:block ${f.width || "w-[160px]"}`}>{f.node}</div>
        ))}

        {/* ديسكتوب: فلاتر إضافية */}
        {extra.length > 0 && (
          <div className="relative hidden md:block">
            <button type="button" onClick={() => setPop((o) => !o)} aria-expanded={pop} className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${pop || extraCount ? "border-[#1FA6A8] bg-[#1FA6A8]/5 text-[#0F6C73]" : "border-line bg-white text-ink-soft hover:bg-surface"}`}>
              {ICON.sliders}{t("فلاتر إضافية", "More filters")} {badge(extraCount)}
            </button>
            {pop && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setPop(false)} />
                <div className="absolute end-0 z-30 mt-2 w-[280px] space-y-3 rounded-2xl border border-line bg-white p-4 shadow-xl">
                  {extra.map((f) => (
                    <div key={f.key}>
                      <p className="mb-1 text-[11px] font-bold text-ink-soft">{f.label}</p>
                      {f.node}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* ديسكتوب: إعادة تعيين (أيقونة) */}
        <button type="button" onClick={onReset} title={t("إعادة تعيين الفلاتر", "Reset filters")} aria-label={t("إعادة تعيين الفلاتر", "Reset filters")} className="hidden h-[42px] w-[42px] items-center justify-center rounded-xl border border-line bg-white text-ink-soft transition-colors hover:bg-surface hover:text-ink md:flex">{ICON.reset}</button>

        {/* جوال: زر «فلترة (n)» */}
        <button type="button" onClick={() => setSheet(true)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold md:hidden ${activeCount ? "border-[#1FA6A8] bg-[#1FA6A8]/5 text-[#0F6C73]" : "border-line bg-white text-ink-soft"}`}>
          {ICON.sliders}{t("فلترة", "Filter")} {badge(activeCount)}
        </button>
      </div>

      {/* جوال: لوحة الفلاتر من الأسفل */}
      {sheet && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label={t("الفلاتر", "Filters")}>
          <div className="absolute inset-0 bg-black/40" onClick={() => setSheet(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-auto rounded-t-3xl bg-white p-5 shadow-2xl">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />
            <div className="mb-4 flex items-center justify-between">
              <p className="text-base font-extrabold text-ink">{t("الفلاتر", "Filters")}</p>
              <button type="button" onClick={() => setSheet(false)} aria-label={t("إغلاق", "Close")} className="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-ink-soft">{ICON.x}</button>
            </div>
            <div className="space-y-3">
              {[...primary, ...extra].map((f) => (
                <div key={f.key}>
                  <p className="mb-1 text-[11px] font-bold text-ink-soft">{f.label}</p>
                  {f.node}
                </div>
              ))}
            </div>
            <div className="mt-5 flex gap-2">
              <button type="button" onClick={onReset} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-white py-3 text-sm font-bold text-ink-soft">{ICON.reset}{t("إعادة تعيين", "Reset")}</button>
              <button type="button" onClick={() => setSheet(false)} className="flex-1 rounded-xl bg-[#1FA6A8] py-3 text-sm font-bold text-white">{t("عرض النتائج", "Show results")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
