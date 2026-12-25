import Link from "next/link";
import type { Metadata } from "next";
import { pageMetaFor } from "@/lib/seo";
import ContactForm from "@/components/ContactForm";
import BranchesMapSection from "@/components/BranchesMapSection";
import { loadBranches } from "@/lib/server/branches";
import { mapRegionsFrom, branchSelectOptions, type Branch } from "@/lib/branchesData";
import type { SelectOption } from "@/components/ui/Select";
import { CONTACT } from "@/lib/site";
import { fetchContent, fetchSections } from "@/lib/server/django";
import { getLocale } from "@/i18n/locale";
import { socialLinks } from "@/lib/social";
import { SocialIcon } from "@/components/Footer";
import { pick, type Locale } from "@/i18n/config";
import { hl } from "@/lib/highlight";
import { CMS_ICONS } from "@/lib/cms/icons";
import { packLabels, type Labels } from "@/lib/labels";

// النصوص القابلة للتحرير من الـCMS (page=contact) — تُبنى في ContactPage وتُمرَّر للأقسام.
type ContactCopy = {
  heroBadge: string; heroHeading: string; heroSub: string;
  infoMain: string;
  emailTitle: string; emailNote: string; customerTitle: string; customerNote: string; unifiedTitle: string; unifiedNote: string;
  formBadge: string; formMain: string; formNote: string;
  feat1Title: string; feat1Note: string; feat1Icon: string;
  feat2Title: string; feat2Note: string; feat2Icon: string;
  feat3Title: string; feat3Note: string; feat3Icon: string;
  mapTitle: string; mapSub: string;
  socialTitle: string; socialSub: string;
  unifiedCta: string; customerCta: string; emailCta: string;
  formLabels: Labels;
};

// إعدادات الموقع من الـCMS (بيانات التواصل + روابط السوشيال)
type SiteInfo = { email: string; phone_unified: string; phone_customer: string; x_url: string; instagram_url: string; tiktok_url: string; youtube_url: string; snapchat_url: string };

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetaFor("contact", 
    pick(locale, "خذ الخطوة لعبور | مركز عبور", "Take the First Step to Oboor | Oboor Center"),
    pick(
      locale,
      "تواصل مع مركز عبور للرعاية والتأهيل — أرسل استفسارك أو اطلب استشارة، وتعرّف على أرقام التواصل ومواقع فروعنا في مختلف مناطق المملكة.",
      "Get in touch with Oboor Center for Care & Rehabilitation — send an enquiry or request a consultation, and find our phone numbers and branch locations across Saudi Arabia.",
    ),
  );
}

/* ---------- Hero ---------- */
function Hero({ locale, c }: { locale: Locale; c: ContactCopy }) {
  return (
    <section className="bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-14 text-center sm:px-6 lg:px-8">
        <nav className="mb-6 flex items-center justify-center gap-2 text-sm text-ink-soft">
          <Link href="/" className="hover:text-brand">{pick(locale, "الرئيسية", "Home")}</Link>
          <span>/</span>
          <span className="text-brand">{pick(locale, "خذ الخطوة لعبور", "Take the First Step to Oboor")}</span>
        </nav>
        <span className="inline-flex items-center gap-2 rounded-full bg-brand/10 px-4 py-1.5 text-sm font-medium text-brand-dark">
          <span className="h-2 w-2 rounded-full bg-brand" />
          {c.heroBadge}
        </span>
        <h1 className="mt-5 text-4xl font-extrabold text-ink sm:text-5xl">{hl(c.heroHeading)}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-8 text-ink-muted">{c.heroSub}</p>
      </div>
    </section>
  );
}

/* ---------- Contact info cards ---------- */
type Card = { icon: React.ReactNode; title: string; value: string; note: string; cta: string; href: string };

function InfoCard({ icon, title, value, note, cta, href }: Card) {
  return (
    <a href={href} className="flex flex-col gap-4 rounded-2xl bg-gradient-to-bl from-brand to-brand-deep p-7 text-white shadow-lg transition-transform hover:-translate-y-1">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">{icon}</div>
      <div>
        <h3 className="text-lg font-bold">{title}</h3>
        {note && <p className="mt-1 text-sm text-white/70">{note}</p>}
      </div>
      <p dir="ltr" className="text-start text-xl font-bold tracking-wide">{value}</p>
      <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-white/90">
        {cta}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="dir-flip">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 18l-6-6 6-6" />
        </svg>
      </span>
    </a>
  );
}

function ContactCards({ locale, site, c }: { locale: Locale; site: SiteInfo | null; c: ContactCopy }) {
  const email = site?.email || CONTACT.email;
  const customer = site?.phone_customer || CONTACT.customerService;
  const unified = site?.phone_unified || CONTACT.unified;
  const mail = (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>
  );
  const phone = (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
  );
  const headset = (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 14v-2a9 9 0 0 1 18 0v2" /><rect x="2" y="14" width="5" height="6" rx="1.5" /><rect x="17" y="14" width="5" height="6" rx="1.5" /></svg>
  );

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <h2 className="mb-8 text-center text-2xl font-bold text-ink">{c.infoMain}</h2>
      <div className="grid gap-6 md:grid-cols-3">
        {/* الترتيب حسب الشيت المعتمد: الرقم الموحد ← خدمة العملاء ← البريد الإلكتروني */}
        <InfoCard icon={phone} title={c.unifiedTitle} note={c.unifiedNote} value={unified} cta={c.unifiedCta} href={`tel:${unified}`} />
        <InfoCard icon={headset} title={c.customerTitle} note={c.customerNote} value={customer} cta={c.customerCta} href={`tel:${customer}`} />
        <InfoCard icon={mail} title={c.emailTitle} note={c.emailNote} value={email} cta={c.emailCta} href={`mailto:${email}`} />
      </div>
    </section>
  );
}

/* ---------- Form section ---------- */
function FeatureCard({ icon, title, note }: { icon: string; title: string; note: string }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface px-5 py-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e0eef0] text-brand">
        {CMS_ICONS[icon] ?? CMS_ICONS.clock}
      </div>
      <div className="text-start">
        <h3 className="text-[15px] font-extrabold text-brand-deep">{title}</h3>
        <p className="mt-1 text-xs text-ink-muted">{note}</p>
      </div>
    </div>
  );
}

function FormSection({ locale, branches, c }: { locale: Locale; branches: SelectOption[]; c: ContactCopy }) {
  return (
    <section className="bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-brand/10 px-4 py-1.5 text-sm font-medium text-brand-dark">
            <span className="h-2 w-2 rounded-full bg-brand" />
            {c.formBadge}
          </span>
          <h2 className="mt-4 text-3xl font-extrabold text-ink">{c.formMain}</h2>
        </div>

        <div className="mb-8 grid gap-4 md:grid-cols-3">
          <FeatureCard icon={c.feat1Icon} title={c.feat1Title} note={c.feat1Note} />
          <FeatureCard icon={c.feat2Icon} title={c.feat2Title} note={c.feat2Note} />
          <FeatureCard icon={c.feat3Icon} title={c.feat3Title} note={c.feat3Note} />
        </div>

        <p className="mb-6 text-center text-sm text-ink-muted">{c.formNote}</p>

        <div className="mx-auto max-w-3xl">
          <ContactForm locale={locale} branches={branches} labels={c.formLabels} />
        </div>
      </div>
    </section>
  );
}

/* ---------- Branches map ---------- */
function BranchesSection({ locale, branches, regions, c }: { locale: Locale; branches: Branch[]; regions: { name: string; count: number; color: string }[]; c: ContactCopy }) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mb-8 text-start">
        <h2 className="text-4xl font-extrabold text-ink">{c.mapTitle}</h2>
        <p className="mt-3 text-sm text-ink-muted">{c.mapSub}</p>
      </div>
      <BranchesMapSection locale={locale} branches={branches} regions={regions} />
    </section>
  );
}

/* ---------- Social CTA ---------- */
function SocialLink({ label, href, children }: { label: string; href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex w-full items-center justify-center rounded-xl bg-white/10 px-6 py-3 transition-colors hover:bg-white/20 sm:w-auto"
    >
      {/* المجموعة في المنتصف داخل صندوق ثابت العرض: الأيقونة وجنبها الكلمة،
          والصندوق متمركز → الأيقونات تتحاذى عموديًا عبر الأزرار */}
      <span dir="ltr" className="flex w-[150px] items-center justify-start gap-3 sm:justify-center">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white">
          {children}
        </span>
        <span className="text-sm font-bold uppercase text-white">{label}</span>
      </span>
    </a>
  );
}

function SocialSection({ locale, site, c }: { locale: Locale; site: SiteInfo | null; c: ContactCopy }) {
  // نفس مصدر الفوتر («إعدادات الموقع»): كل منصة لها رابط تظهر (يوتيوب وسناب شات ولينكدإن إن مُلئت)،
  // وأسماء المنصات بلغة الصفحة.
  const links = socialLinks(site, locale === "en", { order: ["instagram", "tiktok", "x", "youtube", "snapchat", "linkedin"] });
  return (
    <section className="relative overflow-hidden bg-gradient-to-bl from-brand to-brand-deep">
      <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <h2 className="text-4xl font-extrabold text-white">{c.socialTitle}</h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-white/80">{c.socialSub}</p>
        <div className="mx-auto mt-8 flex max-w-md flex-col items-stretch justify-center gap-4 sm:max-w-none sm:flex-row sm:flex-wrap">
          {links.map((l) => (
            <SocialLink key={l.platform} label={l.label} href={l.url}>
              <SocialIcon platform={l.platform} />
            </SocialLink>
          ))}
        </div>
      </div>
    </section>
  );
}

export default async function ContactPage() {
  const locale = await getLocale();
  const en = locale === "en";
  const [branches, site, sections] = await Promise.all([
    loadBranches(locale),
    fetchContent<SiteInfo>("site"),
    fetchSections("contact"),
  ]);
  const mapRegions = mapRegionsFrom(branches);

  const find = (block: string, key: string) => (sections?.[block] ?? []).find((r) => r.key === key);
  const T = (block: string, key: string, fb: string) => {
    const r = find(block, key);
    return (r ? (en ? r.title_en || r.title_ar : r.title_ar) : "") || fb;
  };
  const B = (block: string, key: string, fb: string) => {
    const r = find(block, key);
    return (r ? (en ? r.text_en || r.text_ar : r.text_ar) : "") || fb;
  };
  const I = (block: string, key: string, fb: string) => find(block, key)?.icon || fb;
  const G = (block: string, key: string, fb: string) => {
    const r = find(block, key);
    return (r ? (en ? r.tagline_en || r.tagline_ar : r.tagline_ar) : "")?.trim() || fb;
  };
  const c: ContactCopy = {
    heroBadge: T("hero", "badge", pick(locale, "معًا نُمهّد لهم الطريق، ليعبروا بأمان", "Together, We Pave the Way for Their Safe Journey")),
    heroHeading: T("hero", "heading", pick(locale, "خذ الخطوة **لعبور**", "Take the First Step **to Oboor**")),
    heroSub: B("hero", "heading", pick(locale, "نسعد بتواصلك معنا للإجابة على استفساراتك والاستماع إليك.", "We are pleased to connect with you, answer your inquiries, and listen to your needs.")),
    infoMain: T("info", "main", pick(locale, "معلومات التواصل", "Contact Information")),
    emailTitle: T("info", "email", pick(locale, "البريد الإلكتروني", "Email")),
    // بلا نص افتراضي: الشيت المعتمد اكتفى بـ«خلال يوم واحد» في النموذج وألغى «نرد خلال ٢٤ ساعة»
    emailNote: B("info", "email", ""),
    customerTitle: T("info", "customer", pick(locale, "خدمة العملاء", "Customer Service")),
    customerNote: B("info", "customer", pick(locale, "للدعم والمتابعة", "For support & follow-up")),
    unifiedTitle: T("info", "unified", pick(locale, "الرقم الموحد", "Unified Number")),
    unifiedNote: B("info", "unified", pick(locale, "للاستفسارات العامة", "For general inquiries")),
    formBadge: T("form", "badge", pick(locale, "دائمًا بالقرب", "Always Close to You")),
    formMain: T("form", "main", pick(locale, "ارسل طلبك", "Send Your Request")),
    formNote: B("form", "note", pick(locale, "يرجى تعبئة النموذج التالي بدقة. سيتم مراجعة طلبك والرد عليك في أقرب وقت ممكن", "Please fill out the form below carefully. We'll review your request and reply as soon as possible.")),
    feat1Title: T("form", "feat1", pick(locale, "رسالتك تصلنا", "Your message will reach us")),
    feat1Note: B("form", "feat1", pick(locale, "سنكون على تواصل معك خلال يوم واحد.", "We will respond within one day.")),
    feat1Icon: I("form", "feat1", "clock"),
    feat2Title: T("form", "feat2", pick(locale, "تقييم مبدئي مجاني", "Free initial assessment")),
    feat2Note: B("form", "feat2", pick(locale, "نمنحك النظرة الأولى عن قدرات طفلك.", "Offering an early insight into your child's abilities.")),
    feat2Icon: I("form", "feat2", "clipboard"),
    feat3Title: T("form", "feat3", pick(locale, "استشارة متخصصة", "Specialized consultation")),
    feat3Note: B("form", "feat3", pick(locale, "خبراؤنا هنا للإجابة عن كل أسئلتك.", "Our experts are here to answer all your questions.")),
    feat3Icon: I("form", "feat3", "phone"),
    mapTitle: T("map", "main", pick(locale, "مراكزنا", "Our Branches")),
    mapSub: B("map", "main", pick(locale, "اضغط على الخريطة أو اختر الفرع من القائمة لعرض تفاصيله.", "Click the map or pick a branch from the list to view its details.")),
    socialTitle: T("social", "main", pick(locale, "تابعنا", "Follow Us")),
    // نص زر كل بطاقة تواصل (حقل «نص الزر» في عنصر البطاقة باللوحة)
    unifiedCta: G("info", "unified", pick(locale, "اتصل الآن", "Call Now")),
    customerCta: G("info", "customer", pick(locale, "اتصل الآن", "Call Now")),
    emailCta: G("info", "email", pick(locale, "تواصل الآن", "Contact Us")),
    // نصوص نموذج التواصل (أسماء الحقول، الخيارات، رسائل النجاح والخطأ)
    formLabels: packLabels(sections, en),
    socialSub: B("social", "main", pick(locale, "تواصل مع خدمة العملاء وسنساعدك في اختيار الفرع الأنسب لطفلك", "Contact customer service and we'll help you choose the best branch for your child.")),
  };

  return (
    <>
      <Hero locale={locale} c={c} />
      <ContactCards locale={locale} site={site} c={c} />
      <FormSection locale={locale} branches={branchSelectOptions(branches)} c={c} />
      <BranchesSection locale={locale} branches={branches} regions={mapRegions} c={c} />
      <SocialSection locale={locale} site={site} c={c} />
    </>
  );
}
