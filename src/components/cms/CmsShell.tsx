"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { clearToken, getToken, getMe, type CmsUser } from "@/lib/cms/api";
import { canOpen, storeUser } from "@/lib/cms/perms";
import { useCmsLang, type CmsLang } from "@/lib/cms/i18n";
import { useHashScroll } from "@/lib/cms/hashScroll";

type NavItem = { label: string; label_en: string; href: string; icon: keyof typeof ICONS; newTab?: boolean };
type NavGroup = { title: string; title_en: string; items: NavItem[] };

const NAV: NavGroup[] = [
  {
    title: "الرئيسية", title_en: "Home",
    items: [
      { label: "لوحة التحكّم", label_en: "Dashboard", href: "/cms", icon: "grid" },
      { label: "التحليلات", label_en: "Analytics", href: "/cms/analytics", icon: "chart" },
    ],
  },
  {
    title: "الطلبات والرسائل", title_en: "Requests & Messages",
    items: [
      { label: "رسائل التواصل", label_en: "Contact Messages", href: "/cms/submissions/contact", icon: "mail" },
      { label: "الشكاوى", label_en: "Complaints", href: "/cms/submissions/complaint", icon: "alert" },
      { label: "طلبات الالتحاق", label_en: "Admission Requests", href: "/cms/submissions/admission", icon: "userPlus" },
      { label: "طلبات التوظيف", label_en: "Job Applications", href: "/cms/submissions/career", icon: "briefcase" },
      { label: "نتائج التقييم", label_en: "Assessment Results", href: "/cms/submissions/assessment", icon: "clipboard" },
    ],
  },
  {
    title: "صفحات الموقع", title_en: "Site Pages",
    items: [
      { label: "الصفحة الرئيسية", label_en: "Home Page", href: "/cms/home", icon: "home" },
      { label: "عن عبور (من نحن)", label_en: "About Oboor", href: "/cms/content/sections?page=about", icon: "info" },
      { label: "إعلامنا (الأخبار والمقالات)", label_en: "Media (News & Articles)", href: "/cms/content/news", icon: "news" },
      { label: "برامجنا التمكينية: البرامج", label_en: "Programs", href: "/cms/content/programs", icon: "cap" },
      { label: "برامجنا التمكينية: الخدمات العيادية", label_en: "Clinical Services", href: "/cms/content/services", icon: "health" },
      { label: "برامجنا التمكينية: التقنيات", label_en: "Techniques", href: "/cms/content/techniques", icon: "chip" },
      { label: "طلب التحاق", label_en: "Admission", href: "/cms/content/sections?page=admission", icon: "clipboard" },
      { label: "مراكزنا (الفروع)", label_en: "Our Centers (Branches)", href: "/cms/content/branches", icon: "pin" },
      { label: "رُوّادنا (الأخصائيون)", label_en: "Our Pioneers (Specialists)", href: "/cms/content/specialists", icon: "user" },
      { label: "أبطال عبور (قصص النجاح)", label_en: "Oboor’s Champions (Success Stories)", href: "/cms/content/success", icon: "star" },
      { label: "التقييم", label_en: "Assessment", href: "/cms/assessment", icon: "clipboard" },
      { label: "انضم إلينا (الوظائف)", label_en: "Join Us (Careers)", href: "/cms/content/careers", icon: "megaphone" },
      { label: "خذ الخطوة لعبور (التواصل)", label_en: "Take the Step (Contact)", href: "/cms/contact", icon: "mail" },
    ],
  },
  {
    title: "الرئيسية والإعدادات", title_en: "Sections & Settings",
    items: [
      { label: "أقسام الصفحات", label_en: "Page Sections", href: "/cms/content/sections", icon: "layers" },
      { label: "إعدادات الموقع", label_en: "Site Settings", href: "/cms/settings", icon: "cog" },
      { label: "المستخدمون والصلاحيات", label_en: "Users & Permissions", href: "/cms/users", icon: "users" },
      { label: "حسابي", label_en: "My Account", href: "/cms/account", icon: "account" },
      { label: "دليل الاستخدام", label_en: "User Guide", href: "/cms/guide", icon: "book", newTab: true },
    ],
  },
];

// يربط الشاشة الحالية بقسم الدليل المطابق (مساعدة سياقية)
function guideAnchor(pathname: string): string {
  const map: [string, string][] = [
    ["/cms/content/branches", "site-branches"],
    ["/cms/content/specialists", "site-specialists"],
    ["/cms/content/success", "site-success"],
    ["/cms/content/news", "site-news"],
    ["/cms/content/careers", "site-careers"],
    ["/cms/content/programs", "site-programs"],
    ["/cms/content/services", "site-programs"],
    ["/cms/content/techniques", "site-programs"],
    ["/cms/content/sections", "page-text"],
    ["/cms/analytics", "analytics-overview"],
    ["/cms/settings", "settings"],
    ["/cms/contact", "site-contact"],
    ["/cms/assessment", "site-assessment"],
    ["/cms/submissions/complaint", "complaints"],
    ["/cms/submissions/contact", "tickets"],
    ["/cms/submissions/assessment", "assessment-followup"],
    ["/cms/submissions/admission", "admission-requests"],
    ["/cms/submissions", "submissions"],
    ["/cms/account", "account"],
    ["/cms/users", "users"],
    ["/cms/home", "site-home"],
  ];
  for (const [prefix, anchor] of map) if (pathname.startsWith(prefix)) return anchor;
  return "dashboard"; // لوحة التحكّم أو أي صفحة أخرى ← قسم لوحة التحكّم الرئيسية
}

export default function CmsShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  // روابط مباشرة لأقسام الصفحات (/cms/account#email-settings): نمرّر للقسم بعد تحميل محتواه
  useHashScroll(true, pathname);
  const { lang, dir, setLang } = useCmsLang();
  const en = lang === "en";
  const t = (ar: string, e: string) => (en ? e : ar);
  const [user, setUser] = useState<CmsUser | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!getToken()) {
      router.replace(`/cms/login?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`); // يرجع لنفس القسم بعد الدخول
      return;
    }
    try {
      const u = localStorage.getItem("oboor_cms_user");
      if (u) setUser(JSON.parse(u));
    } catch {}
    setReady(true);
    // تحديث بيانات المستخدم وصلاحياته من السيرفر (لو الصلاحية اتغيّرت أو اتشالت ⇒ تنعكس فورًا)
    getMe()
      .then(({ user: fresh }) => {
        if (!fresh.role) {
          clearToken();
          localStorage.removeItem("oboor_cms_user");
          router.replace("/cms/login");
          return;
        }
        storeUser(fresh);
        setUser(fresh);
      })
      .catch(() => {});
  }, [router]);

  // فلترة عناصر القائمة بالبحث (بلغة اللوحة)
  const lbl = (it: NavItem) => (en ? it.label_en : it.label);
  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    // كل مستخدم يشوف الأقسام المسموحة لدوره بس
    const allowed = NAV.map((g) => ({ ...g, items: g.items.filter((it) => canOpen(user, it.href)) })).filter((g) => g.items.length);
    if (!term) return allowed;
    return allowed.map((g) => ({ ...g, items: g.items.filter((it) => (en ? it.label_en : it.label).toLowerCase().includes(term)) })).filter((g) => g.items.length);
  }, [q, en, user]);
  const pageAllowed = canOpen(user, pathname);

  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center bg-[#F7FAFA] text-[#0F6C73]">{t("جارٍ التحميل…", "Loading…")}</div>;
  }

  const logout = () => {
    clearToken();
    localStorage.removeItem("oboor_cms_user");
    router.replace("/cms/login");
  };

  return (
    <div dir={dir} className="flex min-h-screen overflow-x-clip bg-[#F7FAFA] text-ink">
      {/* Sidebar (فاتح بلمسات تركوازية — حسب تصميم الديزاينر) */}
      <aside className={`fixed inset-y-0 z-40 flex w-72 transform flex-col border-[#e6eff0] bg-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:self-start lg:translate-x-0 ${en ? "left-0 border-e" : "right-0 border-s"} ${open ? "translate-x-0" : `${en ? "-translate-x-full" : "translate-x-full"} lg:translate-x-0`}`}>
        {/* Brand */}
        <div className="flex items-center gap-3 px-6 pb-3 pt-6">
          <Image src="/logo.png" alt="عبور" width={140} height={92} className="h-12 w-auto object-contain" priority />
          <div className="ms-auto flex items-center gap-1.5 text-[11px] font-semibold text-[#0F6C73]/70">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" /></svg>
            {t("إدارة الموقع", "Site Admin")}
          </div>
        </div>
        {/* Search */}
        <div className="px-4 pb-3">
          <div className="flex items-center gap-2 rounded-xl border border-[#e6eff0] bg-[#F7FAFA] px-3 py-2.5">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-[#0F6C73]/50"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("ابحث في الأقسام والصفحات…", "Search sections and pages…")} className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-[#0F6C73]/40" />
          </div>
        </div>
        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-3 pb-6">
          {groups.map((group) => (
            <div key={group.title} className="mb-5">
              <p className="px-3 pb-2 text-[11px] font-bold tracking-wide text-[#0F6C73]/45">{en ? group.title_en : group.title}</p>
              <ul className="space-y-1">
                {group.items.map((it) => {
                  const active = pathname === it.href || (it.href !== "/cms" && pathname.startsWith(it.href));
                  return (
                    <li key={it.href}>
                      <Link
                        href={it.href}
                        target={it.newTab ? "_blank" : undefined}
                        rel={it.newTab ? "noopener" : undefined}
                        onClick={() => setOpen(false)}
                        className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${active ? "bg-[#1FA6A8]/12 font-bold text-[#0F6C73]" : "text-ink-soft hover:bg-[#1FA6A8]/8 hover:text-[#0F6C73]"}`}
                      >
                        {active && <span className="absolute inset-y-2 start-0 w-1 rounded-full bg-[#1FA6A8]" />}
                        <span className={`shrink-0 ${active ? "text-[#1FA6A8]" : "text-[#0F6C73]/55 group-hover:text-[#1FA6A8]"}`}>{ICONS[it.icon]}</span>
                        {lbl(it)}
                        {it.newTab && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="ms-auto shrink-0 opacity-50"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3" /></svg>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {groups.length === 0 && <p className="px-3 text-xs text-ink-soft">{t(`لا نتائج لـ«${q}»`, `No results for "${q}"`)}</p>}
        </nav>
      </aside>

      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-[#e6eff0] bg-white/90 px-3 py-3 backdrop-blur sm:gap-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button onClick={() => setOpen((v) => !v)} className="shrink-0 rounded-lg p-2 text-[#0F6C73] hover:bg-[#1FA6A8]/10 lg:hidden" aria-label={t("القائمة", "Menu")}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M3 12h18M3 18h18" strokeLinecap="round" /></svg>
            </button>
            {pathname !== "/cms" && (
              <button onClick={() => router.back()} className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#e6eff0] px-2.5 py-2 text-xs font-semibold text-[#0F6C73] transition-colors hover:bg-[#1FA6A8]/10 sm:px-3" aria-label={t("رجوع للصفحة السابقة", "Back to previous page")} title={t("رجوع للصفحة السابقة", "Back to previous page")}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={en ? "" : "-scale-x-100"}><path d="M9 18l6-6-6-6" /></svg>
                <span className="hidden sm:inline">{t("رجوع", "Back")}</span>
              </button>
            )}
          </div>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {/* مساعدة سياقية — تفتح قسم الدليل المطابق للشاشة الحالية */}
            <Link
              href={`/cms/guide#${guideAnchor(pathname)}`}
              target="_blank"
              rel="noopener"
              className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#e6eff0] px-2.5 py-2 text-xs font-bold text-[#0F6C73] transition-colors hover:bg-[#1FA6A8]/10 sm:px-3"
              aria-label={t("مساعدة: افتح قسم الدليل الخاص بهذه الصفحة", "Help: open this page's guide section")}
              title={t("مساعدة لهذه الصفحة", "Help for this page")}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" /></svg>
              <span className="hidden sm:inline">{t("مساعدة", "Help")}</span>
            </Link>
            {/* تبديل لغة اللوحة */}
            <button
              onClick={() => setLang(en ? "ar" : "en")}
              className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#e6eff0] px-2.5 py-2 text-xs font-bold text-[#0F6C73] transition-colors hover:bg-[#1FA6A8]/10 sm:px-3"
              aria-label={t("تغيير لغة اللوحة", "Change panel language")}
              title={t("English", "العربية")}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></svg>
              {en ? "العربية" : "EN"}
            </button>
            {/* بلوك المستخدم — رابط لصفحة «حسابي» (الاسم يُخفى على الشاشات الصغيرة) */}
            <Link href="/cms/account" title={t("حسابي", "My Account")} className="flex items-center gap-2 rounded-xl px-1.5 py-1 transition-colors hover:bg-[#1FA6A8]/8 sm:gap-3">
              <div className="hidden min-w-0 text-end sm:block">
                <p className="truncate text-sm font-bold leading-tight">{user?.name || "—"}</p>
                <p className="text-[11px] text-ink-soft">{user?.role_label ? (user.role_label.startsWith(user.name) ? user.username : (en ? user.role_label_en : user.role_label)) : t("مدير النظام", "System Administrator")}</p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1FA6A8]/12 text-sm font-bold text-[#0F6C73]">{(user?.name || (en ? "A" : "ع")).charAt(0)}</span>
            </Link>
            <button onClick={logout} className="shrink-0 rounded-lg p-2 text-ink-soft transition-colors hover:bg-red-50 hover:text-red-600" aria-label={t("تسجيل الخروج", "Log out")} title={t("تسجيل الخروج", "Log out")}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={en ? "" : "-scale-x-100"}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-x-clip p-4 sm:p-5 lg:p-8">
          {pageAllowed ? children : (
            <div className="mx-auto mt-16 max-w-md rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-[#e6eff0]">
              <p className="text-lg font-extrabold text-ink">{t("ليس لديك صلاحية لهذا القسم", "You don't have access to this section")}</p>
              <p className="mt-2 text-sm leading-7 text-ink-muted">{t("هذا القسم غير متاح لحسابك. إذا كنت بحاجة إلى صلاحية الوصول إليه، فتواصل مع فريق تقنية المعلومات.", "This section isn't available for your account. If you need access, contact the IT team.")}</p>
              <Link href="/cms" className="mt-5 inline-block rounded-xl bg-[#1FA6A8] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0F6C73]">{t("العودة للوحة التحكّم", "Back to dashboard")}</Link>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

const ICONS: Record<string, React.ReactNode> = {
  info: <Svg><circle cx="12" cy="12" r="9" /><path d="M12 16v-4M12 8h.01" /></Svg>,
  home: <Svg><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M9 22V12h6v10" /></Svg>,
  grid: <Svg><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></Svg>,
  chart: <Svg><path d="M3 3v18h18" /><rect x="7" y="12" width="3" height="5" rx="1" /><rect x="12" y="8" width="3" height="9" rx="1" /><rect x="17" y="5" width="3" height="12" rx="1" /></Svg>,
  mail: <Svg><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></Svg>,
  alert: <Svg><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></Svg>,
  users: <Svg><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></Svg>,
  userPlus: <Svg><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M19 8v6M22 11h-6" /></Svg>,
  briefcase: <Svg><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></Svg>,
  clipboard: <Svg><rect x="8" y="3" width="8" height="4" rx="1" /><path d="M9 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3" /></Svg>,
  news: <Svg><path d="M4 4h13v16H6a2 2 0 0 1-2-2z" /><path d="M17 8h3v10a2 2 0 0 1-2 2M8 8h5M8 12h5M8 16h3" /></Svg>,
  cap: <Svg><path d="M22 10L12 5 2 10l10 5 10-5z" /><path d="M6 12v5c0 1 2.7 2.5 6 2.5s6-1.5 6-2.5v-5" /></Svg>,
  health: <Svg><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></Svg>,
  chip: <Svg><rect x="6" y="6" width="12" height="12" rx="2" /><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" /></Svg>,
  pin: <Svg><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></Svg>,
  user: <Svg><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></Svg>,
  star: <Svg><path d="M12 3l2.9 6.3 6.6.6-5 4.4 1.5 6.4L12 17.8 6 21l1.5-6.4-5-4.4 6.6-.6z" /></Svg>,
  megaphone: <Svg><path d="M3 11l16-7v16L3 13zM3 11v2M8 13v6l4-1" /></Svg>,
  layers: <Svg><path d="M12 2l9 5-9 5-9-5z" /><path d="M3 12l9 5 9-5M3 17l9 5 9-5" /></Svg>,
  book: <Svg><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></Svg>,
  account: <Svg><circle cx="12" cy="12" r="9" /><circle cx="12" cy="10" r="3" /><path d="M6.2 18.3a6 6 0 0 1 11.6 0" /></Svg>,
  cog: <Svg><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 0 1-4 0v-.1A1.6 1.6 0 0 0 7 19.4a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3 14a2 2 0 0 1 0-4h.1A1.6 1.6 0 0 0 4.6 7a1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 10 3.6 2 2 0 0 1 14 3.6a1.6 1.6 0 0 0 2.7-1.1L17 2a2 2 0 0 1 4 0v.1A1.6 1.6 0 0 0 22 4.6" /></Svg>,
};

function Svg({ children }: { children: React.ReactNode }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
}
