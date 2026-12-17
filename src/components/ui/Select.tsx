"use client";

import { Fragment, useEffect, useId, useRef, useState } from "react";

export type SelectOption = { value: string; label: string; group?: string; hint?: string; keywords?: string };

/**
 * منسدلة مخصّصة بستايل الهوية (بديل عن <select> الأصلي القبيح).
 * - تعمل داخل النماذج: ترسل قيمتها عبر <input type="hidden" name=...>
 * - متاحة للوحة المفاتيح (أسهم/Enter/Esc) وقارئات الشاشة (listbox/option)
 * - تدعم RTL تلقائياً (تتبع اتجاه الصفحة)
 * - searchable: خانة بحث أعلى القائمة (للقوائم الطويلة مثل الفروع)
 */
export default function Select({
  name,
  options,
  value: controlledValue,
  defaultValue = "",
  onChange,
  placeholder = "اختر",
  required,
  id,
  invalid,
  className = "",
  searchable,
  searchPlaceholder = "ابحث…",
  emptyText = "لا توجد نتائج",
  icon,
  disabled,
}: {
  name?: string;
  options: (string | SelectOption)[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  id?: string;
  invalid?: boolean;
  className?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
  /** أيقونة اختيارية داخل الزر قبل النص (مثال: أيقونة الترتيب) */
  icon?: React.ReactNode;
  disabled?: boolean;
}) {
  const all: SelectOption[] = options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  const [query, setQuery] = useState("");
  const norm = (x: string) => x.toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
  const term = norm(query);
  const opts = searchable && term ? all.filter((o) => norm(`${o.label} ${o.group || ""} ${o.hint || ""} ${o.keywords || ""}`).includes(term)) : all;
  const isControlled = controlledValue !== undefined;
  const [internal, setInternal] = useState(defaultValue);
  const value = isControlled ? controlledValue : internal;
  const selected = all.find((o) => o.value === value);

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1); // العنصر المُميَّز بالكيبورد
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const reactId = useId();
  const listId = `${id || name || reactId}-list`;

  const choose = (v: string) => {
    if (!isControlled) setInternal(v);
    onChange?.(v);
    setOpen(false);
  };

  // إغلاق عند النقر خارج المكوّن
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // عند الفتح: ابدأ التمييز من العنصر المختار (وفي القوائم القابلة للبحث: صفّر البحث وركّز عليه،
  // واجعل القائمة كلها ظاهرة داخل النافذة/الصفحة التي تحتويها)
  const openList = () => {
    setActive(all.findIndex((o) => o.value === value));
    setQuery("");
    setOpen(true);
  };
  useEffect(() => {
    if (!open) return;
    if (searchable) {
      requestAnimationFrame(() => {
        searchRef.current?.focus({ preventScroll: true });
        rootRef.current?.querySelector("[data-select-pop]")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // إبقاء العنصر المُميَّز ظاهراً أثناء التنقّل بالكيبورد (بالمعرّف حتى لا تُخلّ رؤوس المجموعات بالفهرسة).
  // بنحرّك القائمة نفسها بس — scrollIntoView كان بيحرّك الصفحة كلها لما الماوس يقف على اختيار عند حافة الشاشة.
  const byMouse = useRef(false);
  useEffect(() => {
    if (!open || active < 0 || byMouse.current) return;
    const el = document.getElementById(`${listId}-${active}`);
    const list = listRef.current;
    if (!el || !list) return;
    const top = el.offsetTop, bottom = top + el.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }, [active, open, listId]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    byMouse.current = false;
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openList();
      }
      return;
    }
    // stopPropagation: حتى لا يغلق Esc النافذة التي تحتوي القائمة مع القائمة نفسها
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, opts.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(opts.length - 1); }
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (active >= 0) choose(opts[active].value);
    }
  };

  // داخل خانة البحث: المسافة و Home/End للكتابة، والأسهم/Enter/Esc للتنقّل في القائمة
  const onSearchKey = (e: React.KeyboardEvent) => {
    if (e.key === " " || e.key === "Home" || e.key === "End") return;
    if (e.key === "Tab") { setOpen(false); return; }
    onKeyDown(e);
    if (e.key === "Escape" || e.key === "Enter") rootRef.current?.querySelector<HTMLButtonElement>("button[role=combobox]")?.focus();
  };

  return (
    <div ref={rootRef} className="relative">
      {name && <input type="hidden" name={name} value={value} required={required} />}
      <button
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => { byMouse.current = false; if (open) setOpen(false); else openList(); }}
        onKeyDown={onKeyDown}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-white px-3 py-2.5 text-start text-sm transition-colors focus:outline-none focus:ring-2 ${
          invalid ? "border-red-400 ring-2 ring-red-100 focus:ring-red-200" : "border-line focus:ring-brand/30"
        } ${open ? "ring-2 ring-brand/30" : ""} ${disabled ? "cursor-not-allowed bg-surface/60 opacity-70" : ""} ${className}`}
      >
        {icon && <span className="shrink-0 text-[#1FA6A8]">{icon}</span>}
        <span className={`${icon ? "min-w-0 flex-1 truncate" : ""} ${selected ? "text-ink" : "text-ink-soft"}`}>{selected ? selected.label : placeholder}</span>
        <svg
          width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          className={`shrink-0 text-ink-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          data-select-pop
          className="absolute z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-line bg-white shadow-xl shadow-brand-deep/10 ring-1 ring-black/5 motion-safe:animate-[fadeIn_0.12s_ease]"
        >
        {searchable && (
          <div className="border-b border-line p-2">
            <div className="relative">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-muted" aria-hidden>
                <circle cx="11" cy="11" r="7" /><path strokeLinecap="round" d="M20 20l-3.5-3.5" />
              </svg>
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => { setQuery(e.target.value); setActive(0); if (listRef.current) listRef.current.scrollTop = 0; }}
                onKeyDown={onSearchKey}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                aria-controls={listId}
                aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                className="w-full rounded-lg border border-line bg-surface/60 py-2 pe-3 ps-9 text-sm text-ink outline-none placeholder:text-ink-soft focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/20"
              />
            </div>
          </div>
        )}
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          className="relative max-h-60 overflow-auto overscroll-contain p-1 [scrollbar-width:thin]"
        >
          {opts.map((o, i) => {
            const isSel = o.value === value;
            const isActive = i === active;
            const showHeader = !!o.group && o.group !== opts[i - 1]?.group;
            return (
              <Fragment key={o.value}>
                {showHeader && (
                  <li role="presentation" className="sticky top-0 z-10 flex items-center gap-1.5 bg-white px-3 pb-1 pt-2 text-[11px] font-bold text-brand-dark first:pt-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand/60" />
                    {o.group}
                  </li>
                )}
                <li
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={isSel}
                  onMouseEnter={() => { byMouse.current = true; setActive(i); }}
                  onClick={() => choose(o.value)}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg py-2 pe-3 ps-4 text-start text-sm transition-colors ${
                    isActive ? "bg-brand/10 text-brand-deep" : "text-ink"
                  } ${isSel ? "font-semibold text-brand-dark" : ""}`}
                >
                  <span className="min-w-0">
                    {o.label}
                    {o.hint && <span className="mt-0.5 block text-[11px] font-normal text-ink-soft">{o.hint}</span>}
                  </span>
                  {isSel && (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="shrink-0 text-brand">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M20 6L9 17l-5-5" />
                    </svg>
                  )}
                </li>
              </Fragment>
            );
          })}
          {opts.length === 0 && <li role="presentation" className="px-3 py-6 text-center text-xs text-ink-soft">{emptyText}</li>}
        </ul>
        </div>
      )}
    </div>
  );
}
