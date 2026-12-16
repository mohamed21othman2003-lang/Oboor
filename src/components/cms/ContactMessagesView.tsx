"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import CustomSelect from "@/components/ui/Select";
import { type CmsItem } from "@/lib/cms/api";
import { useCmsLang } from "@/lib/cms/i18n";
import { branchDisplay, branchFilterOptions, branchKey } from "@/lib/branchesData";
import StatCounter from "@/components/cms/StatCounter";
import TicketPanel, { StatusPill } from "@/components/cms/TicketPanel";
import { categoryLabel, CATEGORY_LABELS, messageTypeLabel, type Ticket } from "@/lib/cms/tickets";
import { useCmsUser } from "@/lib/cms/perms";

const READ_KEY_BASE = "oboor_cms_read_"; // تتبّع الرسائل المقروءة محليًا (لكل متصفّح)

/* ===== رسائل التواصل — تصميم Inbox مقسوم (قائمة + تفاصيل) — ديزاين فقط ===== */

const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function stamp(iso: string, en: boolean): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const h = d.getHours();
  const am = h < 12;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const t = `${h12}:${String(d.getMinutes()).padStart(2, "0")} ${en ? (am ? "AM" : "PM") : (am ? "ص" : "م")}`;
  const months = en ? MONTHS_EN : MONTHS_AR;
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()} · ${t}`;
}

function relTime(iso: string, en: boolean): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const diff = (d.getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat(en ? "en" : "ar", { numeric: "auto" });
  if (abs < 60) return en ? "now" : "الآن";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 2592000) return rtf.format(Math.round(diff / 86400), "day");
  if (abs < 31536000) return rtf.format(Math.round(diff / 2592000), "month");
  return rtf.format(Math.round(diff / 31536000), "year");
}

const uniq = (a: string[]) => [...new Set(a.filter(Boolean))];

const I = {
  search: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>,
  filter: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" /></svg>,
  sort: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5h10M11 9h7M11 13h4M3 17l3 3 3-3M6 20V4" /></svg>,
  reset: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>,
  mail: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>,
  chats: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>,
  inbox: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></svg>,
  phone: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2 4.2 2 2 0 0 1 4 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.8 2z" /></svg>,
  copy: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>,
  check: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>,
  wa: <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.5 15.3L2 22l4.8-1.5A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-1.7-.1-.4-.1-.9-.3-1.6-.6-2.7-1.2-4.5-4-4.6-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 .9-2.2c.2-.2.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.1.1.3 0 .5l-.4.5-.3.3c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.6-.1l.7-.9c.2-.2.4-.2.6-.1l1.8.9c.2.1.4.2.5.3.1.2.1.7-.1 1.1z" /></svg>,
  trash: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>,
  pin: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 12-9 12s-9-5-9-12a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>,
  tag: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.6 13.4 12 22l-9-9V3h10z" /><circle cx="7.5" cy="7.5" r="1.5" /></svg>,
  msg: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>,
};

export default function ContactMessagesView({
  items,
  label,
  onDelete,
  canDel = true,
  busy,
  kind = "contact",
  canHandle = false,
  onPatch,
}: {
  items: CmsItem[];
  label: string;
  onDelete: (id: number) => Promise<void>;
  canDel?: boolean;
  busy: number | null;
  kind?: "contact" | "complaint";
  canHandle?: boolean;
  onPatch?: (id: number, patch: Partial<CmsItem>) => void;
}) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const t = (ar: string, e: string) => (en ? e : ar);
  const isComplaint = kind === "complaint";
  const READ_KEY = READ_KEY_BASE + kind;
  const me = useCmsUser();

  const v = (it: CmsItem, k: string) => { const x = it[k]; return x === null || x === undefined ? "" : String(x); };

  const [query, setQuery] = useState("");
  const [branch, setBranch] = useState("");
  const [mtype, setMtype] = useState("");
  const [range, setRange] = useState("");
  const [sort, setSort] = useState("newest");
  const [status, setStatus] = useState("");
  const [owner, setOwner] = useState("");
  const [category, setCategory] = useState("");
  const [visible, setVisible] = useState(10);
  const [selId, setSelId] = useState<number | null>(items[0]?.id ?? null);
  const [copied, setCopied] = useState(false);

  // الرسائل المقروءة (محليًا) — للترتيب حسب مقروء/غير مقروء
  const [readIds, setReadIds] = useState<Set<number>>(new Set());
  useEffect(() => { try { setReadIds(new Set(JSON.parse(localStorage.getItem(READ_KEY) || "[]"))); } catch {} }, []);
  useEffect(() => {
    if (selId == null) return;
    setReadIds((prev) => {
      if (prev.has(selId)) return prev;
      const n = new Set(prev); n.add(selId);
      try { localStorage.setItem(READ_KEY, JSON.stringify([...n])); } catch {}
      return n;
    });
  }, [selId]);

  const branchOpts = useMemo(() => [{ value: "", label: t("كل الفروع", "All branches") }, ...branchFilterOptions(items.map((it) => v(it, "branch")), en)], [items, en]);
  const sortOpts = [
    { value: "newest", label: t("الأحدث أولاً", "Newest first") },
    { value: "oldest", label: t("الأقدم أولاً", "Oldest first") },
    { value: "unread", label: t("غير المقروء أولاً", "Unread first") },
    { value: "read", label: t("المقروء أولاً", "Read first") },
    { value: "alpha", label: t("أبجديًا (بالاسم)", "Alphabetical (name)") },
  ];
  const typeOpts = useMemo(() => [{ value: "", label: t("كل الأنواع", "All types") }, ...uniq(items.map((it) => v(it, "type"))).map((ty) => ({ value: ty, label: messageTypeLabel(ty, en) }))], [items, en]);
  const statusOpts = [
    { value: "", label: t("كل الحالات", "All statuses") },
    { value: "new", label: t("جديد", "New") },
    { value: "in_progress", label: t("قيد المعالجة", "In progress") },
    { value: "closed", label: t("مغلق", "Closed") },
  ];
  const ownerOpts = [
    { value: "", label: t("كل الموظفين", "All staff") },
    { value: "mine", label: t("المسندة لي", "Assigned to me") },
    { value: "none", label: t("غير مسندة", "Unassigned") },
  ];
  const categoryOpts = [{ value: "", label: t("كل التصنيفات", "All categories") }, { value: "__none", label: t("غير مصنّفة", "Unclassified") }, ...Object.keys(CATEGORY_LABELS).map((c) => ({ value: c, label: categoryLabel(c, en) }))];
  const rangeOpts = [
    { value: "", label: t("كل الوقت", "All time") },
    { value: "today", label: t("اليوم", "Today") },
    { value: "7", label: t("آخر ٧ أيام", "Last 7 days") },
    { value: "30", label: t("آخر ٣٠ يوم", "Last 30 days") },
  ];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = new Date();
    return items.filter((it) => {
      if (q && !`${v(it, "name")} ${v(it, "message")} ${v(it, "phone")} ${v(it, "ref")}`.toLowerCase().includes(q)) return false;
      if (branch && branchKey(v(it, "branch")) !== branch) return false;
      if (mtype && v(it, "type") !== mtype) return false;
      if (status && (v(it, "status") || "new") !== status) return false;
      if (owner === "mine" && v(it, "assigned_name") !== (me?.name || "")) return false;
      if (owner === "none" && v(it, "assigned_to")) return false;
      if (category === "__none" && v(it, "category")) return false;
      if (category && category !== "__none" && v(it, "category") !== category) return false;
      if (range) {
        const c = new Date(v(it, "created_at"));
        if (isNaN(c.getTime())) return false;
        if (range === "today") {
          if (c.getFullYear() !== now.getFullYear() || c.getMonth() !== now.getMonth() || c.getDate() !== now.getDate()) return false;
        } else if ((now.getTime() - c.getTime()) / 86400000 > Number(range)) return false;
      }
      return true;
    });
  }, [items, query, branch, mtype, range, status, owner, category, me]);

  // عدّادات حسب حالة المتابعة (من نظام التذاكر)
  const counts = useMemo(() => {
    const c = { total: items.length, new: 0, in_progress: 0, closed: 0 };
    for (const it of items) {
      const st = (v(it, "status") || "new") as "new" | "in_progress" | "closed";
      if (st in c) c[st]++;
    }
    return c;
  }, [items]);

  // ترتيب النتائج حسب اختيار الأدمن
  const sorted = useMemo(() => {
    const arr = [...filtered];
    const time = (it: CmsItem) => { const d = new Date(v(it, "created_at")).getTime(); return isNaN(d) ? 0 : d; };
    switch (sort) {
      case "oldest": arr.sort((a, b) => time(a) - time(b)); break;
      case "alpha": arr.sort((a, b) => v(a, "name").localeCompare(v(b, "name"), en ? "en" : "ar")); break;
      case "unread": arr.sort((a, b) => (readIds.has(a.id) ? 1 : 0) - (readIds.has(b.id) ? 1 : 0) || time(b) - time(a)); break;
      case "read": arr.sort((a, b) => (readIds.has(b.id) ? 1 : 0) - (readIds.has(a.id) ? 1 : 0) || time(b) - time(a)); break;
      default: arr.sort((a, b) => time(b) - time(a)); // newest
    }
    return arr;
  }, [filtered, sort, readIds, en]);

  const selected = sorted.find((it) => it.id === selId) || sorted[0] || null;
  const reset = () => { setQuery(""); setBranch(""); setMtype(""); setRange(""); setSort("newest"); setStatus(""); setOwner(""); setCategory(""); };
  const patchFromTicket = (tk: Ticket) => onPatch?.(tk.id, { status: tk.status, assigned_to: tk.assigned_to, assigned_name: tk.assigned_name, closed_at: tk.closed_at, category: tk.category ?? (selected ? selected["category"] : undefined) } as Partial<CmsItem>);
  const copyPhone = (phone: string) => navigator.clipboard?.writeText(phone).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  const removeSelected = async () => { if (!selected || !confirm(t("حذف هذه الرسالة نهائياً؟", "Delete this message permanently?"))) return; await onDelete(selected.id); setSelId(null); };

  return (
    <div className="space-y-5">
      {/* رأس الصفحة */}
      <div>
        <Link href="/cms" className="text-xs font-semibold text-[#0F6C73] hover:text-[#1FA6A8]">← {t("لوحة التحكّم", "Dashboard")}</Link>
        <h1 className="mt-1 text-2xl font-extrabold text-ink">{label}</h1>
        <p className="mt-1 text-sm text-ink-soft">{isComplaint
          ? t("كل شكوى لها رقم مرجعي وتصنيف وحالة وموظف مسؤول، مع سجل كامل للردود والمتابعة.", "Every complaint has a reference number, category, status and an assigned employee, with a full log of replies and follow-up.")
          : t("كل رسالة لها رقم مرجعي وحالة وموظف مسؤول — ردّ وتابع من هنا مباشرة.", "Every message has a reference number, status and an assigned employee — reply and follow up right here.")}</p>
      </div>

      {/* عدّادات — قابلة للضغط للفلترة السريعة */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCounter icon={I.inbox} value={counts.total} label={isComplaint ? t("إجمالي الشكاوى", "Total complaints") : t("إجمالي الرسائل", "Total messages")} active={status === ""} onClick={() => setStatus("")} hint={t("عرض الكل", "Show all")} />
        <StatCounter icon={I.mail} value={counts.new} label={t("جديدة", "New")} active={status === "new"} onClick={() => setStatus("new")} hint={t("فلترة", "Filter")} />
        <StatCounter icon={I.chats} value={counts.in_progress} label={t("قيد المعالجة", "In progress")} active={status === "in_progress"} onClick={() => setStatus("in_progress")} hint={t("فلترة", "Filter")} />
        <StatCounter icon={I.check} value={counts.closed} label={t("مغلقة", "Closed")} active={status === "closed"} onClick={() => setStatus("closed")} hint={t("فلترة", "Filter")} />
      </div>

      {/* شريط الفلاتر والترتيب */}
      <div className="rounded-2xl border border-line bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* بحث فوري + زر عدسة قابل للضغط */}
          <div className="relative min-w-[220px] flex-1">
            <input id="contact-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("ابحث بالاسم أو الجوال أو الرقم المرجعي…", "Search by name, phone or reference…")} className="w-full rounded-xl border border-line bg-surface/60 py-2.5 pe-12 ps-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-soft focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/20" />
            <button type="button" onClick={() => { const el = document.getElementById("contact-search"); el?.focus(); }} aria-label={t("بحث", "Search")} title={t("بحث", "Search")} className="absolute inset-y-1 end-1 flex w-10 items-center justify-center rounded-lg bg-[#1FA6A8] text-white transition-colors hover:bg-[#0F6C73]">{I.search}</button>
          </div>
          {/* الفلاتر ظاهرة دائمًا */}
          <div className="w-[150px]"><CustomSelect value={range} onChange={setRange} options={rangeOpts} placeholder={t("كل الوقت", "All time")} /></div>
          <div className="w-[150px]"><CustomSelect value={status} onChange={setStatus} options={statusOpts} placeholder={t("كل الحالات", "All statuses")} /></div>
          <div className="w-[150px]"><CustomSelect value={owner} onChange={setOwner} options={ownerOpts} placeholder={t("كل الموظفين", "All staff")} /></div>
          {isComplaint
            ? <div className="w-[190px]"><CustomSelect value={category} onChange={setCategory} options={categoryOpts} placeholder={t("كل التصنيفات", "All categories")} /></div>
            : <div className="w-[160px]"><CustomSelect value={mtype} onChange={setMtype} options={typeOpts} placeholder={t("كل الأنواع", "All types")} /></div>}
          <div className="w-[180px]"><CustomSelect value={branch} onChange={setBranch} options={branchOpts} placeholder={t("كل الفروع", "All branches")} /></div>
          {/* ترتيب */}
          <div className="flex items-center gap-1.5">
            <span className="text-ink-soft">{I.sort}</span>
            <div className="w-[170px]"><CustomSelect value={sort} onChange={setSort} options={sortOpts} placeholder={t("ترتيب", "Sort")} /></div>
          </div>
          <button onClick={reset} className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs font-bold text-ink-soft transition-colors hover:bg-surface">{I.reset} {t("إعادة تعيين", "Reset")}</button>
        </div>
      </div>

      {/* العرض المقسوم */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
        {/* قائمة الرسائل (يسار على الديسكتوب، وأول عنصر على الموبايل) */}
        {/* على الديسكتوب: القائمة ثابتة جنب التفاصيل وبارتفاع الشاشة (بدل ما تتمطّ لطول التفاصيل وتسيب فراغ أبيض تحتها) */}
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm lg:sticky lg:top-[84px] lg:order-2 lg:flex lg:max-h-[calc(100vh-100px)] lg:flex-col lg:self-start">
          <div className="shrink-0 border-b border-line px-4 py-3 text-sm font-extrabold text-ink">{isComplaint ? t("الشكاوى", "Complaints") : t("الرسائل", "Messages")} ({sorted.length})</div>
          {sorted.length === 0 ? (
            <p className="p-8 text-center text-sm text-ink-soft">{t("لا توجد رسائل مطابقة.", "No matching messages.")}</p>
          ) : (
            <div className="max-h-[64vh] overflow-auto lg:max-h-none lg:min-h-0 lg:flex-1">
              {sorted.slice(0, visible).map((it) => {
                const active = selected?.id === it.id;
                const unread = !readIds.has(it.id);
                const name = v(it, "name") || `#${it.id}`;
                return (
                  <button
                    key={it.id}
                    onClick={() => setSelId(it.id)}
                    className={`flex w-full items-start gap-3 border-b border-line px-4 py-3 text-start transition-colors ${active ? "border-s-[3px] border-s-[#1FA6A8] bg-[#1FA6A8]/8" : "border-s-[3px] border-s-transparent hover:bg-surface/60"}`}
                  >
                    <span className="relative shrink-0">
                      <span className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-extrabold ${active ? "bg-[#1FA6A8] text-white" : "bg-[#1FA6A8]/12 text-[#0F6C73]"}`}>{name.charAt(0)}</span>
                      {unread && <span className="absolute -end-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#1FA6A8]" title={t("غير مقروء", "Unread")} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-bold text-ink">{name}</p>
                        <span className="shrink-0 text-[10px] text-ink-soft">{relTime(v(it, "created_at"), en)}</span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-ink-soft">{v(it, "message") || "—"}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {v(it, "ref") && <span dir="ltr" className="font-mono text-[10px] font-bold text-[#0F6C73]">{v(it, "ref")}</span>}
                        <StatusPill kind={kind} status={v(it, "status") || "new"} small />
                        {v(it, "assigned_name") && <span className="truncate text-[10px] text-ink-soft">· {v(it, "assigned_name")}</span>}
                      </div>
                    </div>
                  </button>
                );
              })}
              {visible < sorted.length && (
                <button onClick={() => setVisible((n) => n + 10)} className="flex w-full items-center justify-center gap-1.5 py-3 text-xs font-bold text-[#0F6C73] transition-colors hover:bg-surface">{t("عرض المزيد", "Show more")} <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" d="M6 9l6 6 6-6" /></svg></button>
              )}
            </div>
          )}
        </div>

        {/* تفاصيل الرسالة (يمين على الديسكتوب) */}
        <div className="rounded-2xl border border-line bg-white p-5 shadow-sm lg:order-1">
          {!selected ? (
            <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center text-ink-soft">
              <span className="mb-2 text-[#1FA6A8]/40">{I.inbox}</span>
              {t("اختر رسالة من القائمة لعرض تفاصيلها.", "Select a message from the list to view its details.")}
            </div>
          ) : (() => {
            const name = v(selected, "name") || `#${selected.id}`;
            const phone = v(selected, "phone");
            const email = v(selected, "email");
            const wa = phone.replace(/[^\d]/g, "");
            return (
              <div className="space-y-4">
                {/* رأس */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1FA6A8]/12 text-lg font-extrabold text-[#0F6C73]">{name.charAt(0)}</span>
                    <div>
                      <p className="text-lg font-extrabold text-ink">{name}</p>
                      <p className="mt-0.5 text-xs text-ink-soft">{v(selected, "ref") && <span dir="ltr" className="font-mono font-bold text-[#0F6C73]">{v(selected, "ref")}</span>}{v(selected, "ref") ? " · " : ""}{stamp(v(selected, "created_at"), en)}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90">{I.wa} {t("واتساب", "WhatsApp")}</a>}
                    {phone && <button onClick={() => copyPhone(phone)} className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-bold text-[#0F6C73] transition-colors hover:bg-surface">{copied ? I.check : I.copy}{copied ? t("تم النسخ", "Copied") : t("نسخ الرقم", "Copy number")}</button>}
                    {canDel && <button onClick={removeSelected} disabled={busy === selected.id} className="inline-flex items-center gap-1.5 rounded-xl bg-red-50 px-3.5 py-2 text-xs font-bold text-red-600 transition-colors hover:bg-red-600 hover:text-white disabled:opacity-50">{I.trash}{busy === selected.id ? "…" : t("حذف", "Delete")}</button>}
                  </div>
                </div>

                {/* بطاقات المعلومات */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <InfoCard icon={I.phone} label={t("الجوال", "Mobile")} value={phone || "—"} ltr />
                  <InfoCard icon={I.pin} label={t("الفرع", "Branch")} value={branchDisplay(v(selected, "branch"), en) || "—"} />
                  {isComplaint
                    ? <InfoCard icon={I.tag} label={t("تصنيف الشكوى", "Category")} value={categoryLabel(v(selected, "category"), en)} />
                    : <InfoCard icon={I.tag} label={t("نوع الرسالة", "Message type")} value={messageTypeLabel(v(selected, "type"), en) || "—"} />}
                </div>
                {email && <InfoCard icon={I.mail} label={t("البريد", "Email")} value={email} ltr />}

                {/* الرسالة */}
                <div className="rounded-xl border border-line bg-surface/40 p-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-ink-soft"><span className="text-[#1FA6A8]">{I.msg}</span> {t("الرسالة", "Message")}</p>
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">{v(selected, "message") || "—"}</p>
                </div>

                {/* المتابعة: الحالة، الإسناد، الرد، السجل */}
                <TicketPanel key={`${kind}-${selected.id}`} kind={kind} id={selected.id} canHandle={canHandle} onChange={patchFromTicket} customerName={name} />
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}

function InfoCard({ icon, label, value, ltr }: { icon: React.ReactNode; label: string; value: string; ltr?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-surface/40 p-3 text-center">
      <span className="mx-auto mb-1 flex h-8 w-8 items-center justify-center rounded-lg bg-[#1FA6A8]/10 text-[#1FA6A8]">{icon}</span>
      <p className="text-[11px] font-semibold text-ink-soft">{label}</p>
      <p className="mt-0.5 break-words text-sm font-bold text-ink" dir={ltr ? "ltr" : undefined}>{value}</p>
    </div>
  );
}
