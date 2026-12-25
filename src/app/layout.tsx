import type { Metadata } from "next";
import { cmsSeo } from "@/lib/seo";
import { headers } from "next/headers";
import { Cairo } from "next/font/google";
import "./globals.css";
import SiteChrome, { type SiteChromeData } from "@/components/SiteChrome";
import { socialLinks } from "@/lib/social";
import PreviewBanner from "@/components/PreviewBanner";
import { getLocale, dirOf } from "@/i18n/locale";
import { fetchContent, fetchSections, type SectionRow } from "@/lib/server/django";
import { NAV_LINKS, CONTACT, waUrl } from "@/lib/site";
import { getCommon } from "@/i18n/dict/common";
import GaEvents from "@/components/GaEvents";
import DeferredGA from "@/components/DeferredGA";

type SiteSettings = {
  logo_url?: string;
  email?: string;
  phone_unified?: string;
  whatsapp?: string;
  x_url?: string; instagram_url?: string; tiktok_url?: string; youtube_url?: string; snapchat_url?: string;
  main_branch_ar?: string; main_branch_en?: string;
  brand_desc_ar?: string; brand_desc_en?: string;
  cta_admission_ar?: string; cta_admission_en?: string;
  cta_contact_ar?: string; cta_contact_en?: string;
  footer_quick_title_ar?: string; footer_quick_title_en?: string;
  footer_services_title_ar?: string; footer_services_title_en?: string;
  footer_contact_title_ar?: string; footer_contact_title_en?: string;
  privacy_label_ar?: string; privacy_label_en?: string;
  copyright_ar?: string; copyright_en?: string;
};

const cairo = Cairo({
  variable: "--font-cairo",
  // subsets = الملفات اللي بتتعمل لها preload بس (الـ@font-face للاتيني بيفضل موجود ويتحمّل عند الحاجة).
  // الموقع عربي أساسًا: preload للعربي بس عشان ملف اللاتيني (~33KB) ميزاحمش صورة الهيرو (LCP) على الموبايل.
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700", "800"],
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://oboor.ido.sa";
// معرّف Google Analytics (GA4). عام بطبيعته (يظهر في HTML). يُفعَّل في الإنتاج فقط.
// property جديدة تحت حساب الشركة (2026-08) — القديمة G-0LHKZ941HL كانت للتجارب.
const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "G-KHL2RHN05H";
const PROD = process.env.NODE_ENV === "production";
const GA_ENABLED = PROD && GA_ID !== "G-XXXXXXXXXX";
// تحقّق ملكية Google Search Console (وسم HTML)
const GSC_VERIFICATION = "EP77NK3NDftWgN2odPPx6hERffJmRdCuoRtdx2wwfR0";
// الوصف ضمن 120-160 حرفًا (جوجل يقتطع الأطول) والعنوان ضمن 30-60.
const SITE_DESC =
  "مركز عبور للرعاية اليومية والتأهيل — برامج وخدمات عيادية متخصصة لذوي الإعاقة: التدخل المبكر، النطق والتخاطب، العلاج الوظيفي والطبيعي في فروعنا بالمملكة.";
const OG_IMAGE = "/figma/home/imgImageWithFallback.jpg";

const SITE_TITLE = "مركز عبور للرعاية اليومية والتأهيل | Oboor";
const SITE_TITLE_EN = "Oboor Center for Daily Care & Rehabilitation | Oboor";
const SITE_DESC_EN =
  "Oboor Center for Daily Care & Rehabilitation — specialized programs and clinical services for people with disabilities: early intervention, speech and language, occupational and physical therapy across our branches in the Kingdom.";

export async function generateMetadata(): Promise<Metadata> {
  // مسار الصفحة الحالي (يمرّره proxy.ts) لضبط canonical و og:url ذاتيًا لكل صفحة.
  const path = (await headers()).get("x-pathname") || "/";
  const [locale, seo] = await Promise.all([getLocale(), cmsSeo("home")]);
  const en = locale === "en";
  // عنوان الرئيسية ووصفها من لوحة التحكم (الصفحة الرئيسية ← عنوان الصفحة في المتصفح) مع النص الافتراضي حسب اللغة
  const homeTitle = seo?.title || (en ? SITE_TITLE_EN : SITE_TITLE);
  const homeDesc = seo?.description || (en ? SITE_DESC_EN : SITE_DESC);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: homeTitle, template: en ? "%s | Oboor" : "%s | عبور" },
    description: homeDesc,
    applicationName: "عبور",
    keywords: [
      "عبور", "مركز عبور", "التأهيل", "الرعاية النهارية", "التدخل المبكر",
      "النطق والتخاطب", "العلاج الوظيفي", "العلاج الطبيعي", "ذوي الإعاقة",
      "الأطفال ذوي الاحتياجات", "السعودية", "Oboor",
    ],
    robots: { index: true, follow: true },
    verification: { google: GSC_VERIFICATION },
    // canonical ذاتي لكل صفحة (يشير لنفسها، لا للصفحة الرئيسية)
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: "عبور | Oboor",
      title: homeTitle,
      description: homeDesc,
      url: path,
      locale: en ? "en_US" : "ar_SA",
      images: [{ url: OG_IMAGE, alt: en ? "Oboor Center for Care & Rehabilitation" : "مركز عبور للرعاية والتأهيل" }],
    },
    twitter: {
      card: "summary_large_image",
      title: homeTitle,
      description: homeDesc,
      images: [OG_IMAGE],
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const en = locale === "en";
  const r = <T,>(ar: T | undefined, enVal: T | undefined): T | undefined =>
    en ? (enVal ?? ar) : ar;

  const [site, header, footer] = await Promise.all([
    fetchContent<SiteSettings>("site"),
    fetchSections("header"),
    fetchSections("footer"),
  ]);

  const t = getCommon(locale);

  // Logo (fallback to static figma asset)
  const logo = site?.logo_url || "/logo.png";

  // Nav links (CMS → fallback NAV_LINKS + getCommon labels)
  const navLinks =
    header?.nav?.length
      ? [...header.nav]
          .sort((a, b) => a.order - b.order)
          .map((row) => ({ label: r(row.title_ar, row.title_en) || row.value, href: row.value }))
      : NAV_LINKS.map((l) => ({ label: t.nav[l.key], href: l.href }));

  // CTA labels
  const cta = {
    admission: r(site?.cta_admission_ar, site?.cta_admission_en) || t.admission,
    contact: r(site?.cta_contact_ar, site?.cta_contact_en) || t.contact,
  };

  // Footer
  const mapRows = (rows?: SectionRow[]) =>
    (rows ?? [])
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((row) => ({ label: r(row.title_ar, row.title_en) || row.value, href: row.value }));

  const quickLinks = footer?.quick_links?.length
    ? mapRows(footer.quick_links)
    : [
        { label: t.footer.quick.about, href: "/about" },
        { label: t.footer.quick.services, href: "/programs" },
        { label: t.footer.quick.branches, href: "/branches" },
        { label: t.footer.quick.programs, href: "/programs" },
        { label: t.footer.quick.blog, href: "/news" },
        { label: t.footer.quick.contact, href: "/contact" },
      ];

  const services = footer?.services?.length
    ? mapRows(footer.services)
    : t.footer.services.map((s) => ({ label: s.label, href: s.href }));

  // السوشيال من «إعدادات الموقع» فقط (نفس مصدر قسم «تابعنا» في صفحة التواصل)
  const social = socialLinks(site, en, { whatsapp: true });

  const chrome: SiteChromeData = {
    logo,
    navLinks,
    cta,
    footer: {
      brandDesc: r(site?.brand_desc_ar, site?.brand_desc_en) || t.footer.brandDesc,
      quickTitle: r(site?.footer_quick_title_ar, site?.footer_quick_title_en) || t.footer.quickLinks,
      servicesTitle: r(site?.footer_services_title_ar, site?.footer_services_title_en) || t.footer.servicesTitle,
      contactTitle: r(site?.footer_contact_title_ar, site?.footer_contact_title_en) || t.footer.contactTitle,
      privacy: r(site?.privacy_label_ar, site?.privacy_label_en) || t.footer.privacy,
      rights: r(site?.copyright_ar, site?.copyright_en) || t.footer.rights,
      quickLinks,
      services,
      social,
      contact: {
        mainBranch: r(site?.main_branch_ar, site?.main_branch_en) || t.footer.mainBranch,
        phone: site?.phone_unified || CONTACT.unified,
        email: site?.email || CONTACT.email,
      },
    },
  };

  return (
    <html lang={locale} dir={dirOf(locale)} className={`${cairo.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
        {/* بيانات منظَّمة (Schema.org / JSON-LD) — تعريف المنظمة لمحركات البحث */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "MedicalOrganization",
              name: "مركز عبور للرعاية والتأهيل",
              alternateName: "Oboor Center for Care & Rehabilitation",
              url: SITE_URL,
              logo: `${SITE_URL}/logo.png`,
              image: `${SITE_URL}${OG_IMAGE}`,
              description: SITE_DESC,
              email: chrome.footer.contact.email,
              telephone: chrome.footer.contact.phone,
              areaServed: { "@type": "Country", name: "Saudi Arabia" },
              address: { "@type": "PostalAddress", addressCountry: "SA" },
              sameAs: chrome.footer.social.map((s) => s.url).filter(Boolean),
            }),
          }}
        />
        <PreviewBanner />
        <SiteChrome locale={locale} chrome={chrome}>{children}</SiteChrome>
        {GA_ENABLED && <GaEvents />}
        {GA_ENABLED && <DeferredGA gaId={GA_ID} />}
      </body>
    </html>
  );
}
