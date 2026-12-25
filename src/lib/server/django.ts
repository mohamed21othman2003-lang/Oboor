// جسر اختياري لإرسال الطلبات إلى باك إند Django.
// لو DJANGO_API_URL متوفّر → نوجّه الطلب لـ Django (مصدر الحقيقة + Django Admin).
// لو مش متوفّر → الكود الأصلي يخزّن في Supabase مباشرة (fallback).

import { draftMode, cookies } from "next/headers";

export const DJANGO_API_URL = process.env.DJANGO_API_URL;

// في وضع المعاينة فقط: يرجّع باراميتر ?preview=type:id من كوكي المعاينة.
// خارج وضع المعاينة (الزوّار العاديون) يرجّع فارغاً والصفحات تبقى ثابتة/مُخزّنة (ISR).
async function previewParam(): Promise<string> {
  try {
    const { isEnabled } = await draftMode();
    if (!isEnabled) return "";
    const ref = (await cookies()).get("oboor_preview")?.value;
    return ref ? `?preview=${encodeURIComponent(ref)}` : "";
  } catch {
    return "";
  }
}

// نتيجة توجيه الطلب لـ Django:
//  "ok"        → نجح الحفظ (2xx)
//  "duplicate" → طلب مكرّر رفضه الباك إند (409) — لا نُخزّن نسخة ثانية
//  "failed"    → باك إند غير مفعّل/معطّل/بطيء أو رد غير متوقّع → يسقط لتخزين احتياطي فلا يضيع
export type ForwardOutcome = "ok" | "duplicate" | "failed";

// أي فشل توجيه يعني أن الطلب لن يظهر في الـCMS (مصدر الحقيقة)، فلا يصحّ أن يمرّ بصمت:
// نسجّله في لوج الخادم مع سبب الرفض حتى يُكتشف فورًا بدل أن يُبتلع.
// جسم الخطأ من Django يحتوي أسماء الحقول ورسائل التحقق فقط — لا بيانات شخصية.
async function logForwardFailure(path: string, res: Response) {
  let detail = "";
  try { detail = (await res.text()).slice(0, 300); } catch { /* تجاهل */ }
  console.error(`[forward:${path}] رفض الباك إند الطلب — HTTP ${res.status} ${detail}`);
}

// توجيه الطلب لـ Django بدون رمي استثناء، حتى يقرّر مسار الاستدعاء ماذا يفعل
// حسب النتيجة (نجاح / تكرار / فشل يستوجب التخزين الاحتياطي).
export async function forwardJson(path: string, payload: Record<string, unknown>): Promise<ForwardOutcome | "invalid"> {
  return (await forwardJsonData(path, payload)).outcome;
}

// نفس forwardJson لكن يرجّع كمان جسم الرد (مثل الرقم المرجعي ref ورمز المشاركة)،
// و"invalid" لو Django رفض البيانات (400) مع رسائل التحقق — عشان نعرضها للزائر بدل التخزين الاحتياطي.
export type ForwardResult = { outcome: ForwardOutcome | "invalid"; data: Record<string, unknown> };
export async function forwardJsonData(path: string, payload: Record<string, unknown>): Promise<ForwardResult> {
  if (!DJANGO_API_URL) return { outcome: "failed", data: {} };
  try {
    const res = await fetch(`${DJANGO_API_URL}/${path}/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
    let data: Record<string, unknown> = {};
    try { data = (await res.clone().json()) as Record<string, unknown>; } catch { /* جسم غير JSON */ }
    if (res.ok) return { outcome: "ok", data };
    if (res.status === 409) return { outcome: "duplicate", data };
    if (res.status === 400 && data && typeof data === "object") return { outcome: "invalid", data };
    await logForwardFailure(path, res);
    return { outcome: "failed", data: {} };
  } catch (e) {
    console.error(`[forward:${path}] تعذّر الوصول للباك إند —`, e);
    return { outcome: "failed", data: {} };
  }
}

// أول رسالة تحقق من رد Django (400) كنص واحد للعرض
export function firstValidationError(data: Record<string, unknown>): string {
  for (const v of Object.values(data || {})) {
    if (Array.isArray(v) && v.length) return String(v[0]);
    if (typeof v === "string" && v) return v;
  }
  return "";
}

export async function forwardForm(path: string, form: FormData): Promise<ForwardOutcome> {
  if (!DJANGO_API_URL) return "failed";
  try {
    const res = await fetch(`${DJANGO_API_URL}/${path}/`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) return "ok";
    if (res.status === 409) return "duplicate";
    await logForwardFailure(path, res);
    return "failed";
  } catch (e) {
    console.error(`[forward:${path}] تعذّر الوصول للباك إند —`, e);
    return "failed";
  }
}

// جلب محتوى الـ CMS من Django. يرجّع null لو الجسر غير مفعّل أو فشل الطلب،
// عشان الصفحة ترجع للبيانات الثابتة (fallback) من غير ما تكسر.
export async function fetchContent<T = unknown>(path: string): Promise<T | null> {
  if (!DJANGO_API_URL) return null;
  try {
    const preview = await previewParam();
    const res = await fetch(
      `${DJANGO_API_URL}/content/${path}/${preview}`,
      preview
        ? // وضع المعاينة: لا تخزين، نريد المسودّة الطازجة في كل طلب.
          { cache: "no-store", signal: AbortSignal.timeout(8000) }
        : // محتوى يتحدّث من لوحة الإدارة → نعيد التحقق كل ٥ دقائق كحدّ أقصى،
          // مع وسم cms-content حتى يبطله الحفظ فورًا (on-demand revalidation).
          // timeout يمنع باك إند بطيء/بارد من تعليق رندر الصفحة (يسقط للبيانات الثابتة).
          { next: { revalidate: 300, tags: ["cms-content"] }, signal: AbortSignal.timeout(3500) },
    );
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

// رابط واتساب الموقع من إعدادات الـCMS (حقل whatsapp)، مع السقوط للرقم الافتراضي.
// الجلب مُخزَّن (revalidate) ومُوحَّد عبر Next fetch cache فاستدعاؤه في عدة أماكن رخيص.
export async function getWhatsAppUrl(): Promise<string> {
  const { waUrl } = await import("@/lib/site");
  const site = await fetchContent<{ whatsapp?: string }>("site");
  return waUrl(site?.whatsapp);
}

// صفّ عنصر قسم عام كما يرجع من Django (content/sections/<page>)
export type SectionRow = {
  page: string; block: string; key: string; order: number;
  icon: string; value: string; color: string;
  title_ar: string; title_en: string; text_ar: string; text_en: string;
  tagline_ar?: string; tagline_en?: string;
  data_ar: unknown; data_en: unknown;
  image?: string;
};

// يجلب عناصر أقسام صفحة معيّنة ويجمّعها حسب block. يرجّع null للسقوط للبيانات الثابتة.
// عنصر «له معنى» = فيه نص أو رقم أو صورة أو قائمة. العناصر الفارغة تمامًا
// (مثل عنصر أضافه الأدمن ولم يملأه) تُستبعد حتى لا تظهر فارغة/مكسورة على الموقع.
function meaningful(r: SectionRow): boolean {
  const txt = `${r.title_ar ?? ""}${r.title_en ?? ""}${r.text_ar ?? ""}${r.text_en ?? ""}${r.tagline_ar ?? ""}${r.tagline_en ?? ""}${r.value ?? ""}${r.image ?? ""}`.trim();
  if (txt) return true;
  return (Array.isArray(r.data_ar) && r.data_ar.length > 0) || (Array.isArray(r.data_en) && r.data_en.length > 0);
}

export async function fetchSections(page: string): Promise<Record<string, SectionRow[]> | null> {
  const rows = await fetchContent<SectionRow[]>(`sections/${page}`);
  if (!rows || !rows.length) return null;
  const grouped: Record<string, SectionRow[]> = {};
  for (const r of rows) { if (meaningful(r)) (grouped[r.block] ??= []).push(r); }
  return grouped;
}

// قائمة المناطق الحقيقية المستمدّة من الفروع (للبحث الذكي). ترجّع مصفوفة فارغة لو الباك إند غير متاح.
export async function getBranchRegions(locale: "ar" | "en" = "ar"): Promise<string[]> {
  const rows = await fetchContent<{ region_ar?: string; region_en?: string }[]>("branches");
  if (!rows || !rows.length) return [];
  const key = locale === "en" ? "region_en" : "region_ar";
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of rows) {
    const v = (r[key] || "").trim();
    if (v && !seen.has(v)) { seen.add(v); out.push(v); }
  }
  return out;
}
