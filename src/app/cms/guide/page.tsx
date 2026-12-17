"use client";

import Image from "next/image";
import Link from "next/link";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCmsLang } from "@/lib/cms/i18n";
import { getMe, getToken } from "@/lib/cms/api";
import { GUIDE, guideForRole, type GuideRole, type GuideShot, type GuideSection } from "@/lib/cms/guideContent";
import { storeUser, useCmsUser } from "@/lib/cms/perms";
import { useHashScroll } from "@/lib/cms/hashScroll";

// عنوان ووصف الدليل حسب فريق المستخدم (كل فريق يرى دليلًا مخصّصًا له)
const ROLE_HERO: Record<GuideRole, { ar: string; en: string; dar: string; den: string }> = {
  marketing: {
    ar: "دليل فريق التسويق", en: "Marketing Team Guide",
    dar: "كل ما يحتاجه فريق التسويق لتحديث محتوى الموقع: تعديل نصوص الصفحات، نشر الأخبار، رفع الصور، وترتيب العناصر — مع فيديوهات قصيرة توضّح كل خطوة.",
    den: "Everything the Marketing team needs to keep the site content up to date: editing page texts, publishing news, uploading images, and ordering items — with short videos for each step.",
  },
  customer_service: {
    ar: "دليل فريق خدمة العملاء", en: "Customer Service Team Guide",
    dar: "كل ما يحتاجه فريق خدمة العملاء لمتابعة الطلبات حتى إغلاقها: الرسائل والشكاوى وطلبات الالتحاق ونتائج التقييم، والإسناد والرد والملاحظات وسجل المتابعة — مع فيديوهات قصيرة توضّح كل خطوة.",
    den: "Everything the Customer Service team needs to follow requests through to closing: messages, complaints, admission requests and assessment results, plus assigning, replying, notes and the activity log — with short videos for each step.",
  },
  it: {
    ar: "دليل فريق تقنية المعلومات", en: "IT Team Guide",
    dar: "الدليل الكامل للوحة التحكّم: المحتوى، الطلبات، المستخدمون والصلاحيات، إعدادات الموقع والبريد، والتحليلات — مع فيديوهات قصيرة توضّح كل خطوة.",
    den: "The complete control-panel guide: content, requests, users and permissions, site and email settings, and analytics — with short videos for each step.",
  },
  branch: {
    ar: "دليل حساب الفرع", en: "Branch Account Guide",
    dar: "كل ما يحتاجه الفرع لمتابعة طلبات الالتحاق الخاصة به: قراءة الطلب، والإسناد، وتغيير الحالة، وكتابة الملاحظات — مع فيديو قصير يوضّح الخطوات.",
    den: "Everything a branch needs to follow up its own admission requests: reading the request, assigning, changing the status and writing notes — with a short video showing the steps.",
  },
};

// أيقونة لكل جزء رئيسي في الفهرس
const I = (d: React.ReactNode) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const PART_ICON: Record<string, React.ReactNode> = {
  start: I(<><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><path d="M4 22v-7" /></>),
  basics: I(<path d="m5 3 14 9-14 9V3z" />),
  content: I(<><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" /></>),
  admin: I(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></>),
  analytics: I(<><path d="M3 3v18h18" /><rect x="7" y="12" width="3" height="6" /><rect x="12" y="8" width="3" height="10" /><rect x="17" y="4" width="3" height="14" /></>),
  site: I(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></>),
  recipes: I(<><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></>),
  help: I(<><circle cx="12" cy="12" r="9" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" /></>),
};

// يحوّل نصًّا فيه روابط ماركداون [النص](الرابط) وتمييز **غامق** إلى عُقد React.
// الروابط الخارجية والداخلية تُفتح في تبويب جديد حتى لا يفقد المستخدم مكانه في الدليل.
function renderRich(text: string): React.ReactNode {
  const re = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    if (m[1] !== undefined) {
      const [, label, url] = m;
      // رابط لقسم آخر داخل الدليل نفسه (#id) يُفتح في نفس الصفحة؛ غيره في تبويب جديد
      const inPage = url.startsWith("#");
      nodes.push(
        <a key={i++} href={url} {...(inPage ? {} : { target: "_blank", rel: "noopener noreferrer" })}
           className="font-bold text-[#0F6C73] underline decoration-[#1FA6A8]/40 underline-offset-2 transition-colors hover:text-[#1FA6A8] hover:decoration-[#1FA6A8]">
          {label}
          <svg className="inline-block ms-0.5 mb-0.5 h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><path d="M15 3h6v6M10 14 21 3" /></svg>
        </a>
      );
    } else {
      nodes.push(<strong key={i++} className="font-extrabold text-ink">{m[3]}</strong>);
    }
    last = re.lastIndex;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

// صناديق التنبيه: خطوة تبدأ بإيموجي معيّن تُعرض كصندوق ملوّن (نصيحة/تحذير/تأكيد/ملاحظة)
type Tone = "tip" | "warn" | "ok" | "info";
const TONE: Record<Tone, { box: string; badge: string; icon: string }> = {
  tip: { box: "bg-amber-50 ring-amber-200 hover:ring-amber-300", badge: "bg-amber-100 text-amber-700", icon: "💡" },
  warn: { box: "bg-red-50 ring-red-200 hover:ring-red-300", badge: "bg-red-100 text-red-700", icon: "⚠️" },
  ok: { box: "bg-emerald-50 ring-emerald-200 hover:ring-emerald-300", badge: "bg-emerald-100 text-emerald-700", icon: "✅" },
  info: { box: "bg-sky-50 ring-sky-200 hover:ring-sky-300", badge: "bg-sky-100 text-sky-700", icon: "ℹ️" },
};
function toneOf(text: string): Tone | null {
  const s = (text || "").trimStart();
  if (s.startsWith("💡")) return "tip";
  if (s.startsWith("⚠")) return "warn";
  if (s.startsWith("✅")) return "ok";
  if (s.startsWith("ℹ")) return "info";
  return null;
}
// يزيل الإيموجي القائد (والمسافة/الرمز بعده) لأنه سيظهر في الشارة بدلًا من النص
function stripLead(text: string): string {
  return (text || "").replace(/^\s*(💡|⚠️?|✅|ℹ️?)\s*/, "");
}

// نصّ قابل للبحث داخل قسم (باللغة الحالية)
function sectionText(s: GuideSection, en: boolean): string {
  const parts: string[] = [en ? s.title_en : s.title_ar, (en ? s.intro_en : s.intro_ar) || ""];
  (s.steps || []).forEach((st) => {
    parts.push(en ? st.en : st.ar);
    (st.points || []).forEach((pt) => parts.push(en ? pt.en : pt.ar));
  });
  (s.faq || []).forEach((f) => parts.push(en ? `${f.q_en} ${f.a_en}` : `${f.q_ar} ${f.a_ar}`));
  (s.glossary || []).forEach((g) => parts.push(en ? `${g.term_en} ${g.def_en}` : `${g.term_ar} ${g.def_ar}`));
  return parts.join(" ").toLowerCase();
}

export default function GuidePage() {
  const { lang, dir, setLang } = useCmsLang();
  const en = lang === "en";
  const t = (ar: string, e: string) => (en ? e : ar);
  const router = useRouter();
  const [authed, setAuthed] = useState(false);
  const [active, setActive] = useState("");
  const [progress, setProgress] = useState(0);
  const [query, setQuery] = useState("");
  const [zoom, setZoom] = useState<string | null>(null);
  const [copied, setCopied] = useState("");
  const [today, setToday] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  // الدليل المخصّص لفريق المستخدم (بدون فريق ⇒ الدليل كاملًا)
  const user = useCmsUser();
  // لكل دور دليله (ومنها حساب الفرع: طلبات الالتحاق الخاصة بفرعه فقط)
  const role: GuideRole | null = (user?.role as GuideRole | undefined) ?? null;
  const guide = useMemo(() => guideForRole(GUIDE, role), [role]);
  const hero = role ? ROLE_HERO[role] : null;

  // اختصار «/» لتركيز حقل البحث (ما لم يكن المستخدم يكتب في حقل آخر)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName || "";
      if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // حماية: الدليل مخصّص للمشرفين — لو المستخدم غير مسجّل الدخول في الـCMS
  // نحوّله لصفحة تسجيل الدخول (ونرجّعه للدليل بعد الدخول عبر next).
  useEffect(() => {
    // نحتفظ بالقسم المطلوب (#id) عبر شاشة الدخول حتى يصل المستخدم إليه مباشرة بعد الدخول
    if (!getToken()) { router.replace(`/cms/login?next=${encodeURIComponent(`/cms/guide${window.location.hash}`)}`); return; }
    setAuthed(true);
    // تحديث فريق المستخدم من السيرفر حتى يظهر الدليل الصحيح لفريقه
    getMe().then(({ user: fresh }) => { if (fresh?.role) storeUser(fresh); }).catch(() => {});
  }, [router]);

  // فتح الدليل على قسم محدّد (/cms/guide#smtp): ننتظر رسم المحتوى بعد التحقّق ثم نمرّر إليه
  useHashScroll(authed, guide);

  // تصفية الأقسام حسب البحث
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return guide;
    return guide
      .map((part) => ({ ...part, sections: part.sections.filter((s) => sectionText(s, en).includes(q)) }))
      .filter((part) => part.sections.length > 0);
  }, [query, en, guide]);

  // قائمة مسطّحة للأقسام الظاهرة (لأزرار التالي/السابق)
  const flat = useMemo(() => filtered.flatMap((p) => p.sections.map((s) => ({ id: s.id, ar: s.title_ar, en: s.title_en }))), [filtered]);

  // تتبّع القسم الظاهر + شريط التقدّم (يعاد عند تغيّر التصفية)
  useEffect(() => {
    const ids = filtered.flatMap((p) => p.sections.map((s) => s.id));
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-20% 0px -75% 0px" }
    );
    ids.forEach((id) => { const el = document.getElementById(id); if (el) obs.observe(el); });
    const onScroll = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      setProgress(max > 0 ? Math.min(100, (h.scrollTop / max) * 100) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { obs.disconnect(); window.removeEventListener("scroll", onScroll); };
  }, [filtered]);

  // تاريخ الطباعة (بعد التحميل لتفادي اختلاف الترطيب)
  useEffect(() => {
    setToday(new Date().toLocaleDateString(en ? "en-GB" : "ar-EG", { year: "numeric", month: "long", day: "numeric" }));
  }, [en]);

  // إغلاق التكبير بمفتاح Esc
  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setZoom(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom]);

  const shotSrc = (s: GuideShot) => `/guide/${lang}/${s.area}/${s.name}.png`;
  const videoSrc = (name: string, ext: "mp4" | "jpg") => `/guide/${lang}/videos/${name}.${ext}`;
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const copyLink = (id: string) => {
    try { navigator.clipboard?.writeText(`${location.origin}${location.pathname}#${id}`); setCopied(id); setTimeout(() => setCopied(""), 1500); } catch {}
  };
  const totalSections = guide.reduce((n, p) => n + p.sections.length, 0);
  const totalVideos = new Set(guide.flatMap((p) => p.sections.flatMap((s) => (s.steps || []).flatMap((st) => (st.video ? [st.video.name] : []))))).size;

  // لا نعرض محتوى الدليل قبل التأكّد من تسجيل الدخول (يمنع ظهوره لغير المشرفين)
  if (!authed) {
    return <div dir={dir} className="flex min-h-screen items-center justify-center bg-[#f4f9fa] text-[#0F6C73]">{t("جارٍ التحقّق…", "Verifying…")}</div>;
  }

  return (
    <div dir={dir} className="min-h-screen bg-[#f4f9fa] text-ink print:bg-white">
      {/* غلاف الطباعة (يظهر عند PDF فقط) */}
      <div className="guide-cover hidden">
        <Image src="/logo.png" alt="عبور" width={160} height={104} className="mx-auto h-16 w-auto object-contain" />
        <h1 className="mt-8 text-3xl font-extrabold text-[#0F6C73]">{hero ? t(hero.ar, hero.en) : t("دليل الاستخدام الشامل", "The Complete User Guide")}</h1>
        <p className="mt-2 text-ink-soft">{t("لوحة تحكّم مركز عبور للرعاية والتأهيل", "Oboor Center Control Panel")}</p>
        {today && <p className="mt-6 text-sm text-ink-soft">{t("تاريخ الإصدار:", "Issued:")} {today}</p>}
      </div>

      {/* شريط علوي مستقل + شريط تقدّم القراءة */}
      <header className="guide-chrome sticky top-0 z-30 border-b border-[#e6eff0] bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Image src="/logo.png" alt="عبور" width={120} height={78} className="h-9 w-auto object-contain" priority />
            <div className="hidden border-s border-[#e6eff0] ps-3 sm:block">
              <p className="text-sm font-extrabold leading-tight text-[#0F6C73]">{t("دليل الاستخدام", "User Guide")}</p>
              <p className="text-[11px] text-ink-soft">{t("لوحة تحكّم مركز عبور", "Oboor Center Control Panel")}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/cms" target="_blank" rel="noopener" className="hidden items-center gap-1.5 rounded-xl bg-[#1FA6A8] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0F6C73] sm:inline-flex">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" /></svg>
              {t("فتح لوحة التحكّم", "Open control panel")}
            </Link>
            <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl border border-[#e6eff0] px-3 py-2 text-xs font-bold text-[#0F6C73] transition-colors hover:bg-[#1FA6A8]/10">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z" /></svg>
              {t("طباعة / PDF", "Print / PDF")}
            </button>
            <button onClick={() => setLang(en ? "ar" : "en")} className="inline-flex items-center gap-1.5 rounded-xl border border-[#e6eff0] px-3 py-2 text-xs font-bold text-[#0F6C73] transition-colors hover:bg-[#1FA6A8]/10" title={t("English", "العربية")}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></svg>
              {en ? "العربية" : "EN"}
            </button>
          </div>
        </div>
        <div className="h-0.5 w-full bg-transparent">
          <div className="h-full bg-gradient-to-r from-[#1FA6A8] to-[#0F6C73] transition-[width] duration-150" style={{ width: `${progress}%` }} />
        </div>
      </header>

      {/* هيرو */}
      <section className="guide-hero relative overflow-hidden bg-gradient-to-br from-[#0F6C73] via-[#137e86] to-[#1FA6A8] text-white">
        <div aria-hidden className="pointer-events-none absolute -top-16 end-[-40px] h-72 w-72 rounded-full bg-white/10" />
        <div aria-hidden className="pointer-events-none absolute bottom-[-60px] start-10 h-52 w-52 rounded-full bg-white/5" />
        <div className="relative mx-auto max-w-[1400px] px-4 py-12 sm:px-6 sm:py-16">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold ring-1 ring-white/20">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>
            {t("دليل تشغيل لوحة التحكّم", "Control-Panel Operating Guide")}
          </span>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">{hero ? t(hero.ar, hero.en) : t("دليل الاستخدام الشامل", "The Complete User Guide")}</h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-white/85 sm:text-base">
            {hero ? t(hero.dar, hero.den) : t("كل ما تحتاجه لإدارة الموقع من لوحة التحكّم — شرح مفصّل بالصور لكل شاشة وكل نوع من عناصر المحتوى (العناوين، النصوص، الأيقونات، الصور، الكروت، الأرقام…)، ومهام شائعة وأسئلة متكرّرة. افتح هذه الصفحة بجانب لوحة التحكّم وامشِ على الخطوات.",
               "Everything you need to run the site from the control panel — detailed, illustrated walkthroughs of every screen and content element (titles, text, icons, images, cards, numbers…), plus common tasks and FAQs. Open this beside the control panel and follow along.")}
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {[
              t(`${guide.length} أقسام رئيسية`, `${guide.length} main parts`),
              t(`${totalSections} موضوعًا`, `${totalSections} topics`),
              t(`${totalVideos} فيديوهات تعليمية`, `${totalVideos} tutorial videos`),
              t("شرح بالصور خطوة بخطوة", "Step-by-step screenshots"),
              t("عربي / إنجليزي", "Arabic / English"),
            ].map((c) => (
              <span key={c} className="inline-flex items-center gap-1.5 rounded-lg bg-white/12 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/15">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
                {c}
              </span>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 lg:px-10">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-start">
          {/* الفهرس الجانبي + البحث */}
          <nav className="guide-toc lg:sticky lg:top-24 lg:w-80 lg:shrink-0">
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#e6eff0] lg:flex lg:max-h-[calc(100vh-7rem)] lg:flex-col">
              <div className="mb-3 flex shrink-0 items-center gap-2 rounded-xl border border-[#e6eff0] bg-[#f7fafa] px-3 py-2">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-[#0F6C73]/50"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
                <input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("ابحث في الدليل…", "Search the guide…")} className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-[#0F6C73]/40" />
                {query
                  ? <button onClick={() => setQuery("")} className="text-ink-soft hover:text-ink" aria-label={t("مسح", "Clear")}>✕</button>
                  : <kbd className="no-print hidden shrink-0 rounded border border-[#e6eff0] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#0F6C73]/50 sm:inline" title={t("اضغط / للبحث", "Press / to search")}>/</kbd>}
              </div>
              <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pe-1">
              {filtered.map((part) => (
                <div key={part.id} className="mb-4 last:mb-0">
                  <p className="mb-1.5 flex items-center gap-2 px-1 text-xs font-extrabold text-[#0F6C73]">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#1FA6A8]/12 text-[#1FA6A8]">{PART_ICON[part.id]}</span>
                    {en ? part.title_en : part.title_ar}
                  </p>
                  <ul className="space-y-0.5 border-s border-[#eef4f5] ps-2">
                    {part.sections.map((s) => {
                      const on = active === s.id;
                      return (
                        <li key={s.id}>
                          <button onClick={() => go(s.id)} className={`relative w-full rounded-lg px-3 py-1.5 text-start text-[13px] transition-colors ${on ? "bg-[#1FA6A8]/12 font-bold text-[#0F6C73]" : "text-ink-soft hover:bg-[#1FA6A8]/8 hover:text-[#0F6C73]"}`}>
                            {on && <span className="absolute inset-y-1.5 start-0 w-[3px] rounded-full bg-[#1FA6A8]" />}
                            {en ? s.title_en : s.title_ar}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
              {filtered.length === 0 && <p className="px-1 text-xs text-ink-soft">{t(`لا نتائج لـ«${query}»`, `No results for "${query}"`)}</p>}
              </div>
            </div>
          </nav>

          {/* المحتوى */}
          <div className="min-w-0 flex-1 space-y-14">
            {filtered.length === 0 && (
              <div className="rounded-2xl border border-dashed border-[#e6eff0] bg-white p-10 text-center text-ink-soft">
                {t("لا توجد نتائج مطابقة لبحثك.", "No results match your search.")}
              </div>
            )}
            {filtered.map((part) => (
              <section key={part.id} className="space-y-8">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F6C73] to-[#1FA6A8] text-white shadow-sm">{PART_ICON[part.id]}</span>
                  <h2 className="text-lg font-extrabold text-[#0F6C73]">{en ? part.title_en : part.title_ar}</h2>
                  <span className="h-px flex-1 bg-gradient-to-r from-[#e6eff0] to-transparent" />
                </div>

                {part.sections.map((s, si) => {
                  const idx = flat.findIndex((f) => f.id === s.id);
                  const prev = idx > 0 ? flat[idx - 1] : null;
                  const next = idx >= 0 && idx < flat.length - 1 ? flat[idx + 1] : null;
                  return (
                    <article key={s.id} id={s.id} className="scroll-mt-28">
                      <h3 className="group/h flex items-center gap-3 text-xl font-extrabold text-ink">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1FA6A8] to-[#0F6C73] text-sm font-bold text-white shadow-sm">{si + 1}</span>
                        {en ? s.title_en : s.title_ar}
                        <button onClick={() => copyLink(s.id)} title={t("نسخ رابط القسم", "Copy section link")} className="no-print text-ink-soft opacity-0 transition-opacity hover:text-[#1FA6A8] group-hover/h:opacity-100">
                          {copied === s.id
                            ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
                            : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" /></svg>}
                        </button>
                      </h3>
                      {(s.intro_ar || s.intro_en) && (
                        <p className="mt-2 ps-11 text-sm leading-7 text-ink-muted">{en ? s.intro_en : s.intro_ar}</p>
                      )}

                      {/* خطوات */}
                      {s.steps && s.steps.length > 0 && (
                        <ol className="mt-4 space-y-5">
                          {s.steps.map((step, i) => {
                            const raw = en ? step.en : step.ar;
                            const tc = toneOf(raw) ? TONE[toneOf(raw)!] : null;
                            return (
                            <li key={i} id={step.id} className={`guide-step group scroll-mt-28 rounded-2xl p-4 shadow-sm ring-1 transition-all hover:shadow-md sm:p-5 print:p-3 print:shadow-none ${tc ? tc.box : "bg-white ring-[#e6eff0] hover:ring-[#1FA6A8]/30"}`}>
                              <div className="flex gap-3">
                                <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${tc ? tc.badge : "bg-[#1FA6A8]/12 text-[#0F6C73]"}`}>{tc ? tc.icon : i + 1}</span>
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm leading-7 text-ink">{renderRich(tc ? stripLead(raw) : raw)}</p>
                                  {step.points && step.points.length > 0 && (
                                    <ul className="mt-2.5 space-y-2">
                                      {step.points.map((pt, pi) => (
                                        <li key={pi} className="flex gap-2.5 text-sm leading-7 text-ink-muted">
                                          <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1FA6A8]" />
                                          <span className="min-w-0">{renderRich(en ? pt.en : pt.ar)}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              </div>
                              {step.shot && (
                                <figure className="mt-4 overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-[#e6eff0] print:mt-3 print:shadow-none">
                                  <div className="flex items-center gap-2 border-b border-[#eef4f5] bg-[#f7fafa] px-3 py-2">
                                    <span className="flex gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" /><span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" /><span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" /></span>
                                    <span className="ms-2 truncate rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-ink-soft ring-1 ring-[#e6eff0]">{step.shot.area === "cms" ? "/cms" : t("الموقع", "site")}</span>
                                    <span className="no-print ms-auto text-[10px] text-ink-soft">{t("اضغط للتكبير", "click to zoom")}</span>
                                  </div>
                                  <button type="button" onClick={() => setZoom(shotSrc(step.shot!))} className="block w-full cursor-zoom-in">
                                    <Image src={shotSrc(step.shot)} alt={(en ? step.en : step.ar).slice(0, 80)} width={1440} height={960} className="h-auto w-full print:mx-auto print:max-h-[95mm] print:w-auto" />
                                  </button>
                                  {(step.shot.caption_ar || step.shot.caption_en) && (
                                    <figcaption className="bg-[#f7fafa] px-3 py-2 text-xs text-ink-soft">{en ? step.shot.caption_en : step.shot.caption_ar}</figcaption>
                                  )}
                                </figure>
                              )}
                              {step.video && (
                                <p className="mt-3 hidden items-center gap-2 rounded-lg bg-[#1FA6A8]/10 px-3 py-2 text-xs font-semibold text-[#0F6C73] print:flex">
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                                  {t("لهذه الخطوة فيديو تعليمي في الدليل الإلكتروني داخل لوحة التحكّم (دليل الاستخدام).", "This step has a tutorial video in the online guide inside the control panel (User Guide).")}
                                </p>
                              )}
                              {step.video && (
                                <figure className="mt-4 overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-[#e6eff0] print:hidden">
                                  <div className="flex items-center gap-2 border-b border-[#eef4f5] bg-[#f7fafa] px-3 py-2">
                                    <span className="flex items-center gap-1.5 rounded-md bg-[#1FA6A8]/12 px-2 py-0.5 text-[10px] font-bold text-[#0F6C73]">
                                      <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                                      {t("فيديو تعليمي", "Tutorial video")}
                                    </span>
                                    <span className="no-print ms-auto text-[10px] text-ink-soft">{t("اضغط ▶ للتشغيل — ويمكنك تكبيره لملء الشاشة", "Press ▶ to play — you can make it full screen")}</span>
                                  </div>
                                  <video key={`${lang}-${step.video.name}`} controls playsInline preload="none" poster={videoSrc(step.video.name, "jpg")} className="block aspect-video w-full bg-black">
                                    <source src={videoSrc(step.video.name, "mp4")} type="video/mp4" />
                                  </video>
                                </figure>
                              )}
                            </li>
                            );
                          })}
                        </ol>
                      )}

                      {/* أسئلة شائعة */}
                      {s.faq && (
                        <div className="mt-4 space-y-3">
                          {s.faq.map((f, i) => (
                            <Fragment key={i}>
                            {/* نسخة للطباعة فقط: Chrome لا يطبع محتوى <details> المطويّ */}
                            <div className="hidden break-inside-avoid rounded-2xl bg-white p-3 ring-1 ring-[#e6eff0] print:block">
                              <p className="text-sm font-bold text-ink">{en ? `? ${f.q_en}` : `؟ ${f.q_ar}`}</p>
                              <p className="mt-1 text-sm leading-7 text-ink-muted">{renderRich(en ? f.a_en : f.a_ar)}</p>
                            </div>
                            <details className="guide-faq group rounded-2xl bg-white shadow-sm ring-1 ring-[#e6eff0] transition-shadow open:shadow-md print:hidden">
                              <summary className="flex cursor-pointer list-none items-center gap-3 p-4 text-sm font-bold text-ink">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#1FA6A8]/12 text-xs font-extrabold text-[#0F6C73]">؟</span>
                                <span className="flex-1">{en ? f.q_en : f.q_ar}</span>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-ink-soft transition-transform group-open:rotate-180"><path d="M6 9l6 6 6-6" /></svg>
                              </summary>
                              <p className="border-t border-[#eef4f5] px-4 py-3 pe-4 ps-[52px] text-sm leading-7 text-ink-muted">{renderRich(en ? f.a_en : f.a_ar)}</p>
                            </details>
                            </Fragment>
                          ))}
                        </div>
                      )}

                      {/* مسرد */}
                      {s.glossary && (
                        <dl className="guide-gloss mt-4 grid gap-3 sm:grid-cols-2">
                          {s.glossary.map((g, i) => (
                            <div key={i} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#e6eff0]">
                              <dt className="flex items-center gap-2 text-sm font-extrabold text-[#0F6C73]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#1FA6A8]" />
                                {en ? g.term_en : g.term_ar}
                              </dt>
                              <dd className="mt-1.5 text-sm leading-7 text-ink-muted">{en ? g.def_en : g.def_ar}</dd>
                            </div>
                          ))}
                        </dl>
                      )}

                      {/* قائمة تحقّق شخصية */}
                      {s.checklist && s.checklist.length > 0 && (
                        <Checklist id={s.id} items={s.checklist} en={en} t={t} />
                      )}

                      {/* التالي / السابق */}
                      {(prev || next) && (
                        <div className="no-print mt-6 flex items-center justify-between gap-3 text-xs">
                          {prev ? (
                            <button onClick={() => go(prev.id)} className="inline-flex max-w-[45%] items-center gap-1.5 rounded-xl border border-[#e6eff0] bg-white px-3 py-2 font-semibold text-[#0F6C73] transition-colors hover:bg-[#1FA6A8]/10">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={en ? "" : "-scale-x-100"}><path d="M15 18l-6-6 6-6" /></svg>
                              <span className="truncate">{en ? prev.en : prev.ar}</span>
                            </button>
                          ) : <span />}
                          {next ? (
                            <button onClick={() => go(next.id)} className="inline-flex max-w-[45%] items-center gap-1.5 rounded-xl border border-[#e6eff0] bg-white px-3 py-2 font-semibold text-[#0F6C73] transition-colors hover:bg-[#1FA6A8]/10">
                              <span className="truncate">{en ? next.en : next.ar}</span>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={en ? "" : "-scale-x-100"}><path d="M9 18l6-6-6-6" /></svg>
                            </button>
                          ) : <span />}
                        </div>
                      )}
                    </article>
                  );
                })}
              </section>
            ))}

            {!query && (
              <div className="no-print rounded-2xl bg-gradient-to-br from-[#0F6C73] to-[#1FA6A8] px-6 py-8 text-center text-white shadow-sm">
                <p className="text-base font-extrabold">{t("جاهز للبدء؟", "Ready to start?")}</p>
                <p className="mt-1 text-sm text-white/85">{t("افتح لوحة التحكّم بجانب هذا الدليل وابدأ إدارة موقعك بثقة.", "Open the control panel beside this guide and start managing your site with confidence.")}</p>
                <Link href="/cms" target="_blank" rel="noopener" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-[#0F6C73] transition-transform hover:scale-[1.02]">
                  {t("فتح لوحة التحكّم", "Open the control panel")}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* زر العودة لأعلى */}
      {progress > 8 && (
        <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="no-print fixed bottom-6 end-6 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-[#0F6C73] text-white shadow-lg transition-colors hover:bg-[#1FA6A8]" aria-label={t("العودة لأعلى", "Back to top")}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 15l-6-6-6 6" /></svg>
        </button>
      )}

      {/* تكبير الصورة (Lightbox) */}
      {zoom && (
        <div onClick={() => setZoom(null)} className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <button onClick={() => setZoom(null)} className="absolute end-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25" aria-label={t("إغلاق", "Close")}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" onClick={(e) => e.stopPropagation()} className="max-h-[92vh] max-w-[95vw] rounded-xl shadow-2xl ring-1 ring-white/10" />
        </div>
      )}
    </div>
  );
}

// قائمة تحقّق شخصية — تُحفظ حالتها في متصفح المستخدم فقط (localStorage)
function Checklist({ id, items, en, t }: { id: string; items: { ar: string; en: string }[]; en: boolean; t: (ar: string, e: string) => string }) {
  const key = `oboor_guide_checklist_${id}`;
  const [done, setDone] = useState<boolean[]>(() => items.map(() => false));
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) setDone(items.map((_, i) => !!arr[i]));
      }
    } catch {}
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const toggle = (i: number) =>
    setDone((prev) => {
      const next = prev.map((v, j) => (j === i ? !v : v));
      try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
      return next;
    });
  const count = done.filter(Boolean).length;
  const pct = Math.round((count / items.length) * 100);
  return (
    <div className="mt-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#e6eff0] sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-extrabold text-[#0F6C73]">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>
          {t("قائمة تحقّق سريعة", "Quick checklist")}
        </p>
        <span className="text-xs font-bold text-ink-soft">{loaded ? `${count}/${items.length}` : ""}</span>
      </div>
      <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-[#eef4f5]">
        <div className="h-full rounded-full bg-gradient-to-r from-[#1FA6A8] to-[#0F6C73] transition-[width] duration-300" style={{ width: `${loaded ? pct : 0}%` }} />
      </div>
      <ul className="space-y-1.5">
        {items.map((it, i) => (
          <li key={i} className="break-inside-avoid">
            <button onClick={() => toggle(i)} className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-start text-sm transition-colors hover:bg-[#1FA6A8]/8">
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${done[i] ? "border-[#1FA6A8] bg-[#1FA6A8] text-white" : "border-[#cfe0e1] bg-white"}`}>
                {done[i] && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>}
              </span>
              <span className={done[i] ? "text-ink-soft line-through" : "text-ink"}>{en ? it.en : it.ar}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="no-print mt-2 px-2 text-[11px] text-ink-soft">{t("تُحفظ حالتك في هذا المتصفح فقط.", "Your progress is saved in this browser only.")}</p>
    </div>
  );
}
