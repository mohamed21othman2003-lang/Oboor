"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import CustomSelect from "@/components/ui/Select";
import { type CmsItem } from "@/lib/cms/api";
import { useCmsLang } from "@/lib/cms/i18n";
import { branchDisplay, branchFilterOptions, branchKey, branchShort } from "@/lib/branchesData";
import StatCounter from "@/components/cms/StatCounter";
import StatChips from "@/components/cms/StatChips";
import FilterBar from "@/components/cms/FilterBar";
import TicketPanel, { StatusPill } from "@/components/cms/TicketPanel";
import { categoryLabel, CATEGORY_LABELS, itemFromRefParam, messageTypeLabel, ticketAction, type Ticket } from "@/lib/cms/tickets";
import { useCmsUser } from "@/lib/cms/perms";
import { toLatinDigits, waNumber } from "@/lib/validate";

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
const isArchived = (it: CmsItem) => !!it["archived_at"]; // مؤرشف = مخفي من القائمة الحالية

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
  more: <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>,
  archive: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="5" rx="1" /><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9M10 13h4" /></svg>,
  unarchive: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="5" rx="1" /><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9M12 17v-5M9.5 14.5 12 12l2.5 2.5" /></svg>,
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
  // ?ref=CMP-00003 (رابط إيميل التنبيه) يفتح هذا الطلب مباشرة — حتى لو كان مؤرشفًا
  const [deep] = useState(() => itemFromRefParam(items));
  const [selId, setSelId] = useState<number | null>(deep?.id ?? items[0]?.id ?? null);
  const [copied, setCopied] = useState(false);
  // الأرشفة: المؤرشف يختفي من القائمة الافتراضية ويظهر من «فلاتر إضافية ← المؤرشفة»
  const [archived, setArchived] = useState(deep && isArchived(deep) ? "archived" : "");
  const [moreOpen, setMoreOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [panelRev, setPanelRev] = useState(0);

  // الرسائل المقروءة (محليًا) — للترتيب حسب مقروء/غير مقروء
  const [readIds, setReadIds] = useState<Set<number>>(new Set());
  // على الجوال التفاصيل أسفل القائمة: ننزل لها مباشرة عند فتح طلب برابط مباشر
  useEffect(() => {
    if (!deep || window.innerWidth >= 1024) return;
    const id = setTimeout(() => {
      const el = document.getElementById("ticket-detail");
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80 }); // أسفل الشريط العلوي الثابت
    }, 300);
    return () => clearTimeout(id);
  }, [deep]);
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
  const archivedOpts = [
    { value: "", label: t("الحالية فقط", "Current only") },
    { value: "archived", label: t("المؤرشفة فقط", "Archived only") },
  ];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = new Date();
    return items.filter((it) => {
      if (isArchived(it) !== (archived === "archived")) return false;
      if (q && !`${v(it, "name")} ${v(it, "message")} ${toLatinDigits(v(it, "phone"))} ${v(it, "ref")}`.toLowerCase().includes(toLatinDigits(q))) return false;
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
  }, [items, query, branch, mtype, range, status, owner, category, me, archived]);

  // عدّادات حسب حالة المتابعة (من نظام التذاكر)
  const counts = useMemo(() => {
    const live = items.filter((it) => !isArchived(it));
    const c = { total: live.length, new: 0, in_progress: 0, closed: 0 };
    for (const it of live) {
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
  const reset = () => { setQuery(""); setBranch(""); setMtype(""); setRange(""); setSort("newest"); setStatus(""); setOwner(""); setCategory(""); setArchived(""); };
  const extraCount = [range, isComplaint ? category : mtype, archived].filter(Boolean).length;
  const activeCount = [branch, owner, sort !== "newest" ? sort : ""].filter(Boolean).length + extraCount;
  // أرشفة/استرجاع من قائمة «⋮» (بدل الحذف — التذكرة تبقى سجلًا)
  const toggleArchive = async () => {
    if (!selected) return;
    setMoreOpen(false);
    const toArchive = !isArchived(selected);
    if (toArchive && !confirm(t("أرشفة هذه الرسالة؟ ستختفي من القائمة الحالية وتبقى محفوظة في «المؤرشفة».", "Archive this message? It leaves the current list and stays saved under “Archived”."))) return;
    setArchiving(true);
    try {
      const tk = await ticketAction(kind, selected.id, { action: toArchive ? "archive" : "unarchive" });
      onPatch?.(tk.id, { archived_at: tk.archived_at ?? null } as Partial<CmsItem>);
      setPanelRev((n) => n + 1);
    } catch (e) {
      alert(e instanceof Error ? e.message : t("تعذّر الحفظ.", "Could not save."));
    } finally {
      setArchiving(false);
    }
  };
  const patchFromTicket = (tk: Ticket) => onPatch?.(tk.id, { status: tk.status, assigned_to: tk.assigned_to, assigned_name: tk.assigned_name, closed_at: tk.closed_at, category: tk.category ?? (selected ? selected["category"] : undefined) } as Partial<CmsItem>);
  const copyPhone = (phone: string) => navigator.clipboard?.writeText(phone).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  const removeSelected = async () => { setMoreOpen(false); if (!selected || !confirm(t("حذف هذه الرسالة نهائياً؟ لا يمكن التراجع، والأرشفة تكفي في أغلب الحالات.", "Delete this message permanently? This can't be undone — archiving is usually enough."))) return; await onDelete(selected.id); setSelId(null); };

  return (
    <div className="space-y-5">
      {/* رأس الصفحة */}
      <div>
        <Link href="/cms" className="text-xs font-semibold text-[#0F6C73] hover:text-[#1FA6A8]">← {t("لوحة التحكّم", "Dashboard")}</Link>
        <h1 className="mt-1 text-2xl font-extrabold text-ink">{label}</h1>
        <p className="mt-1 hidden text-sm text-ink-soft md:block">{isComplaint
          ? t("كل شكوى لها رقم مرجعي وتصنيف وحالة وموظف مسؤول، مع سجل كامل للردود والمتابعة.", "Every complaint has a reference number, category, status and an assigned employee, with a full log of replies and follow-up.")
          : t("كل رسالة لها رقم مرجعي وحالة وموظف مسؤول — ردّ وتابع من هنا مباشرة.", "Every message has a reference number, status and an assigned employee — reply and follow up right here.")}</p>
      </div>

      {/* عدّادات — قابلة للضغط للفلترة السريعة (الجوال: شرائح أفقية) */}
      <div className="hidden grid-cols-2 gap-3 md:grid lg:grid-cols-4">
        <StatCounter icon={I.inbox} value={counts.total} label={isComplaint ? t("إجمالي الشكاوى", "Total complaints") : t("إجمالي الرسائل", "Total messages")} active={status === ""} onClick={() => setStatus("")} hint={t("عرض الكل", "Show all")} />
        <StatCounter icon={I.mail} value={counts.new} label={t("جديدة", "New")} active={status === "new"} onClick={() => setStatus("new")} />
        <StatCounter icon={I.chats} value={counts.in_progress} label={t("قيد المعالجة", "In progress")} active={status === "in_progress"} onClick={() => setStatus("in_progress")} />
        <StatCounter icon={I.check} value={counts.closed} label={t("مغلقة", "Closed")} active={status === "closed"} onClick={() => setStatus("closed")} />
      </div>
      <StatChips items={[
        { key: "all", label: t("الكل", "All"), value: counts.total, active: status === "", onClick: () => setStatus("") },
        { key: "new", label: t("جديدة", "New"), value: counts.new, active: status === "new", onClick: () => setStatus("new") },
        { key: "in_progress", label: t("قيد المعالجة", "In progress"), value: counts.in_progress, active: status === "in_progress", onClick: () => setStatus("in_progress") },
        { key: "closed", label: t("مغلقة", "Closed"), value: counts.closed, active: status === "closed", onClick: () => setStatus("closed") },
      ]} />

      {/* شريط الفلاتر: صف واحد + «فلاتر إضافية» (الحالات تؤديها البطاقات) */}
      <FilterBar
        searchId="contact-search"
        query={query}
        onQuery={setQuery}
        placeholder={t("ابحث بالاسم أو الجوال أو الرقم المرجعي…", "Search by name, phone or reference…")}
        primary={[
          { key: "owner", label: t("الموظف المسؤول", "Assigned to"), width: "w-[150px]", node: <CustomSelect value={owner} onChange={setOwner} options={ownerOpts} placeholder={t("كل الموظفين", "All staff")} /> },
          { key: "branch", label: t("الفرع", "Branch"), width: "w-[180px]", node: <CustomSelect value={branch} onChange={setBranch} options={branchOpts} placeholder={t("كل الفروع", "All branches")} searchable searchPlaceholder={t("ابحث عن فرع…", "Search branches…")} /> },
          { key: "sort", label: t("الترتيب", "Sort"), width: "w-[180px]", node: <CustomSelect value={sort} onChange={setSort} options={sortOpts} placeholder={t("ترتيب", "Sort")} icon={I.sort} /> },
        ]}
        extra={[
          { key: "range", label: t("الوقت", "Time"), node: <CustomSelect value={range} onChange={setRange} options={rangeOpts} placeholder={t("كل الوقت", "All time")} /> },
          isComplaint
            ? { key: "category", label: t("التصنيف", "Category"), node: <CustomSelect value={category} onChange={setCategory} options={categoryOpts} placeholder={t("كل التصنيفات", "All categories")} /> }
            : { key: "type", label: t("نوع الرسالة", "Message type"), node: <CustomSelect value={mtype} onChange={setMtype} options={typeOpts} placeholder={t("كل الأنواع", "All types")} /> },
          { key: "archived", label: t("الأرشيف", "Archive"), node: <CustomSelect value={archived} onChange={setArchived} options={archivedOpts} placeholder={t("الحالية فقط", "Current only")} /> },
        ]}
        extraCount={extraCount}
        activeCount={activeCount}
        onReset={reset}
      />

      {/* العرض المقسوم */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
        {/* قائمة الرسائل (يسار على الديسكتوب، وأول عنصر على الموبايل) */}
        {/* على الديسكتوب: القائمة ثابتة جنب التفاصيل وبارتفاع الشاشة (بدل ما تتمطّ لطول التفاصيل وتسيب فراغ أبيض تحتها) */}
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm lg:sticky lg:top-[84px] lg:order-2 lg:flex lg:max-h-[calc(100vh-100px)] lg:flex-col lg:self-start">
          <div className="shrink-0 border-b border-line px-4 py-3 text-sm font-extrabold text-ink">{archived ? t("المؤرشفة", "Archived") : isComplaint ? t("الشكاوى", "Complaints") : t("الرسائل", "Messages")} ({sorted.length})</div>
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
        <div id="ticket-detail" className="rounded-2xl border border-line bg-white p-5 shadow-sm lg:order-1">
          {!selected ? (
            <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center text-ink-soft">
              <span className="mb-2 text-[#1FA6A8]/40">{I.inbox}</span>
              {t("اختر رسالة من القائمة لعرض تفاصيلها.", "Select a message from the list to view its details.")}
            </div>
          ) : (() => {
            const name = v(selected, "name") || `#${selected.id}`;
            const phone = v(selected, "phone");
            const email = v(selected, "email");
            const wa = waNumber(phone);
            const isArch = isArchived(selected);
            const branchFull = branchDisplay(v(selected, "branch"), en);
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
                    {phone && <button onClick={() => copyPhone(toLatinDigits(phone))} className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-bold text-[#0F6C73] transition-colors hover:bg-surface">{copied ? I.check : I.copy}{copied ? t("تم النسخ", "Copied") : t("نسخ الرقم", "Copy number")}</button>}
                    {(canHandle || canDel) && (
                      <div className="relative">
                        <button onClick={() => setMoreOpen((o) => !o)} aria-expanded={moreOpen} className="flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-line bg-white text-ink transition-colors hover:bg-surface" title={t("المزيد", "More")} aria-label={t("المزيد", "More")}>{I.more}</button>
                        {moreOpen && (
                          <>
                            <div className="fixed inset-0 z-20" onClick={() => setMoreOpen(false)} />
                            <div className="absolute end-0 z-30 mt-1 w-48 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-xl">
                              {canHandle && <button onClick={toggleArchive} disabled={archiving} className="flex w-full items-center gap-2 px-3 py-2 text-start text-xs font-semibold text-ink transition-colors hover:bg-surface disabled:opacity-50">{isArch ? I.unarchive : I.archive}{archiving ? "…" : isArch ? t("إلغاء الأرشفة", "Restore from archive") : t("أرشفة", "Archive")}</button>}
                              {canDel && <button onClick={removeSelected} disabled={busy === selected.id} className="flex w-full items-center gap-2 border-t border-line px-3 py-2 text-start text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50">{I.trash}{busy === selected.id ? "…" : t("حذف نهائي", "Delete permanently")}</button>}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {isArch && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-700 ring-1 ring-slate-200">
                    <span className="inline-flex items-center gap-1.5 font-semibold">{I.archive}{t("هذه الرسالة مؤرشفة — محفوظة بكامل سجلها ولا تظهر في القائمة الحالية.", "This message is archived — kept with its full log, hidden from the current list.")}</span>
                    {canHandle && <button onClick={toggleArchive} disabled={archiving} className="font-bold text-[#0F6C73] hover:underline disabled:opacity-50">{t("إلغاء الأرشفة", "Restore")}</button>}
                  </div>
                )}

                {/* معلومات مختصرة في سطر واحد */}
                <div className="flex flex-wrap items-center gap-2">
                  <InfoChip icon={I.phone} label={t("الجوال", "Mobile")} value={toLatinDigits(phone) || "—"} ltr />
                  <InfoChip icon={I.pin} label={t("الفرع", "Branch")} value={branchShort(v(selected, "branch"), en) || "—"} title={branchFull} />
                  {isComplaint
                    ? <InfoChip icon={I.tag} label={t("التصنيف", "Category")} value={categoryLabel(v(selected, "category"), en)} />
                    : <InfoChip icon={I.tag} label={t("نوع الرسالة", "Message type")} value={messageTypeLabel(v(selected, "type"), en) || "—"} />}
                  {email && <InfoChip icon={I.mail} label={t("البريد", "Email")} value={email} ltr />}
                </div>

                {/* الرسالة */}
                <div className="rounded-xl border border-line bg-surface/40 p-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-ink-soft"><span className="text-[#1FA6A8]">{I.msg}</span> {t("الرسالة", "Message")}</p>
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">{v(selected, "message") || "—"}</p>
                </div>

                {/* المتابعة: الحالة، الإسناد، الرد، السجل */}
                <TicketPanel key={`${kind}-${selected.id}-${panelRev}`} kind={kind} id={selected.id} canHandle={canHandle} onChange={patchFromTicket} customerName={name} />
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}

function InfoChip({ icon, label, value, ltr, title }: { icon: React.ReactNode; label: string; value: string; ltr?: boolean; title?: string }) {
  return (
    <span title={title} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface/40 px-3 py-1.5 text-xs">
      <span className="shrink-0 text-[#1FA6A8]">{icon}</span>
      <span className="shrink-0 text-ink-soft">{label}:</span>
      <b className="min-w-0 truncate text-ink" dir={ltr ? "ltr" : undefined}>{value}</b>
    </span>
  );
}
