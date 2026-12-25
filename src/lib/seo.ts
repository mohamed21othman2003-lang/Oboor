import type { Metadata } from "next";
import { headers } from "next/headers";
import { getLocale } from "@/i18n/locale";
import { fetchSections } from "@/lib/server/django";

// الصورة الموحّدة الافتراضية لبطاقات المشاركة (يمكن تمرير صورة خاصة بالصفحة)
const DEFAULT_OG_IMAGE = "/figma/home/imgImageWithFallback.jpg";
// وصف افتراضي للصفحات التي لا تمرّر وصفًا خاصًا بها
const DEFAULT_DESC =
  "مركز عبور للرعاية والتأهيل — برامج تأهيلية وخدمات عيادية متخصصة لذوي الإعاقة والأطفال ذوي الاحتياجات.";
const DEFAULT_DESC_EN =
  "Oboor Center for Care & Rehabilitation — specialized rehabilitation programs and clinical services for people with disabilities and children with special needs.";

/**
 * يبني وسوم Open Graph و Twitter الخاصة بالصفحة من عنوانها ووصفها،
 * حتى تظهر بطاقة المشاركة الصحيحة لكل صفحة على السوشيال (بدل بطاقة الرئيسية).
 *
 * ملاحظة: canonical و og:url يُضبطان مركزيًا في الـlayout حسب مسار الصفحة،
 * ونعيد ضبط og:url هنا أيضًا لأن تعريف openGraph في الصفحة يستبدل تعريف الـlayout.
 */
/**
 * عنوان الصفحة ووصفها في محركات البحث من لوحة التحكم (قسم «عنوان الصفحة في المتصفح ووصفها في جوجل»
 * داخل محتوى كل صفحة: page/seo/meta) — يرجّع null لو غير محدّد فيُستخدم النص الافتراضي.
 */
export async function cmsSeo(page: string): Promise<{ title: string; description: string } | null> {
  const [sections, locale] = await Promise.all([fetchSections(page), getLocale()]);
  const r = sections?.seo?.find((x) => x.key === "meta");
  if (!r) return null;
  const en = locale === "en";
  return { title: (en ? r.title_en : r.title_ar)?.trim() || "", description: (en ? r.text_en : r.text_ar)?.trim() || "" };
}

export async function pageMeta(
  title: string,
  description?: string,
  image?: string,
  page?: string,
): Promise<Metadata> {
  const path = (await headers()).get("x-pathname") || "/";
  const [seo, locale] = await Promise.all([page ? cmsSeo(page) : Promise.resolve(null), getLocale()]);
  if (seo?.title) title = seo.title;
  if (seo?.description) description = seo.description;
  const img = image || DEFAULT_OG_IMAGE;
  const desc = description || (locale === "en" ? DEFAULT_DESC_EN : DEFAULT_DESC);
  return {
    title,
    description: desc,
    openGraph: {
      type: "website",
      siteName: "عبور | Oboor",
      title,
      description: desc,
      url: path,
      locale: locale === "en" ? "en_US" : "ar_SA",
      images: [{ url: img, alt: locale === "en" ? "Oboor Center for Care & Rehabilitation" : "مركز عبور للرعاية والتأهيل" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      images: [img],
    },
  };
}

/** نفس pageMeta لكن يقرأ أولًا عنوان الصفحة ووصفها من لوحة التحكم (page/seo/meta). */
export function pageMetaFor(page: string, title: string, description?: string, image?: string): Promise<Metadata> {
  return pageMeta(title, description, image, page);
}
