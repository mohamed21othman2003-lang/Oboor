"use client";

// نظام متابعة الطلبات (تذاكر) — رسائل التواصل، الشكاوى، طلبات التسجيل، نتائج التقييم.
import { cmsFetch, type CmsItem } from "@/lib/cms/api";

export type TicketKind = "contact" | "complaint" | "admission" | "assessment";
export type Choice = { value: string; label: string };
export type StaffMember = { id: number; name: string; role: string; role_label: string; role_label_en: string };
export type Activity = {
  id: number;
  action: "status" | "assign" | "category" | "note" | "reply" | "shared" | "archive" | "unarchive";
  action_label: string;
  text: string;
  meta: Record<string, string>;
  user_name: string;
  user_role?: string; // دور منفّذ الإجراء: it | customer_service | marketing | branch | admin
  created_at: string;
};
export type Ticket = {
  kind: TicketKind;
  id: number;
  ref: string;
  status: string;
  statuses: Choice[];
  assigned_to: number | null;
  assigned_name: string;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  archived_at?: string | null;
  duration_hours: number;
  email: string;
  phone: string;
  can_email: boolean;
  staff: StaffMember[];
  activities: Activity[];
  category?: string;
  categories?: Choice[];
  shared_at?: string | null;
  shared_to?: string;
};

export function getTicket(kind: TicketKind, id: number) {
  return cmsFetch<Ticket>(`/cms/tickets/${kind}/${id}/`);
}
export function ticketAction(kind: TicketKind, id: number, body: Record<string, unknown>) {
  return cmsFetch<Ticket>(`/cms/tickets/${kind}/${id}/`, { method: "POST", body: JSON.stringify(body) });
}

// ألوان ومسمّيات الحالات (عربي/إنجليزي) — نفس قيم الباك إند
export const STATUS_META: Record<string, { ar: string; en: string; cls: string; dot: string }> = {
  new: { ar: "جديد", en: "New", cls: "bg-sky-50 text-sky-700 ring-sky-200", dot: "bg-sky-500" },
  in_progress: { ar: "قيد المعالجة", en: "In progress", cls: "bg-amber-50 text-amber-700 ring-amber-200", dot: "bg-amber-500" },
  closed: { ar: "مغلق", en: "Closed", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500" },
  contacted: { ar: "تم التواصل", en: "Contacted", cls: "bg-amber-50 text-amber-700 ring-amber-200", dot: "bg-amber-500" },
  booked: { ar: "تم حجز موعد", en: "Booked", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500" },
  not_booked: { ar: "لم يتم الحجز", en: "Not booked", cls: "bg-rose-50 text-rose-700 ring-rose-200", dot: "bg-rose-500" },
};
// متابعة التقييم: «جديد» = لم تتم المتابعة
export function statusLabel(kind: string, status: string, en: boolean): string {
  if (kind === "assessment" && status === "new") return en ? "Not followed up" : "لم تتم المتابعة";
  const m = STATUS_META[status];
  return m ? (en ? m.en : m.ar) : status || "—";
}

export const CATEGORY_LABELS: Record<string, { ar: string; en: string }> = {
  service: { ar: "جودة الخدمة المقدّمة", en: "Service quality" },
  staff: { ar: "تعامل الموظفين", en: "Staff conduct" },
  appointments: { ar: "المواعيد والانتظار", en: "Appointments & waiting" },
  fees: { ar: "الرسوم والفواتير", en: "Fees & billing" },
  facility: { ar: "المرافق والنظافة", en: "Facilities & cleanliness" },
  safety: { ar: "سلامة وحقوق المستفيد", en: "Beneficiary safety & rights" },
  other: { ar: "أخرى", en: "Other" },
};
export const categoryLabel = (v: string, en: boolean) => (v ? (en ? CATEGORY_LABELS[v]?.en : CATEGORY_LABELS[v]?.ar) || v : en ? "Unclassified" : "غير مصنّفة");

// عدد + تمييز عربي صحيح (يوم واحد · يومان · 3 أيام · 16 يومًا)
function arCount(n: number, one: string, two: string, few: string, many: string): string {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${n} ${few}`;
  return `${n} ${many}`;
}
// مدة بالساعات ⇒ نص مقروء بأرقام صحيحة (ساعات/أيام) — بدل «16.5 يوم»
export function durationText(hours: number, en: boolean): string {
  if (!isFinite(hours) || hours < 0) return "—";
  if (hours < 1) return en ? "less than an hour" : "أقل من ساعة";
  if (hours < 24) { const h = Math.floor(hours); return en ? `${h} hour${h === 1 ? "" : "s"}` : arCount(h, "ساعة واحدة", "ساعتين", "ساعات", "ساعة"); }
  const d = Math.floor(hours / 24);
  return en ? `${d} day${d === 1 ? "" : "s"}` : arCount(d, "يوم واحد", "يومين", "أيام", "يومًا");
}
// مهلة الرد على الطلب (ساعات) — الطلب المفتوح بعدها يظهر «تجاوز مهلة الرد»
export const REPLY_SLA_HOURS = 48;

// مسمّى الدور المختصر بجوار اسم الموظف في سجل المتابعة
const ROLE_SHORT: Record<string, [string, string]> = {
  admin: ["مدير النظام", "System admin"],
  it: ["تقنية المعلومات", "IT"],
  customer_service: ["خدمة العملاء", "Customer Service"],
  marketing: ["التسويق", "Marketing"],
  branch: ["حساب فرع", "Branch"],
};
export const roleShort = (role: string | undefined, en: boolean) => { const r = ROLE_SHORT[role || ""]; return r ? (en ? r[1] : r[0]) : ""; };
export function hoursBetween(a?: string | null, b?: string | null): number {
  const s = a ? new Date(a).getTime() : NaN;
  const e = b ? new Date(b).getTime() : Date.now();
  return (e - s) / 3600000;
}

// نوع رسالة التواصل: النموذج يرسل قيمة عربية ثابتة حتى من الموقع الإنجليزي — نعرضها بلغة اللوحة
const MESSAGE_TYPES: [string, string][] = [
  ["خدمة", "Service"],
  ["استفسار عن خدمة", "Service inquiry"],
  ["مقترح", "Suggestion"],
  ["حماية المستفيد", "Beneficiary Protection"],
  ["شكوى", "Complaint"],
];
export function messageTypeLabel(value: string, en: boolean): string {
  const v = (value || "").trim();
  const m = MESSAGE_TYPES.find(([ar, e]) => ar === v || e.toLowerCase() === v.toLowerCase());
  return m ? (en ? m[1] : m[0]) : value;
}

// رابط مباشر لطلب بعينه (من إيميل التنبيه): /cms/submissions/complaint?ref=CMP-00003
export function itemFromRefParam(items: CmsItem[]): CmsItem | undefined {
  if (typeof window === "undefined") return undefined;
  const ref = new URLSearchParams(window.location.search).get("ref")?.trim().toUpperCase();
  if (!ref) return undefined;
  return items.find((it) => String(it["ref"] ?? "").toUpperCase() === ref);
}
