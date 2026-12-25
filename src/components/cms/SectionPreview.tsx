"use client";

import { SHOW_BRANCH_MANAGER } from "@/lib/flags";
import { useEffect, useState } from "react";
import { CMS_ICONS } from "@/lib/cms/icons";
import { distinctIcons, iconByKey } from "@/lib/areaIcon";
import { listCollection, type CmsItem } from "@/lib/cms/api";
import { isVideo } from "@/lib/media";

// معاينات حيّة لأقسام الصفحة داخل الـCMS — تعرض السكشن «كما يظهر على الموقع» بشكله
// الحقيقي (كل العناصر مع بعض)، وتتحدّث لحظياً مع كل حرف قبل الحفظ.

function highlight(text: string, cls = "text-brand") {
  const parts = text.split("**");
  return parts.map((p, i) => (i % 2 === 1 ? <span key={i} className={cls}>{p}</span> : <span key={i}>{p}</span>));
}

export type Badge = { label: string; value: string };
export type PItem = {
  tagline: string; title: string; text: string; value: string;
  icon: string; image: string; bullets: string[]; badges: Badge[];
  // نصوص الواجهة (أزرار/حقول/رسائل…): نوع العنصر واسمه الودّي — لمعاينة مناسبة لكل نوع
  kind?: string; label?: string;
};

// ===== قسم التواصل السفلي (CTA) =====
function CtaCard({ lang, it, primary }: { lang: "ar" | "en"; it: PItem; primary?: string }) {
  const en = lang === "en";
  const badge = it.tagline || (en ? "Customer service available around the clock" : "خدمة العملاء متاحة على مدار الساعة");
  return (
    <div dir={en ? "ltr" : "rtl"} className="overflow-hidden rounded-xl bg-gradient-to-br from-[#0e4048] via-[#1a6c75] to-[#0e4048] px-4 py-6 text-center">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-white/90">
        <span className="h-1.5 w-1.5 rounded-full bg-success" />{badge}
      </span>
      <h4 className="mt-3 text-lg font-extrabold leading-snug text-white">
        {it.title ? highlight(it.title, "text-emerald-300") : <span className="text-white/40">{en ? "CTA heading" : "عنوان الـCTA"}</span>}
      </h4>
      <p className="mx-auto mt-2 max-w-md text-[11px] leading-5 text-white/75">{it.text}</p>
      {it.bullets.length > 0 && (
        <div className="mx-auto mt-3 grid w-fit grid-cols-2 gap-x-5 gap-y-1.5 text-start">
          {it.bullets.map((b, i) => <span key={i} className="flex items-center gap-1.5 text-[11px] text-white/85"><span className="h-1 w-1 rounded-full bg-success" />{b}</span>)}
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <span className="rounded-lg bg-brand px-3 py-1.5 text-[11px] font-semibold text-white">{primary || (en ? "Apply Now" : "طلب التحاق")}</span>
        <span className="rounded-lg bg-[#2ba73e] px-3 py-1.5 text-[11px] font-semibold text-white">{en ? "WhatsApp" : "واتساب"}</span>
        <span className="rounded-lg bg-white px-3 py-1.5 text-[11px] font-semibold text-ink">{en ? "Nearest Branch" : "أقرب فرع"}</span>
      </div>
    </div>
  );
}

// ===== شريط تبويبات/تصنيفات (news categories, programs tabs) =====
function TabsBar({ lang, items }: { lang: "ar" | "en"; items: PItem[] }) {
  return (
    <div dir={lang === "en" ? "ltr" : "rtl"} className="rounded-xl bg-white p-4 text-start shadow-sm ring-1 ring-line">
      <div className="flex flex-wrap gap-2">
        {items.map((it, i) => (
          <span key={i} className={`rounded-full px-4 py-1.5 text-[12px] font-bold ${i === 0 ? "bg-brand text-white" : "border border-line bg-white text-ink-soft"}`}>
            {it.title || "—"}
          </span>
        ))}
      </div>
    </div>
  );
}

// ===== شبكة كروت المميزات (أبيض + أيقونة) =====
function FeatureGrid({ lang, items }: { lang: "ar" | "en"; items: PItem[] }) {
  return (
    <div dir={lang === "en" ? "ltr" : "rtl"} className="grid gap-3 rounded-xl bg-surface/40 p-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((it, i) => (
        <div key={i} className="rounded-2xl border border-line bg-white p-4 text-center shadow-sm">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-brand/10 text-brand">{CMS_ICONS[it.icon] ?? CMS_ICONS.star}</span>
          <h4 className="mt-2 text-sm font-bold text-ink">{it.title || "—"}</h4>
          <p className="mt-1 text-[11px] leading-5 text-ink-muted">{it.text}</p>
        </div>
      ))}
    </div>
  );
}

// ===== كروت الانضمام (Teal) =====
function JoinGrid({ lang, items }: { lang: "ar" | "en"; items: PItem[] }) {
  return (
    <div dir={lang === "en" ? "ltr" : "rtl"} className="grid gap-3 rounded-xl bg-[#f3f9f9] p-4 sm:grid-cols-2">
      {items.map((it, i) => (
        <div key={i} className="flex flex-col items-center rounded-2xl bg-brand p-4 text-center text-white shadow-sm">
          <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#e8f7f9] text-brand">{CMS_ICONS[it.icon] ?? CMS_ICONS.growth}</span>
          <h4 className="mt-2 text-[14px] font-bold">{it.title || "—"}</h4>
          <p className="mt-1 text-[12px] leading-5 text-white/90">{it.text}</p>
        </div>
      ))}
    </div>
  );
}

// ===== صف الأرقام =====
function StatsRow({ lang, items }: { lang: "ar" | "en"; items: PItem[] }) {
  // عناصر الأرقام (لها قيمة) وعناصر العنوان (عنوان/وصف بلا قيمة — مثل ترويسة قسم الأرقام)
  const nums = items.filter((it) => String(it.value ?? "").trim() !== "");
  const heads = items.filter((it) => String(it.value ?? "").trim() === "" && (it.title || it.text));
  if (!nums.length && !heads.length) return null;
  return (
    <div dir={lang === "en" ? "ltr" : "rtl"} className="space-y-3">
      {heads.map((it, i) => (
        <div key={"h" + i} className="text-center">
          {it.title && <h3 className="text-lg font-extrabold text-ink">{highlight(it.title)}</h3>}
          {it.text && <p className="mt-1 text-[12px] leading-6 text-ink-muted">{it.text}</p>}
        </div>
      ))}
      {nums.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-6 rounded-xl bg-white p-5 shadow-sm ring-1 ring-line">
          {nums.map((it, i) => (
            <div key={i} className="flex items-center gap-3">
              {it.icon && <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand/10 text-brand">{CMS_ICONS[it.icon]}</span>}
              <div className="text-start">
                <p className="text-2xl font-extrabold text-brand" dir="ltr">{it.value || "0"}</p>
                <p className="text-[11px] text-ink-muted">{it.title}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ===== الخطوات المرقّمة =====
function StepsRow({ lang, items }: { lang: "ar" | "en"; items: PItem[] }) {
  return (
    <div dir={lang === "en" ? "ltr" : "rtl"} className="grid gap-3 rounded-xl bg-[#0e3a41] p-5 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((it, i) => (
        <div key={i} className="text-center">
          <span className="relative mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand text-white">
            {CMS_ICONS[it.icon] ?? CMS_ICONS.star}
            <span className="absolute -end-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px] font-bold text-brand">{items.length - i}</span>
          </span>
          <h4 className="mt-2 text-[13px] font-bold text-white">{it.title || "—"}</h4>
          <p className="mt-1 text-[11px] leading-5 text-white/70">{it.text}</p>
        </div>
      ))}
    </div>
  );
}

// ===== شبكة صور المعرض =====
function GalleryGrid({ items }: { items: PItem[] }) {
  const imgs = items.filter((it) => it.image);
  // لا صور في هذا القسم (صور المعرض تُدار من قسم منفصل) — نعرض العنوان/الوسم بدل صندوق فارغ
  if (!imgs.length) {
    const heads = items.filter((it) => it.title || it.text);
    if (!heads.length) return null;
    return (
      <div className="space-y-1 text-center">
        {heads.map((it, i) => (
          <div key={i}>
            {it.title && (i === heads.length - 1
              ? <h3 className="text-lg font-extrabold text-ink">{highlight(it.title)}</h3>
              : <p className="text-[12px] font-bold text-brand">{it.title}</p>)}
            {it.text && <p className="mt-1 text-[12px] leading-6 text-ink-muted">{it.text}</p>}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface/40 p-3">
      {imgs.map((it, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={it.image} alt="" className="h-24 w-full rounded-lg object-contain bg-surface ring-1 ring-line" />
      ))}
    </div>
  );
}

// ===== ترويسة قسم عامة (سطر علوي + عنوان + نص + صورة + نقاط + بادچات) =====
function HeadingCard({ lang, it, itemKey }: { lang: "ar" | "en"; it: PItem; itemKey?: string }) {
  const en = lang === "en";
  // نصّ الأقسام العامة يُخزَّن في text (أسطر) أو data (قائمة فقرات) — نعرضهما كفقرات عادية مثل الموقع
  const paragraphs = [
    ...(it.text ? it.text.split("\n").filter((p) => p.trim() !== "") : []),
    ...it.bullets.filter((b) => b.trim() !== ""),
  ];
  const isPill = itemKey === "badge" && it.title && !it.text && !it.image && it.bullets.length === 0;
  if (isPill) {
    return (
      <div dir={en ? "ltr" : "rtl"} className="rounded-xl bg-white p-4 text-center shadow-sm ring-1 ring-line">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-4 py-1.5 text-xs font-bold text-brand-dark"><span className="h-1.5 w-1.5 rounded-full bg-success" />{it.title}</span>
      </div>
    );
  }
  // السطر العلوي بشكل الخط (— نص) زي TagLine بالموقع
  const eyebrow = it.tagline ? <span className="flex items-center gap-2 text-[11px] font-bold text-brand"><span className="h-px w-5 shrink-0 bg-brand" />{it.tagline}</span> : null;
  const heading = it.title ? <h4 className="mt-2 text-xl font-extrabold leading-snug text-ink">{highlight(it.title)}</h4> : null;
  const paras = paragraphs.map((p, i) => <p key={i} className="mt-2 text-[12px] leading-6 text-ink-muted">{p}</p>);

  // فيه صورة ⇒ عمودين (نص + صورة) زي أقسام «عن عبور»؛ من غير صورة ⇒ عمود واحد
  if (it.image) {
    return (
      <div dir={en ? "ltr" : "rtl"} className="grid items-center gap-4 rounded-xl bg-white p-4 text-start shadow-sm ring-1 ring-line sm:grid-cols-2">
        <div>{eyebrow}{heading}{paras}</div>
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={it.image} alt="" className="h-44 w-full rounded-2xl object-contain bg-surface" />
          {it.badges.map((bd, i) => (
            <span key={i} className={`absolute rounded-xl bg-white/95 px-2 py-1 text-[10px] font-semibold shadow-sm ${i === 0 ? "end-2 top-2" : "start-2 bottom-2"}`}>{bd.value && <span className="text-brand">{bd.value} </span>}{bd.label}</span>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div dir={en ? "ltr" : "rtl"} className="rounded-xl bg-white p-4 text-start shadow-sm ring-1 ring-line">
      {eyebrow}{heading}{paras}
      {it.badges.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {it.badges.map((bd, i) => <span key={i} className="rounded-lg bg-brand/5 px-2.5 py-1 text-[11px] font-semibold text-ink ring-1 ring-line">{bd.value && <span className="text-brand">{bd.value} </span>}{bd.label}</span>)}
        </div>
      )}
    </div>
  );
}

// ===== كارت CTA السفلي في صفحة «عن عبور» — كارت أفقي فاتح بأيقونة دبوس (يطابق الموقع) =====
function AboutCta({ lang, it }: { lang: "ar" | "en"; it: PItem }) {
  const en = lang === "en";
  return (
    <div dir={en ? "ltr" : "rtl"} className="flex flex-col items-center justify-between gap-4 rounded-2xl bg-[#e8f7f9] p-5 sm:flex-row">
      <div className="flex items-center gap-3 text-start">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-white">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 12-9 12s-9-5-9-12a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
        </span>
        <div>
          <p className="text-sm font-bold text-ink">{it.title || (en ? "Heading" : "العنوان")}</p>
          {it.text && <p className="mt-0.5 text-[12px] text-ink-muted">{it.text}</p>}
        </div>
      </div>
      <span className="flex shrink-0 items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-[12px] font-semibold text-white">{it.tagline || (en ? "Take the First Step to Oboor" : "خذ الخطوة لعبور")}</span>
    </div>
  );
}

// ===== هيرو صفحة «عن عبور» — عمودين: نص (سطر علوي + عنوان + فقرة) + صورة بشارتين =====
function AboutHero({ lang, it }: { lang: "ar" | "en"; it: PItem }) {
  const en = lang === "en";
  return (
    <div dir={en ? "ltr" : "rtl"} className="grid items-center gap-4 rounded-xl bg-gradient-to-b from-[#ebf7f9] to-white p-4 shadow-sm ring-1 ring-line sm:grid-cols-2">
      <div className="text-start">
        {it.title && <p className="flex items-center gap-2 text-[11px] font-bold text-brand"><span className="h-px w-5 shrink-0 bg-brand" />{it.title}</p>}
        <h4 className="mt-2 text-2xl font-extrabold text-ink">{highlight(it.tagline || (en ? "About **Oboor**" : "عن **عبور**"))}</h4>
        {it.text && <p className="mt-2 text-[12px] leading-6 text-ink-muted">{it.text}</p>}
      </div>
      <div className="relative">
        {it.image
          ? (/* eslint-disable-next-line @next/next/no-img-element */ <img src={it.image} alt="" className="h-44 w-full rounded-2xl object-contain bg-surface" />)
          : <div className="h-44 w-full rounded-2xl bg-brand/20" />}
        {it.badges.map((bd, i) => (
          <span key={i} className={`absolute rounded-xl bg-white px-2.5 py-1.5 text-[10px] shadow ${i === 0 ? "end-2 top-2" : "start-2 top-1/2"}`}>
            {bd.label && <span className="block text-[9px] text-ink-soft">{bd.label}</span>}
            <b className="text-ink">{bd.value}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

// ===== كارت «رسالتنا» في عن عبور — كارت غامق بأيقونة هدف + زر =====
function MissionCard({ lang, it }: { lang: "ar" | "en"; it: PItem }) {
  const en = lang === "en";
  return (
    <div dir={en ? "ltr" : "rtl"} className="rounded-3xl bg-gradient-to-bl from-brand-deep to-[#0a2329] p-5 text-start text-white">
      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand/20 text-brand"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" /></svg></span>
      <p className="mt-3 text-[12px] text-brand">{it.tagline || (en ? "Our Mission" : "رسالتنا")}</p>
      <h4 className="mt-1 text-base font-extrabold">{it.title || "—"}</h4>
      {it.text && <p className="mt-2 text-[12px] leading-6 text-white/75">{it.text}</p>}
      <span className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-[12px] font-semibold text-white">{en ? "View Services" : "عرض الخدمات"}</span>
    </div>
  );
}

// ===== كارت «رؤيتنا» في عن عبور — كارت فاتح بأيقونة عين =====
function VisionCard({ lang, it }: { lang: "ar" | "en"; it: PItem }) {
  const en = lang === "en";
  return (
    <div dir={en ? "ltr" : "rtl"} className="rounded-3xl bg-[#e8f7f9] p-5 text-start">
      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-brand shadow-sm"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg></span>
      <p className="mt-3 text-[12px] text-brand-dark">{it.tagline || (en ? "Our Vision" : "رؤيتنا")}</p>
      <h4 className="mt-1 text-base font-extrabold text-ink">{it.title || "—"}</h4>
      {it.text && <p className="mt-2 text-[12px] leading-6 text-ink-muted">{it.text}</p>}
    </div>
  );
}

// ===== قسم «نبذة عن البرامج» في عن عبور — عنوان + كروت (أيقونة + عنوان + وصف) =====
function AboutPrograms({ lang, items, itemKeys }: { lang: "ar" | "en"; items: PItem[]; itemKeys?: string[] }) {
  const en = lang === "en";
  const headIdx = (itemKeys ?? []).findIndex((k) => k === "about-programs" || !/prog/.test(k));
  const hi = headIdx < 0 ? 0 : headIdx;
  const head = items[hi];
  const cards = items.filter((_, i) => i !== hi);
  return (
    <div dir={en ? "ltr" : "rtl"} className="rounded-xl bg-white p-4 text-start shadow-sm ring-1 ring-line">
      {head?.title && <h4 className="text-lg font-extrabold text-ink">{highlight(head.title)}</h4>}
      {head?.text && <p className="mt-1 text-[12px] leading-6 text-ink-muted">{head.text}</p>}
      {cards.length > 0 && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {cards.map((c, i) => (
            <div key={i} className="flex items-start gap-2 rounded-2xl border border-line bg-white p-3 shadow-sm">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">{CMS_ICONS[c.icon] ?? CMS_ICONS.heart}</span>
              <div><h5 className="text-[13px] font-bold text-ink">{c.title || "—"}</h5>{c.text && <p className="mt-0.5 text-[11px] leading-5 text-ink-muted">{c.text}</p>}</div>
            </div>
          ))}
        </div>
      )}
      {head?.image && (/* eslint-disable-next-line @next/next/no-img-element */ <img src={head.image} alt="" className="mt-3 h-32 w-full rounded-2xl object-contain bg-surface" />)}
    </div>
  );
}

// ===== عناوين أقسام الأخبار (overview) — ترويسة + أيقونة شرارة + عنوان + وصف + «عرض الكل» =====
function OverviewHeads({ lang, items }: { lang: "ar" | "en"; items: PItem[] }) {
  const en = lang === "en";
  return (
    <div dir={en ? "ltr" : "rtl"} className="space-y-4 rounded-xl bg-white p-4 text-start shadow-sm ring-1 ring-line">
      {items.map((it, i) => (
        <div key={i} className="flex flex-wrap items-end justify-between gap-2 border-b border-line pb-3 last:border-0 last:pb-0">
          <div>
            {it.tagline && <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-brand">{it.tagline}<span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand/10"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z" /></svg></span></span>}
            <h4 className="mt-1 text-base font-extrabold text-ink">{it.title || "—"}</h4>
            {it.text && <p className="mt-1 text-[11px] leading-5 text-ink-muted">{it.text}</p>}
          </div>
          <span className="flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold text-brand">{en ? "View All" : "عرض الكل"} ›</span>
        </div>
      ))}
    </div>
  );
}

// ===== نصوص الواجهة: أزرار، حقول نماذج، رسائل، عناوين صغيرة، SEO — كل نوع بشكله على الموقع =====
function UiTexts({ lang, items, page }: { lang: "ar" | "en"; items: PItem[]; page?: string }) {
  const en = lang === "en";
  const cap = (it: PItem) => it.label ? <p className="mb-1 text-[10px] font-semibold text-ink-soft">{it.label}</p> : null;
  const one = (it: PItem, i: number) => {
    switch (it.kind) {
      case "button":
        return <div key={i}>{cap(it)}<span className="inline-flex rounded-xl bg-brand px-4 py-2 text-[12px] font-semibold text-white">{it.title || "—"}</span></div>;
      case "badge":
        return <div key={i}>{cap(it)}<span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-3 py-1 text-[11px] font-bold text-brand-dark"><span className="h-1.5 w-1.5 rounded-full bg-success" />{it.title || "—"}</span></div>;
      case "label":
        return <div key={i}>{cap(it)}<span className="text-[12px] font-semibold text-ink">{it.title || "—"}</span></div>;
      case "field":
        return (
          <div key={i}>
            {cap(it)}
            {it.title && <p className="mb-1 text-[12px] font-semibold text-ink">{it.title}</p>}
            {(it.text || !it.bullets.length) && <div className="rounded-lg border border-line bg-white px-3 py-2 text-[11px] text-ink-soft">{it.text || "…"}</div>}
            {it.bullets.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1">{it.bullets.map((b, j) => <span key={j} className="rounded-md border border-line bg-surface px-2 py-0.5 text-[10px] text-ink-muted">{b}</span>)}</div>}
          </div>
        );
      case "options":
        return (
          <div key={i}>
            {cap(it)}
            {it.bullets.length > 0
              ? <div className="flex flex-wrap gap-1">{it.bullets.map((b, j) => <span key={j} className="rounded-full border border-line bg-white px-2.5 py-0.5 text-[11px] text-ink-muted">{b}</span>)}</div>
              : <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-muted"><span className="h-3 w-3 rounded-full border-2 border-brand" />{it.title || "—"}</span>}
          </div>
        );
      case "message":
        return (
          <div key={i}>
            {cap(it)}
            <div className={`rounded-lg px-3 py-2 text-[11px] ${it.text ? "bg-brand/5 ring-1 ring-brand/15" : "bg-red-50 text-red-600"}`}>
              {it.title && <p className={`font-bold ${it.text ? "text-ink" : ""}`}>{it.title}</p>}
              {it.text && <p className="mt-0.5 leading-5 text-ink-muted">{it.text}</p>}
            </div>
          </div>
        );
      case "seo":
        return (
          <div key={i} className="rounded-lg bg-white p-3 ring-1 ring-line" dir={en ? "ltr" : "rtl"}>
            {cap(it)}
            <p className="text-[10px] text-[#1e6b2f]" dir="ltr">oboor.ido.sa › {page || ""}</p>
            <p className="mt-0.5 text-[14px] text-[#1a0dab]">{it.title || "—"}{it.title && !/عبور|Oboor/.test(it.title) ? (en ? " | Oboor" : " | عبور") : ""}</p>
            <p className="mt-0.5 text-[11px] leading-5 text-[#4d5156]">{it.text}</p>
          </div>
        );
      default:
        return <div key={i}>{cap(it)}<HeadingCard lang={lang} it={it} /></div>;
    }
  };
  return <div dir={en ? "ltr" : "rtl"} className="space-y-3 rounded-xl bg-surface/50 p-3 text-start ring-1 ring-line">{items.map(one)}</div>;
}

// ===== الموزّع على مستوى البلوك: يعرض السكشن كامل بشكله الحقيقي =====
export function BlockPreview({ block, items, lang, itemKeys, page }: { block: string; items: PItem[]; lang: "ar" | "en"; itemKeys?: string[]; page?: string }) {
  if (!items.length) return null;
  // شريط CTA: العنصر الرئيسي + زر خاص (إن وُجد عنصر زر في نفس القسم)
  if (block === "cta" && items.some((i) => i.kind)) {
    const main = items.find((i) => !i.kind);
    const btn = items.find((i) => i.kind === "button")?.title;
    return main ? (page === "about" ? <AboutCta lang={lang} it={main} /> : <CtaCard lang={lang} it={main} primary={btn} />) : <UiTexts lang={lang} items={items} page={page} />;
  }
  // نصوص الواجهة: كل العناصر لها نوع ⇒ معاينة بالنوع؛ خليط ⇒ معاينة القسم ثم النصوص المضافة
  const ui = items.map((it, i) => ({ it, k: itemKeys?.[i] })).filter((x) => x.it.kind);
  if (ui.length === items.length) return <UiTexts lang={lang} items={items} page={page} />;
  if (ui.length) {
    const rest = items.map((it, i) => ({ it, k: itemKeys?.[i] })).filter((x) => !x.it.kind);
    return (
      <div className="space-y-3">
        <BlockPreview block={block} page={page} lang={lang} items={rest.map((x) => x.it)} itemKeys={rest.map((x) => x.k ?? "")} />
        <UiTexts lang={lang} items={ui.map((x) => x.it)} page={page} />
      </div>
    );
  }
  if (block === "overview" && page === "news") return <OverviewHeads lang={lang} items={items} />;
  if (block === "hero" && page === "about") return <AboutHero lang={lang} it={items[0]} />;
  if (block === "mission" && page === "about") return <MissionCard lang={lang} it={items[0]} />;
  if (block === "vision" && page === "about") return <VisionCard lang={lang} it={items[0]} />;
  if (block === "programs" && page === "about") return <AboutPrograms lang={lang} items={items} itemKeys={itemKeys} />;
  if (block === "cta") return page === "about" ? <AboutCta lang={lang} it={items[0]} /> : <CtaCard lang={lang} it={items[0]} />;
  if (block === "categories" || block === "tabs") return <TabsBar lang={lang} items={items} />;
  if (block === "features") return <FeatureGrid lang={lang} items={items} />;
  if (block === "join_cards") return <JoinGrid lang={lang} items={items} />;
  if (block === "stats" || block === "profile_stats") return <StatsRow lang={lang} items={items} />;
  if (block === "steps") return <StepsRow lang={lang} items={items} />;
  if (block === "gallery") return <GalleryGrid items={items} />;
  // عام: كل عنصر ترويسة قسم (غالباً عنصر واحد؛ ولو أكثر تُعرض متتابعة)
  return (
    <div className="space-y-3">
      {items.map((it, i) => <HeadingCard key={i} lang={lang} it={it} itemKey={itemKeys?.[i]} />)}
    </div>
  );
}

// ===== معاينة مجموعة حقول داخل محرّر العنصر — تتكيّف مع نوع المحتوى =====
const EVENT_BASES = ["date", "time", "location", "audience", "seats", "reg_status"];
const EVENT_ICON: Record<string, string> = { date: "calendar", time: "clock", location: "target", audience: "team", seats: "clipboard" };
const LIST_BASES = ["body", "learn", "offers", "targets", "about_list", "target_list", "results", "distinctions", "stations", "training_areas", "journey", "gallery", "service_cards", "philosophy", "accreditations"];

function itemText(it: unknown, en: boolean): string {
  if (typeof it === "string") return it;
  if (it && typeof it === "object") {
    const o = it as Record<string, unknown>;
    const v = (en ? (o.text_en || o.title_en || o.label_en || o.name_en) : 0) || o.text_ar || o.title_ar || o.label_ar || o.name_ar || o.text || o.title || o.label || o.name;
    return typeof v === "string" ? v : "";
  }
  return "";
}

// ===== معاينة أقسام صفحة البرنامج (مطابقة لـ /programs/[slug]) =====
function ProgramGroupPreview({ bases, values, lang }: { bases: string[]; values: Record<string, unknown>; lang: "ar" | "en" }) {
  const en = lang === "en";
  const dir = en ? "ltr" : "rtl";
  const has = (b: string) => bases.includes(b);
  const ps = (base: string) => { const v = en ? (values[`${base}_en`] || values[`${base}_ar`]) : values[`${base}_ar`]; return typeof v === "string" ? v : ""; };
  const pl = (base: string): Record<string, unknown>[] => {
    const e = values[`${base}_en`], a = values[`${base}_ar`];
    const v = en ? ((Array.isArray(e) && e.length) ? e : a) : a;
    return Array.isArray(v) ? (v as Record<string, unknown>[]) : [];
  };
  const strs = (base: string) => pl(base).map((x) => (typeof x === "string" ? x : String((x as Record<string, unknown>)?.text ?? ""))).filter(Boolean);
  const progTitle = ps("title") || (en ? "Program name" : "اسم البرنامج");
  const rawImg = String(values.image_file || values.image || "");
  const img = rawImg ? (/^(https?:|data:|blob:|\/)/.test(rawImg) ? rawImg : "/" + rawImg.replace(/^\/+/, "")) : "";

  // 1) الهيرو — بادج وسط + عنوان + وصف (خلفية متدرّجة فاتحة)
  if (has("subtitle") || (has("title") && !has("about"))) {
    return (
      <div dir={dir} className="overflow-hidden rounded-2xl bg-gradient-to-b from-[#ebf7f9] to-white p-6 text-center ring-1 ring-line">
        <span className="inline-block rounded-full bg-white px-3 py-1 text-[11px] font-medium text-brand-dark shadow-sm ring-1 ring-line">{en ? "Our Empowerment Programs in Saudi Arabia" : "برامجنا التمكينية في المملكة"}</span>
        <h1 className="mt-3 text-lg font-extrabold text-ink">{ps("title") || progTitle}</h1>
        {ps("subtitle") && <p className="mx-auto mt-2 max-w-md text-[12px] leading-7 text-ink-muted">{ps("subtitle")}</p>}
      </div>
    );
  }

  // 2) نبذة عن البرنامج — صورة + عنوان «عن …» + فقرات (عمودان)
  if (has("about")) {
    const paras = strs("about");
    return (
      <div dir={dir} className="grid gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-line sm:grid-cols-2">
        <div className="relative h-40 overflow-hidden rounded-2xl bg-surface">
          {img
            ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={img} alt="" className="h-40 w-full object-contain bg-surface" />
            : <div className="flex h-40 items-center justify-center text-[11px] text-ink-soft">{en ? "No image" : "لا صورة"}</div>}
        </div>
        <div className="text-start">
          <h2 className="text-base font-extrabold text-ink">{en ? "About " : "عن "}{progTitle}</h2>
          <div className="mt-2 space-y-2">
            {paras.length ? paras.map((p, i) => <p key={i} className="text-[12px] leading-7 text-ink-muted">{p}</p>) : <p className="text-[11px] text-ink-soft">{en ? "No paragraphs yet" : "لا توجد فقرات بعد"}</p>}
          </div>
        </div>
      </div>
    );
  }

  // 3) فلسفة البرنامج — قسم داكن + بطاقات
  if (has("philosophy")) {
    const cards = strs("philosophy");
    return (
      <div dir={dir} className="rounded-2xl bg-gradient-to-bl from-[#003333] via-[#0f4a54] to-[#174646] p-5 text-start">
        <h2 className="text-base font-extrabold text-white">{en ? "Program " : "فلسفة "}<span className="text-brand">{en ? "Philosophy" : "البرنامج"}</span></h2>
        {ps("philosophy_intro") && <p className="mt-2 text-[12px] leading-7 text-white/75">{ps("philosophy_intro")}</p>}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {cards.length ? cards.map((c, i) => <div key={i} className="rounded-2xl border border-white/10 bg-[#124e5a] p-3 text-[12px] leading-7 text-white/85">{c}</div>) : <p className="text-[11px] text-white/60">{en ? "No cards yet" : "لا توجد بطاقات بعد"}</p>}
        </div>
      </div>
    );
  }

  // 4) معلومات البرنامج — ٣ بطاقات (المنهج + المدة + الفئة)
  if (has("methods") || has("duration") || has("target") || has("target_tags") || has("target_list")) {
    const methods = pl("methods");
    const duration = ps("duration");
    const target = ps("target");
    const tags = strs("target_tags");
    const tlist = strs("target_list");
    const Card = ({ icon, title, children }: { icon: string; title: string; children: React.ReactNode }) => (
      <div className="rounded-2xl border border-line border-t-4 border-t-brand bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2 border-b border-line pb-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">{CMS_ICONS[icon] ?? CMS_ICONS.star}</span>
          <h3 className="text-sm font-bold text-ink">{title}</h3>
        </div>
        {children}
      </div>
    );
    return (
      <div dir={dir} className="space-y-3 text-start">
        {methods.length > 0 && (
          <Card icon="book" title={en ? "Scientific Methodology" : "المنهج العلمي"}>
            <ul className="space-y-2">
              {methods.map((m, i) => { const name = en ? String(m.name_en || m.name || "") : String(m.name_ar || m.name || ""); const desc = en ? String(m.desc_en || m.desc || "") : String(m.desc_ar || m.desc || ""); return (
                <li key={i} className="border-e-2 border-brand pe-2">{name && <p className="text-[12px] font-bold text-ink">{name}</p>}{desc && <p className="text-[11px] text-ink-muted">{desc}</p>}</li>
              ); })}
            </ul>
          </Card>
        )}
        {duration && <Card icon="clock" title={en ? "Program Duration" : "مدة البرنامج"}><p className="text-[12px] leading-7 text-ink-muted">{duration}</p></Card>}
        {(target || tags.length > 0 || tlist.length > 0) && (
          <Card icon="team" title={en ? "Target Group" : "الفئة المستهدفة"}>
            {target && <p className="text-[12px] leading-7 text-ink-muted">{target}</p>}
            {tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{tags.map((tg, i) => <span key={i} className="rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-medium text-brand-dark">{tg}</span>)}</div>}
            {tlist.length > 0 && <ul className="mt-2 space-y-1.5">{tlist.map((tl, i) => <li key={i} className="flex items-start gap-2 text-[12px] text-ink-muted"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />{tl}</li>)}</ul>}
          </Card>
        )}
      </div>
    );
  }

  // 5) مجالات التدريب — عنوان + بطاقات (أيقونة + رقم + عنوان + وصف)
  if (has("training_areas")) {
    const areas = pl("training_areas");
    const areaTitles = areas.map((a) => (en ? String(a.title_en || a.title || "") : String(a.title_ar || a.title || "")));
    const autoIcons = distinctIcons(areaTitles);
    return (
      <div dir={dir} className="rounded-2xl bg-white p-4 text-start shadow-sm ring-1 ring-line">
        <h2 className="text-base font-extrabold text-ink">{en ? "Training " : "مجالات "}<span className="text-brand">{en ? "Areas" : "التدريب"}</span></h2>
        {ps("training_intro") && <p className="mt-1.5 text-[12px] text-ink-muted">{ps("training_intro")}</p>}
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {areas.length ? areas.map((a, i) => { const desc = en ? String(a.desc_en || a.desc || "") : String(a.desc_ar || a.desc || ""); const icon = String(a.icon || ""); return (
            <div key={i} className="rounded-2xl border border-line bg-white p-3 shadow-sm">
              <div className="flex items-start gap-2">
                <div className="flex shrink-0 flex-col items-center gap-0.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/10 text-brand">{icon ? iconByKey(icon) : autoIcons[i]}</span>
                  <span className="text-[10px] font-semibold text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
                </div>
                <h3 className="flex-1 text-[13px] font-bold leading-6 text-ink">{areaTitles[i] || "—"}</h3>
              </div>
              {desc && <p className="mt-2 text-[12px] leading-6 text-ink-muted">{desc}</p>}
            </div>
          ); }) : <p className="text-[11px] text-ink-soft">{en ? "No areas yet" : "لا توجد مجالات بعد"}</p>}
        </div>
      </div>
    );
  }

  // 6) المحطات التطبيقية — عنوان وسط + شرائح متدرّجة
  if (has("stations")) {
    const st = strs("stations");
    return (
      <div dir={dir} className="rounded-2xl bg-surface p-4 text-center ring-1 ring-line">
        <h2 className="text-base font-extrabold text-ink">{en ? "Applied Stations" : "المحطات التطبيقية"}</h2>
        {ps("stations_intro") && <p className="mx-auto mt-1.5 max-w-md text-[12px] text-ink-muted">{ps("stations_intro")}</p>}
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {st.length ? st.map((s, i) => <div key={i} className="rounded-xl bg-gradient-to-bl from-brand to-brand-deep py-3 text-[12px] font-bold text-white shadow-md">{s}</div>) : <p className="text-[11px] text-ink-soft">{en ? "No stations yet" : "لا توجد محطات بعد"}</p>}
        </div>
      </div>
    );
  }

  // 7) قسم التواصل السفلي (CTA) — قسم أزرق متدرّج + بادج + عنوان + وصف + أزرار
  if (has("cta_title") || has("cta_text") || has("cta_badge")) {
    const badge = ps("cta_badge") || (en ? "Customer service available around the clock" : "خدمة العملاء متاحة على مدار الساعة");
    const title = ps("cta_title") || (en ? `Would you like to enroll in ${progTitle}?` : `هل ترغب في التسجيل ب${progTitle} ؟`);
    const sub = ps("cta_text") || (en ? "Contact us and we will help you choose the program best suited to your child's needs." : "يمكنك التواصل معنا لمساعدتك في اختيار البرنامج أو الخدمة الأنسب وفق احتياجات طفلك.");
    // كل الحقول فارغة ⇐ النص المعروض افتراضي (مولّد تلقائياً)، لتنبيه المحرّر أنّ الحقول فارغة عن قصد
    const usingDefault = !ps("cta_title") && !ps("cta_text") && !ps("cta_badge");
    return (
      <div dir={dir}>
        <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e4048] via-[#1a6c75] to-[#0e4048] p-5 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-white/90"><span className="h-2 w-2 rounded-full bg-success" />{badge}</span>
          <h2 className="mt-3 text-base font-extrabold leading-snug text-white">{highlight(title, "text-brand")}</h2>
          <p className="mx-auto mt-2 max-w-md text-[12px] text-white/75">{sub}</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="rounded-xl bg-brand px-3 py-2 text-[11px] font-semibold text-white">{en ? "Apply Now" : "طلب التحاق"}</span>
            <span className="rounded-xl bg-[#2ba73e] px-3 py-2 text-[11px] font-semibold text-white">{en ? "WhatsApp" : "واتساب"}</span>
            <span className="rounded-xl bg-white px-3 py-2 text-[11px] font-semibold text-ink">{en ? "Nearest Branch" : "أقرب فرع"}</span>
          </div>
        </div>
        {usingDefault && (
          <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-700 ring-1 ring-amber-200">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><circle cx="12" cy="12" r="10" /><path d="M12 8h.01M11 12h1v4h1" /></svg>
            {en ? "This is the default text (the fields are empty). Fill the fields to override it." : "هذا هو النص الافتراضي (الحقول فارغة). املأ الحقول لتخصيصه واستبداله."}
          </p>
        )}
      </div>
    );
  }

  return <PreviewShell dir={dir} empty en={en} />;
}

// ===== معاينة أقسام صفحة الخدمة العيادية (مطابقة لـ /services/[slug]) =====
// عنوان بأول كلمة داكنة وباقيه تركوازي (مطابق للتصميم)
function SplitHeading({ text, cls = "text-3xl", white = false }: { text: string; cls?: string; white?: boolean }) {
  const parts = (text || "").trim().split(" ");
  const first = parts[0] || "";
  const rest = parts.slice(1).join(" ");
  return <h2 className={`${cls} font-extrabold ${white ? "text-white" : "text-ink"}`}>{first} {rest && <span className="text-brand">{rest}</span>}</h2>;
}
const DARK_SECT = "bg-gradient-to-bl from-[#0d3d45] via-[#13505b] to-[#123749]";
const DARK_CARD = "bg-gradient-to-br from-[#1c4e57] to-[#215d68] border border-white/10";

function ClinicalBlockMini({ b, en }: { b: Record<string, unknown>; en: boolean }) {
  const kind = String(b.kind || "");
  const heading = String(b.heading || "");
  const intro = String(b.intro || "");
  const dark = !!b.dark;
  const items = Array.isArray(b.items) ? (b.items as Record<string, unknown>[]) : [];
  const CheckMini = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-brand"><circle cx="12" cy="12" r="9" /><path d="M8.5 12l2.2 2.2L15.5 9.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;

  if (kind === "prose") {
    const paras = Array.isArray(b.paragraphs) ? (b.paragraphs as string[]) : [];
    return <div className="rounded-2xl bg-white p-4 text-center ring-1 ring-line"><SplitHeading text={heading} cls="text-base" />{paras.map((p, i) => <p key={i} className="mt-2 text-[12px] leading-7 text-ink-muted">{p}</p>)}</div>;
  }
  if (kind === "agePrograms") {
    const adult = (b.adult || {}) as Record<string, unknown>; const child = (b.child || {}) as Record<string, unknown>;
    const chip = "rounded-lg bg-white px-3 py-1.5 text-center text-[11px] font-medium text-brand-dark";
    const levels = Array.isArray(child.levels) ? (child.levels as string[]) : [];
    return (
      <div className={`rounded-2xl ${DARK_SECT} p-4 text-white`}>
        <h2 className="mb-3 text-center text-base font-extrabold">{heading}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className={`flex flex-col items-center rounded-2xl ${DARK_CARD} p-4 text-center`}><h3 className="text-sm font-bold">{String(adult.title || "")}</h3><p className="mt-1 text-[11px] text-white/70">{String(adult.sub || "")}</p><span className={`mt-3 ${chip}`}>{String(adult.label || "")}</span></div>
          <div className={`flex flex-col items-center rounded-2xl ${DARK_CARD} p-4 text-center`}><h3 className="text-sm font-bold">{String(child.title || "")}</h3><p className="mt-1 text-[11px] text-white/70">{String(child.label || "")}</p><div className="mt-3 grid w-full grid-cols-2 gap-1.5">{levels.map((l, i) => <span key={i} className={chip}>{l}</span>)}</div></div>
        </div>
      </div>
    );
  }
  if (kind === "pills") {
    const pills = Array.isArray(b.items) ? (b.items as string[]) : [];
    return (
      <div className={`rounded-2xl p-4 text-center ${dark ? `${DARK_SECT} text-white` : "bg-white ring-1 ring-line"}`}>
        <SplitHeading text={heading} cls="text-base" white={dark} />
        {intro && <p className={`mx-auto mt-2 max-w-md text-[12px] leading-7 ${dark ? "text-white/70" : "text-ink-muted"}`}>{intro}</p>}
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">{pills.map((p, i) => <span key={i} className="rounded-full bg-brand-deep px-3 py-1.5 text-[11px] font-medium text-white">{p}</span>)}</div>
      </div>
    );
  }
  if (kind === "tiles") {
    const tiles = Array.isArray(b.items) ? (b.items as string[]) : [];
    return (
      <div className={`rounded-2xl p-4 ${dark ? `${DARK_SECT} text-white text-center` : "bg-white ring-1 ring-line text-center"}`}>
        {dark ? <h2 className="mb-3 text-base font-extrabold">{heading}</h2> : <SplitHeading text={heading} cls="text-base" />}
        <div className="mt-3 grid gap-2 sm:grid-cols-2">{tiles.map((tl, i) => dark
          ? <div key={i} className={`rounded-2xl ${DARK_CARD} p-3 text-center text-[12px] leading-6 text-white/85`}>{tl}</div>
          : <div key={i} className="flex items-center justify-center rounded-2xl bg-gradient-to-b from-brand-dark to-brand-deep p-3 text-center text-[12px] font-semibold leading-6 text-white shadow-md">{tl}</div>)}
        </div>
      </div>
    );
  }
  if (kind === "checklist") {
    const list = Array.isArray(b.items) ? (b.items as string[]) : [];
    return (
      <div className={`rounded-2xl p-4 ${dark ? `${DARK_SECT} text-white` : "bg-white ring-1 ring-line"}`}>
        {heading && (dark ? <SplitHeading text={heading} cls="text-base" white /> : <h2 className="text-base font-extrabold text-ink">{heading}</h2>)}
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">{list.map((it, i) => (
          <li key={i} className={`flex items-start gap-2 rounded-xl p-2.5 text-start text-[12px] leading-6 ${dark ? `${DARK_CARD} text-white/85` : "border border-line bg-surface text-ink-muted"}`}><span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${dark ? "bg-brand/15" : ""}`}><CheckMini /></span><span>{it}</span></li>
        ))}</ul>
      </div>
    );
  }
  if (kind === "areas") {
    const titles = items.map((a) => (en ? String(a.title_en || a.title || "") : String(a.title_ar || a.title || "")));
    const autoIcons = distinctIcons(titles);
    return (
      <div className="rounded-2xl bg-white p-4 text-start ring-1 ring-line">
        <SplitHeading text={heading} cls="text-base" />
        {intro && <p className="mt-1.5 text-[12px] text-ink-muted">{intro}</p>}
        <div className="mt-3 grid gap-3 sm:grid-cols-2">{items.map((a, i) => { const desc = en ? String(a.desc_en || a.desc || "") : String(a.desc_ar || a.desc || ""); const icon = String(a.icon || ""); return (
          <div key={i} className="rounded-2xl border border-line bg-white p-3 shadow-sm"><div className="flex items-start gap-2"><div className="flex shrink-0 flex-col items-center gap-0.5"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/10 text-brand">{icon ? iconByKey(icon) : autoIcons[i]}</span><span className="text-[10px] font-semibold text-ink-soft">{String(i + 1).padStart(2, "0")}</span></div><h3 className="flex-1 text-[13px] font-bold leading-6 text-ink">{titles[i] || "—"}</h3></div>{desc && <p className="mt-2 text-[12px] leading-6 text-ink-muted">{desc}</p>}</div>
        ); })}</div>
      </div>
    );
  }
  // cards (light or dark)
  const cols = Number(b.cols || 0);
  const cardTitles = items.map((it) => (en ? String(it.title_en || it.title || "") : String(it.title_ar || it.title || "")));
  const cardAutoIcons = distinctIcons(cardTitles);
  return (
    <div className={`rounded-2xl p-4 ${dark ? `${DARK_SECT} text-white` : "bg-white ring-1 ring-line"}`}>
      <div className={dark ? "text-center" : "text-center"}>
        {dark ? <h2 className="text-base font-extrabold">{heading}</h2> : <SplitHeading text={heading} cls="text-base" />}
        {intro && <p className={`mx-auto mt-2 max-w-md text-[12px] leading-7 ${dark ? "text-white/70" : "text-ink-muted"}`}>{intro}</p>}
      </div>
      <div className={`mt-3 grid gap-3 ${cols >= 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2"}`}>{items.map((it, i) => {
        const title = cardTitles[i];
        const sub = en ? String(it.sub_en || it.sub || "") : String(it.sub_ar || it.sub || "");
        const desc = en ? String(it.desc_en || it.desc || "") : String(it.desc_ar || it.desc || "");
        const bullets = Array.isArray(it.bullets) ? (it.bullets as string[]) : (Array.isArray(it.bullets_ar) ? (it.bullets_ar as string[]) : []);
        const tags = Array.isArray(it.tags) ? (it.tags as string[]) : (Array.isArray(it.tags_ar) ? (it.tags_ar as string[]) : []);
        if (dark) return (
          <div key={i} className={`rounded-2xl ${DARK_CARD} p-3 text-start`}><h3 className="text-sm font-bold text-white">{title}{sub && <span className="ms-1 text-[11px] font-medium text-brand"> {sub}</span>}</h3>{desc && <p className="mt-1.5 text-[12px] leading-6 text-white/75">{desc}</p>}{bullets.length > 0 && <ul className="mt-2 space-y-1.5">{bullets.map((bl, j) => <li key={j} className="flex items-start gap-2 text-[12px] leading-6 text-white/75"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />{bl}</li>)}</ul>}{tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{tags.map((t, j) => <span key={j} className="rounded-full bg-brand/20 px-2.5 py-1 text-[11px] font-medium text-[#7ee8f0]">{t}</span>)}</div>}</div>
        );
        const icon = String(it.icon || "");
        return (
          <div key={i} className="rounded-2xl border border-line bg-white p-3 text-start shadow-sm"><div className="mb-2 flex items-center gap-2"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">{icon ? iconByKey(icon) : cardAutoIcons[i]}</span><h3 className="text-[13px] font-bold text-ink">{title}</h3></div>{desc && <p className="text-[12px] leading-6 text-ink-muted">{desc}</p>}</div>
        );
      })}</div>
    </div>
  );
}

function ClinicalGroupPreview({ bases, values, lang }: { bases: string[]; values: Record<string, unknown>; lang: "ar" | "en" }) {
  const en = lang === "en";
  const dir = en ? "ltr" : "rtl";
  const has = (b: string) => bases.includes(b);
  const ps = (base: string) => { const v = en ? (values[`${base}_en`] || values[`${base}_ar`]) : values[`${base}_ar`]; return typeof v === "string" ? v : ""; };
  const pl = (base: string): Record<string, unknown>[] => { const e = values[`${base}_en`], a = values[`${base}_ar`]; const v = en ? ((Array.isArray(e) && e.length) ? e : a) : a; return Array.isArray(v) ? (v as Record<string, unknown>[]) : []; };
  const strs = (base: string) => pl(base).map((x) => (typeof x === "string" ? x : String((x as Record<string, unknown>)?.text ?? ""))).filter(Boolean);
  const pobj = (base: string): Record<string, unknown> | null => { const e = values[`${base}_en`], a = values[`${base}_ar`]; const v = (en && e) ? e : a; return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null; };
  const rawImg = String(values.image_file || values.image || "");
  const img = rawImg ? (/^(https?:|data:|blob:|\/)/.test(rawImg) ? rawImg : "/" + rawImg.replace(/^\/+/, "")) : "";

  // نبذة عن الخدمة — صورة + عنوان + فقرات + قائمة تحقّق + وسوم
  if (has("about") || has("about_heading") || has("about_list") || has("about_tag")) {
    const paras = strs("about");
    const list = strs("about_list");
    const tag = pobj("about_tag");
    const tagHeading = tag ? String((en && tag.heading_en ? tag.heading_en : tag.heading) || "") : "";
    const tagLabels = tag ? ((Array.isArray(tag.labels) && (tag.labels as string[]).length ? tag.labels : (tag.label ? [tag.label] : [])) as string[]).filter((t) => t && String(t).trim()) : [];
    return (
      <div dir={dir} className="grid gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-line sm:grid-cols-2">
        <div className="relative h-52 overflow-hidden rounded-2xl bg-surface">
          {img ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={img} alt="" className="h-52 w-full object-contain bg-surface" /> : <div className="flex h-52 items-center justify-center text-[11px] text-ink-soft">{en ? "No image" : "لا صورة"}</div>}
        </div>
        <div className="text-start">
          <SplitHeading text={ps("about_heading") || (en ? "About the service" : "عن الخدمة")} cls="text-base" />
          <div className="mt-2 space-y-2">{paras.map((p, i) => <p key={i} className="text-[12px] leading-7 text-ink-muted">{p}</p>)}</div>
          {list.length > 0 && <ul className="mt-3 space-y-2">{list.map((it, i) => <li key={i} className="flex items-start gap-2 text-[12px] leading-6 text-ink-muted"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 shrink-0 text-brand"><circle cx="12" cy="12" r="9" /><path d="M8.5 12l2.2 2.2L15.5 9.5" strokeLinecap="round" strokeLinejoin="round" /></svg>{it}</li>)}</ul>}
          {tagHeading && tagLabels.length > 0 && <div className="mt-4"><h3 className="mb-2 text-[13px] font-bold text-ink">{tagHeading}</h3><div className="flex flex-wrap gap-2">{tagLabels.map((t, i) => <span key={i} className="rounded-2xl bg-gradient-to-b from-brand-dark to-brand-deep px-4 py-2 text-[11px] font-semibold text-white shadow-md ring-1 ring-white/30">{t}</span>)}</div></div>}
        </div>
      </div>
    );
  }

  // أقسام محتوى الصفحة — قائمة بلوكات غير متجانسة
  if (has("blocks")) {
    const blocks = pl("blocks");
    if (!blocks.length) return <PreviewShell dir={dir} empty en={en} />;
    return <div dir={dir} className="space-y-3">{blocks.map((b, i) => <ClinicalBlockMini key={i} b={b} en={en} />)}</div>;
  }

  // CTA — نفس نمط البرامج مع الافتراضي الخاص بالخدمات العيادية
  if (has("cta_title") || has("cta_text") || has("cta_badge")) {
    const badge = ps("cta_badge") || (en ? "Customer service available around the clock" : "خدمة العملاء متاحة على مدار الساعة");
    const title = ps("cta_title") || (en ? "Would you like to enroll your child in Oboor's Clinical Services?" : "هل ترغب في تسجيل طفلك في خدمات عبور العيادية ؟");
    const sub = ps("cta_text") || (en ? "Get in touch and we'll help you choose the program or service that best fits your child's needs." : "يمكنك التواصل معنا لمساعدتك في اختيار البرنامج أو الخدمة الأنسب وفق احتياجات طفلك.");
    const usingDefault = !ps("cta_title") && !ps("cta_text") && !ps("cta_badge");
    return (
      <div dir={dir}>
        <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e4048] via-[#1a6c75] to-[#0e4048] p-5 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-white/90"><span className="h-2 w-2 rounded-full bg-success" />{badge}</span>
          <h2 className="mt-3 text-base font-extrabold leading-snug text-white">{highlight(title, "text-brand")}</h2>
          <p className="mx-auto mt-2 max-w-md text-[12px] text-white/75">{sub}</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2"><span className="rounded-xl bg-brand px-3 py-2 text-[11px] font-semibold text-white">{en ? "Apply Now" : "طلب التحاق"}</span><span className="rounded-xl bg-[#2ba73e] px-3 py-2 text-[11px] font-semibold text-white">{en ? "WhatsApp" : "واتساب"}</span><span className="rounded-xl bg-white px-3 py-2 text-[11px] font-semibold text-ink">{en ? "Nearest Branch" : "أقرب فرع"}</span></div>
        </div>
        {usingDefault && <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-700 ring-1 ring-amber-200"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><circle cx="12" cy="12" r="10" /><path d="M12 8h.01M11 12h1v4h1" /></svg>{en ? "This is the default text (the fields are empty). Fill the fields to override it." : "هذا هو النص الافتراضي (الحقول فارغة). املأ الحقول لتخصيصه واستبداله."}</p>}
      </div>
    );
  }

  // الهيرو — بادج وسط + عنوان (أول كلمة داكنة) + وصف
  if (has("title") || has("subtitle")) {
    return (
      <div dir={dir} className="overflow-hidden rounded-2xl bg-gradient-to-b from-[#ebf7f9] to-white p-6 text-center ring-1 ring-line">
        <span className="inline-block rounded-full bg-white px-3 py-1 text-[11px] font-medium text-brand-dark shadow-sm ring-1 ring-line">{en ? "Our Services in the Kingdom" : "خدماتنا في المملكة"}</span>
        <div className="mt-3"><SplitHeading text={ps("title") || (en ? "Service name" : "اسم الخدمة")} cls="text-lg" /></div>
        {ps("subtitle") && <p className="mx-auto mt-2 max-w-md text-[12px] leading-7 text-ink-muted">{ps("subtitle")}</p>}
      </div>
    );
  }

  return <PreviewShell dir={dir} empty en={en} />;
}

// ===== معاينة أقسام صفحة التقنية (مطابقة لـ /techniques/[slug]) =====
function TechniqueGroupPreview({ bases, values, lang }: { bases: string[]; values: Record<string, unknown>; lang: "ar" | "en" }) {
  const en = lang === "en";
  const dir = en ? "ltr" : "rtl";
  const has = (b: string) => bases.includes(b);
  const ps = (base: string) => { const v = en ? (values[`${base}_en`] || values[`${base}_ar`]) : values[`${base}_ar`]; return typeof v === "string" ? v : ""; };
  const pl = (base: string): unknown[] => { const e = values[`${base}_en`], a = values[`${base}_ar`]; const v = en ? ((Array.isArray(e) && e.length) ? e : a) : a; return Array.isArray(v) ? v : []; };
  const strs = (base: string) => pl(base).map((x) => (typeof x === "string" ? x : String((x as Record<string, unknown>)?.text ?? ""))).filter(Boolean);
  const pobj = (base: string): Record<string, unknown> | null => { const e = values[`${base}_en`], a = values[`${base}_ar`]; const v = (en && e) ? e : a; return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null; };
  const techTitle = ps("title") || (en ? "Technique name" : "اسم التقنية");
  const rawImg = String(values.image_file || values.image || "");
  const img = rawImg ? (/^(https?:|data:|blob:|\/)/.test(rawImg) ? rawImg : "/" + rawImg.replace(/^\/+/, "")) : "";
  const Check = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 shrink-0 text-brand"><circle cx="12" cy="12" r="9" /><path d="M8.5 12l2.2 2.2L15.5 9.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;

  // ماذا تقدّم التقنية — عنوان + بطاقات متدرّجة (أيقونة + عنوان)
  if (has("offers")) {
    const offers = strs("offers");
    const iconKeys = (Array.isArray(values.offer_icons) ? (values.offer_icons as string[]) : []);
    const icons = iconKeys.length ? iconKeys.map((k) => iconByKey(k)) : distinctIcons(offers);
    return (
      <div dir={dir} className="rounded-2xl bg-white p-4 text-center ring-1 ring-line">
        <h2 className="text-base font-extrabold text-ink">{en ? "What " : "ماذا يقدم "}<span className="text-brand">{techTitle}</span>{en ? " offers" : ""}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {offers.length ? offers.map((o, i) => (
            <div key={i} className="flex flex-col items-center gap-2 rounded-2xl bg-gradient-to-bl from-brand to-brand-deep p-4 text-center shadow-md">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-white">{icons[i] ?? CMS_ICONS.star}</span>
              <p className="text-[13px] font-bold text-white">{o}</p>
            </div>
          )) : <p className="text-[11px] text-ink-soft">{en ? "No items yet" : "لا توجد عناصر بعد"}</p>}
        </div>
      </div>
    );
  }

  // قسم «كيف تساعد التقنية» — عنوان + بطاقتان (فوائد + قيمة) بقوائم تحقّق
  if (has("help_section")) {
    const hs = pobj("help_section");
    if (!hs) return <PreviewShell dir={dir} empty en={en} />;
    const gtitle = String(hs.title || "");
    const benefitsHeading = String(hs.benefitsHeading || "");
    const valueHeading = String(hs.valueHeading || "");
    const benefits = Array.isArray(hs.benefits) ? (hs.benefits as string[]) : [];
    const vals = Array.isArray(hs.values) ? (hs.values as string[]) : [];
    return (
      <div dir={dir} className="rounded-2xl bg-white p-4 ring-1 ring-line">
        {gtitle && <h2 className="mb-3 text-center text-base font-extrabold text-ink">{highlight(gtitle.replace(techTitle, `**${techTitle}**`))}</h2>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white p-3 text-start shadow-sm">
            {benefitsHeading && <h3 className="mb-2 border-b border-line pb-2 text-[13px] font-bold text-ink">{benefitsHeading}</h3>}
            <ul className="space-y-1.5">{benefits.map((it, i) => <li key={i} className="flex items-start gap-2 text-[12px] leading-6 text-ink-muted"><Check />{it}</li>)}</ul>
          </div>
          <div className="rounded-2xl border border-line bg-white p-3 text-start shadow-sm">
            {valueHeading && <h3 className="mb-2 border-b border-line pb-2 text-[13px] font-bold text-ink">{valueHeading}</h3>}
            <ul className="space-y-1.5">{vals.map((it, i) => <li key={i} className="flex items-start gap-2 text-[12px] leading-6 text-ink-muted"><Check />{it}</li>)}</ul>
          </div>
        </div>
      </div>
    );
  }

  // CTA — نفس النمط مع الافتراضي الخاص بالتقنيات
  if (has("cta_title") || has("cta_text") || has("cta_badge")) {
    const badge = ps("cta_badge") || (en ? "Customer service available around the clock" : "خدمة العملاء متاحة على مدار الساعة");
    const title = ps("cta_title") || (en ? "Would you like to enroll your child in this technology?" : "هل ترغب في تسجيل طفلك في هذه التقنية ؟");
    const sub = ps("cta_text") || (en ? "You can reach out to us for help choosing the program, service, or technology best suited to your child's needs." : "يمكنك التواصل معنا لمساعدتك في اختيار البرنامج أو الخدمة أو التقنية الأنسب وفق احتياجات طفلك.");
    const usingDefault = !ps("cta_title") && !ps("cta_text") && !ps("cta_badge");
    return (
      <div dir={dir}>
        <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e4048] via-[#1a6c75] to-[#0e4048] p-5 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-white/90"><span className="h-2 w-2 rounded-full bg-success" />{badge}</span>
          <h2 className="mt-3 text-base font-extrabold leading-snug text-white">{highlight(title, "text-brand")}</h2>
          <p className="mx-auto mt-2 max-w-md text-[12px] text-white/75">{sub}</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2"><span className="rounded-xl bg-brand px-3 py-2 text-[11px] font-semibold text-white">{en ? "Apply Now" : "طلب التحاق"}</span><span className="rounded-xl bg-[#2ba73e] px-3 py-2 text-[11px] font-semibold text-white">{en ? "WhatsApp" : "واتساب"}</span><span className="rounded-xl bg-white px-3 py-2 text-[11px] font-semibold text-ink">{en ? "Nearest Branch" : "أقرب فرع"}</span></div>
        </div>
        {usingDefault && <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-700 ring-1 ring-amber-200"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><circle cx="12" cy="12" r="10" /><path d="M12 8h.01M11 12h1v4h1" /></svg>{en ? "This is the default text (the fields are empty). Fill the fields to override it." : "هذا هو النص الافتراضي (الحقول فارغة). املأ الحقول لتخصيصه واستبداله."}</p>}
      </div>
    );
  }

  // الفئات المستهدفة — وسوم بحدود تركوازية ونقطة
  if (has("targets")) {
    const targets = strs("targets");
    return (
      <div dir={dir} className="rounded-2xl bg-white p-4 text-start ring-1 ring-line">
        <h2 className="mb-2 text-[13px] font-bold text-ink">{en ? "Target Groups" : "الفئات المستهدفة"}</h2>
        <div className="flex flex-wrap gap-2">
          {targets.length ? targets.map((tg, i) => <span key={i} className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/5 px-3 py-1.5 text-[11px] font-medium text-brand-dark"><span className="h-1.5 w-1.5 rounded-full bg-brand" />{tg}</span>) : <p className="text-[11px] text-ink-soft">{en ? "No groups yet" : "لا توجد فئات بعد"}</p>}
        </div>
      </div>
    );
  }

  // نبذة عن التقنية — فقرات
  if (has("about")) {
    const paras = strs("about");
    return (
      <div dir={dir} className="rounded-2xl bg-white p-4 text-start ring-1 ring-line">
        {paras.length ? paras.map((p, i) => <p key={i} className="text-[12px] leading-7 text-ink-muted [&:not(:first-child)]:mt-2">{p}</p>) : <p className="text-[11px] text-ink-soft">{en ? "No paragraphs yet" : "لا توجد فقرات بعد"}</p>}
      </div>
    );
  }

  // الهيرو — صورة + بادج التوفّر + عنوان التقنية (تركوازي)
  if (has("title") || has("badge")) {
    const badge = ps("badge");
    const available = en ? !/\b(not|unavailable)\b/i.test(badge) : (badge.includes("متوفر") && !badge.includes("غير"));
    return (
      <div dir={dir} className="grid gap-4 rounded-2xl bg-gradient-to-b from-[#ebf7f9] to-white p-4 ring-1 ring-line sm:grid-cols-2">
        <div className="relative h-40 overflow-hidden rounded-2xl bg-surface">
          {img ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={img} alt="" className="h-40 w-full object-contain bg-surface" /> : <div className="flex h-40 items-center justify-center text-[11px] text-ink-soft">{en ? "No image" : "لا صورة"}</div>}
        </div>
        <div className="text-start">
          {badge && <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-medium ${available ? "bg-brand/10 text-brand-dark" : "bg-surface text-ink-soft"}`}><span className={`h-2 w-2 rounded-full ${available ? "bg-success" : "bg-ink-soft"}`} />{badge}</span>}
          <h1 className="mt-2 text-lg font-extrabold text-brand">{ps("title") || techTitle}</h1>
        </div>
      </div>
    );
  }

  return <PreviewShell dir={dir} empty en={en} />;
}

// كارت قصة نجاح مصغّر (مطابق SuccessStoryCard) — يقرأ كائناً بحقول _ar/_en
// يُستخدم للقصص المختارة (من أبطال عبور) والقصص الخاصة بالفرع على حدٍّ سواء.
function MiniStoryCard({ s, en }: { s: Record<string, unknown>; en: boolean }) {
  const g = (base: string) => { const v = en ? (s[`${base}_en`] || s[`${base}_ar`]) : s[`${base}_ar`]; return typeof v === "string" ? v : ""; };
  // نفس أولوية الموقع: الصورة المرفوعة (image_file) أولًا ثم رابط الصورة القديم (image)
  const rawImg = String(s.image_file || s.image || "");
  const img = rawImg ? (/^(https?:|data:|blob:|\/)/.test(rawImg) ? rawImg : "/" + rawImg.replace(/^\/+/, "")) : "";
  const cat = g("category"); const dur = g("duration_label"); const name = g("name"); const age = g("age");
  const author = g("author"); const metaAge = g("meta_age"); const metaDuration = g("meta_duration");
  const clock = <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" strokeLinecap="round" /></svg>;
  const user = <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>;
  const users = <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      <div className="relative h-40 w-full bg-surface">
        {img ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={img} alt="" className="h-40 w-full object-contain" /> : <div className="flex h-40 items-center justify-center text-[10px] text-ink-soft">{en ? "No image" : "لا صورة"}</div>}
        {cat && <span className="absolute right-2 top-2 rounded-lg bg-brand px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">{cat}</span>}
        {dur && <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-lg bg-[#36474d]/90 px-2 py-0.5 text-[10px] font-medium text-white">{clock}{dur}</span>}
      </div>
      <div className="p-3 text-start">
        <h3 className="text-[13px] font-extrabold text-ink">{name || "—"}{age ? ` - ${age}` : ""}</h3>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <div className="rounded-lg border border-[#f4dcdc] bg-[#fdf3f3] p-1.5"><p className="text-[9px] font-bold text-[#d9534f]">{en ? "Before" : "قبل الالتحاق"}</p><p className="mt-0.5 text-[10px] leading-4 text-ink-muted">{g("before")}</p></div>
          <div className="rounded-lg border border-brand/15 bg-[#eef9fa] p-1.5"><p className="text-[9px] font-bold text-brand-dark">{en ? "After" : "بعد البرنامج"}</p><p className="mt-0.5 text-[10px] leading-4 text-ink-muted">{g("after")}</p></div>
        </div>
        {(g("quote") || author || metaAge || metaDuration) && (
          <div className="mt-2 rounded-lg border border-brand/15 bg-[#f7fcfd] p-2">
            {g("quote") && <p className="text-[10px] leading-5 text-ink-muted">“{g("quote")}”</p>}
            {(author || metaAge || metaDuration) && (
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-brand/10 pt-2 text-[9px] text-ink-soft">
                <div className="flex items-center gap-2">
                  {author && <span className="flex items-center gap-1"><span className="text-brand">{user}</span>{author}</span>}
                  {metaAge && <span className="flex items-center gap-1"><span className="text-brand">{users}</span>{metaAge}</span>}
                </div>
                {metaDuration && <span className="flex items-center gap-1"><span className="text-brand">{clock}</span>{metaDuration}</span>}
              </div>
            )}
          </div>
        )}
        <div className="mt-2 flex items-center justify-center gap-1.5 rounded-lg bg-brand py-1.5 text-[10px] font-semibold text-white">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>
          {en ? "View Details" : "عرض التفاصيل"}
        </div>
      </div>
    </div>
  );
}

// معاينة قسم «قصص النجاح» للفرع — تجيب القصص المختارة من أبطال عبور (بالـAPI)
// وترسم كروتها الحقيقية + كروت القصص الخاصة بالفرع، بشكل حيّ.
function BranchSuccessPreview({ values, lang, branchName }: { values: Record<string, unknown>; lang: "ar" | "en"; branchName: string }) {
  const en = lang === "en";
  const dir = en ? "ltr" : "rtl";
  const psx = (base: string) => { const v = en ? (values[`${base}_en`] || values[`${base}_ar`]) : values[`${base}_ar`]; return typeof v === "string" ? v : ""; };
  const heading = psx("success_heading");
  const sub = psx("success_sub");
  const slugs = Array.isArray(values.success_story_slugs) ? (values.success_story_slugs as unknown[]).filter((x): x is string => typeof x === "string") : [];
  const custom = (Array.isArray(values.success_stories) ? (values.success_stories as Record<string, unknown>[]) : []).filter((s) => (en ? (s.name_en || s.name_ar) : s.name_ar));

  const [all, setAll] = useState<CmsItem[]>([]);
  useEffect(() => {
    let alive = true;
    listCollection("success").then((r) => { if (alive) setAll(r.items || []); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const resolved = slugs.map((sl) => all.find((it) => String(it.slug) === sl)).filter((x): x is CmsItem => Boolean(x));
  const unresolved = slugs.filter((sl) => !all.some((it) => String(it.slug) === sl));
  const nothing = slugs.length === 0 && custom.length === 0;

  return (
    <div dir={dir} className="rounded-2xl bg-white p-4 text-start ring-1 ring-line">
      <h2 className="text-base font-extrabold text-ink">{heading ? highlight(heading) : <>{en ? "Success Stories from " : "قصص نجاح من "}<span className="text-brand">{branchName}</span></>}</h2>
      <p className="mt-1.5 text-[12px] text-ink-muted">{sub || (en ? "Every success story reflects a real journey from challenge to achievement." : "كل قصة نجاح تُعبّر عن رحلة حقيقية من التحدي إلى الإنجاز.")}</p>
      {(resolved.length > 0 || custom.length > 0) && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {resolved.map((it, i) => <MiniStoryCard key={`sel-${i}`} s={it as Record<string, unknown>} en={en} />)}
          {custom.map((s, i) => <MiniStoryCard key={`own-${i}`} s={s} en={en} />)}
        </div>
      )}
      {unresolved.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">{unresolved.map((sl, i) => <span key={i} className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-medium text-brand-dark">{sl}</span>)}</div>
      )}
      {nothing && (
        <>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="rounded-xl border border-dashed border-line bg-surface/50 p-3 text-center text-[10px] text-ink-soft">{en ? "Story card" : "بطاقة قصة"}</div>)}</div>
          <p className="mt-2 text-[10px] leading-4 text-ink-soft">ℹ️ {en ? "No stories chosen — the first 3 global stories from \"Oboor Heroes\" are shown by default." : "لم تُختَر قصص — تظهر افتراضياً أول ٣ قصص عامة من «أبطال عبور»."}</p>
        </>
      )}
    </div>
  );
}

// ===== معاينة أقسام صفحة الفرع (مطابقة لـ /branches/[slug] وملف الـPDF) =====
function BranchGroupPreview({ bases, values, lang }: { bases: string[]; values: Record<string, unknown>; lang: "ar" | "en" }) {
  const en = lang === "en";
  const dir = en ? "ltr" : "rtl";
  const has = (b: string) => bases.includes(b);
  const ps = (base: string) => { const v = en ? (values[`${base}_en`] || values[`${base}_ar`]) : values[`${base}_ar`]; return typeof v === "string" ? v : ""; };
  const raw = (key: string) => { const v = values[key]; return typeof v === "string" ? v : (v == null ? "" : String(v)); };
  const arr = (key: string): Record<string, unknown>[] => (Array.isArray(values[key]) ? (values[key] as Record<string, unknown>[]) : []);
  const il = (it: Record<string, unknown>, sub: string) => { const v = en ? (it[`${sub}_en`] || it[`${sub}_ar`] || it[sub]) : (it[`${sub}_ar`] || it[sub]); return typeof v === "string" ? v : ""; };
  const ilArr = (it: Record<string, unknown>, sub: string): string[] => { const e = it[`${sub}_en`], a = it[`${sub}_ar`]; const v = en ? ((Array.isArray(e) && e.length) ? e : a) : a; return Array.isArray(v) ? (v as string[]) : []; };
  const branchName = ps("name") || (en ? "Branch" : "الفرع");
  const Check = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-brand"><circle cx="12" cy="12" r="9" /><path d="M8.5 12l2.2 2.2L15.5 9.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  const PinSm = () => <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-brand"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>;
  const regions = en ? ["Riyadh", "Jeddah", "Eastern Province"] : ["الرياض", "جدة", "الشرقية"];

  // 1) الخدمات المقدَّمة — عنوان + كروت خدمات (كارت ProgramCard) + وسوم الخدمات السريعة
  if (has("service_cards") || has("services")) {
    const cards = arr("service_cards").map((c) => ({ title: il(c, "title"), desc: il(c, "desc"), features: ilArr(c, "features") })).filter((c) => c.title);
    const svcTags = ((): string[] => { const e = values.services_en, a = values.services_ar; const v = en ? ((Array.isArray(e) && e.length) ? e : a) : a; return Array.isArray(v) ? (v as string[]) : []; })();
    return (
      <div dir={dir} className="rounded-2xl bg-white p-4 text-start ring-1 ring-line">
        <h2 className="text-base font-extrabold text-ink">{en ? "Services Offered at the " : "الخدمات المقدمة في "}<span className="text-brand">{en ? "Branch" : "الفرع"}</span></h2>
        {cards.length > 0 ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {cards.map((s, i) => (
              <div key={i} className="flex h-full flex-col rounded-2xl border border-line border-t-4 border-t-brand bg-white p-3 shadow-sm">
                <div className="mb-2 flex items-start gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/[0.08] text-brand"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a7 7 0 0 0-4 12.7V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.3A7 7 0 0 0 12 2z" /><path d="M9 21h6M10 18v3M14 18v3" /></svg></span>
                  <div className="min-w-0"><span className="inline-block rounded-full border border-[#b8ebf0] bg-[#e8f7f8] px-2 py-0.5 text-[10px] font-bold text-ink">{en ? "Service" : "خدمة"}</span><h3 className="mt-1 text-[13px] font-bold leading-5 text-ink">{s.title}</h3></div>
                </div>
                {s.desc && <p className="text-[12px] leading-6 text-ink-muted">{s.desc}</p>}
                {s.features.length > 0 && <ul className="mt-2 space-y-1.5">{s.features.map((f, j) => <li key={j} className="flex items-center gap-2 text-[12px] text-ink-muted"><Check />{f}</li>)}</ul>}
                <div className="mt-2 flex flex-wrap gap-1.5">{regions.map((r, j) => <span key={j} className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[10px] text-ink-muted"><PinSm />{r}</span>)}</div>
                <div className="mt-2 rounded-xl bg-brand py-2 text-center text-[11px] font-semibold text-white">{en ? "View Details" : "عرض التفاصيل"}</div>
              </div>
            ))}
          </div>
        ) : <p className="mt-2 text-[11px] text-ink-soft">{en ? "No service cards yet (default services shown on the site)." : "لا توجد كروت خدمات بعد (تظهر الخدمات الافتراضية على الموقع)."}</p>}
        {svcTags.length > 0 && <div className="mt-3 border-t border-line pt-2"><p className="mb-1.5 text-[10px] text-ink-soft">{en ? "Quick service tags (branch card & PDF):" : "وسوم الخدمات السريعة (بطاقة الفرع وملف الـPDF):"}</p><div className="flex flex-wrap gap-1.5">{svcTags.map((t, i) => <span key={i} className="rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-medium text-brand-dark">{t}</span>)}</div></div>}
      </div>
    );
  }

  // 2) ما يميّز الفرع — عنوان + بطاقات (أيقونة دائرية + عنوان + وصف)
  if (has("distinctions")) {
    const cards = arr("distinctions").map((d) => ({ icon: String(d.icon || ""), title: il(d, "title"), desc: il(d, "desc") })).filter((d) => d.title);
    return (
      <div dir={dir} className="rounded-2xl bg-surface p-4 text-center ring-1 ring-line">
        <h2 className="text-base font-extrabold text-ink">{en ? "What Sets " : "ما يميّز "}<span className="text-brand">{branchName}</span>{en ? " Apart" : ""}</h2>
        {cards.length > 0 ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {cards.map((f, i) => (
              <div key={i} className="rounded-2xl border border-line bg-white p-3 text-center shadow-sm">
                <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-brand/10 text-brand">{CMS_ICONS[f.icon] ?? CMS_ICONS.building ?? CMS_ICONS.star}</span>
                <h3 className="mt-2 text-[13px] font-bold text-ink">{f.title}</h3>
                {f.desc && <p className="mt-1 text-[12px] leading-6 text-ink-muted">{f.desc}</p>}
              </div>
            ))}
          </div>
        ) : <p className="mt-2 text-[11px] text-ink-soft">{en ? "No cards yet (default features shown on the site)." : "لا توجد بطاقات بعد (تظهر المميزات الافتراضية على الموقع)."}</p>}
      </div>
    );
  }

  // 3) قصص النجاح — عنوان + وصف + كروت حقيقية (مختارة من أبطال عبور + خاصة بالفرع)
  if (has("success_heading") || has("success_sub") || has("success_story_slugs") || has("success_stories")) {
    return <BranchSuccessPreview values={values} lang={lang} branchName={branchName} />;
  }

  // 4) ملف الفرع (PDF) — نبذة + أرقام + رحلة التأهيل + اعتمادات
  if (has("profile_intro") || has("profile_stats") || has("journey") || has("accreditations")) {
    const intro = ps("profile_intro");
    const stats = arr("profile_stats").map((s) => ({ value: String(s.value || ""), label: il(s, "label") })).filter((s) => s.value || s.label);
    const journey = arr("journey").map((j) => ({ title: il(j, "title"), desc: il(j, "desc") })).filter((j) => j.title || j.desc);
    const accr = arr("accreditations").map((a) => il(a, "title")).filter(Boolean);
    return (
      <div dir={dir} className="space-y-3 rounded-2xl bg-white p-4 text-start ring-1 ring-line">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-soft">{en ? "Branch profile (PDF)" : "ملف الفرع (PDF)"}</p>
        {intro && <p className="text-[12px] leading-7 text-ink-muted">{intro}</p>}
        {stats.length > 0 && <div className="grid grid-cols-4 gap-2 rounded-xl bg-brand-deep p-3 text-center text-white">{stats.map((h, i) => <div key={i}><p className="text-base font-extrabold text-brand" dir="ltr">{h.value}</p><p className="mt-0.5 text-[9px] leading-3 text-white/80">{h.label}</p></div>)}</div>}
        {journey.length > 0 && <div><h3 className="mb-2 text-[13px] font-bold text-brand-deep">{en ? "The Rehabilitation Journey" : "رحلة التأهيل في الفرع"}</h3><div className="grid gap-2 sm:grid-cols-2">{journey.map((j, i) => <div key={i} className="flex gap-2 rounded-xl border border-line p-2.5"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-white">{i + 1}</span><div><h4 className="text-[12px] font-bold text-ink">{j.title}</h4>{j.desc && <p className="mt-0.5 text-[11px] leading-5 text-ink-muted">{j.desc}</p>}</div></div>)}</div></div>}
        {accr.length > 0 && <div><h3 className="mb-2 text-[13px] font-bold text-brand-deep">{en ? "Accreditations & Quality" : "الاعتمادات والجودة"}</h3><div className="flex flex-wrap gap-1.5">{accr.map((a, i) => <span key={i} className="rounded-full bg-surface px-3 py-1 text-[11px] font-semibold text-brand-dark ring-1 ring-brand/15">{a}</span>)}</div></div>}
        {!intro && !stats.length && !journey.length && !accr.length && <PreviewShell dir={dir} empty en={en} />}
      </div>
    );
  }

  // 5) معرض صور الفرع — شبكة صور
  if (has("gallery")) {
    const imgs = (Array.isArray(values.gallery) ? (values.gallery as unknown[]) : []).map((x) => String(typeof x === "string" ? x : ((x as Record<string, unknown>)?.image ?? ""))).filter(Boolean).map((s) => (/^(https?:|data:|blob:|\/)/.test(s) ? s : "/" + s.replace(/^\/+/, "")));
    // نفس قاعدة الموقع: صور التصميم الافتراضية القديمة متتعرضش، ولو مفيش صور حقيقية القسم بيتخفي من صفحة الفرع
    const real = imgs.filter((s) => !s.includes("/figma/branch-gallery/"));
    if (!real.length) return <div dir={dir} className="rounded-xl border border-dashed border-line bg-white p-6 text-center text-[12px] leading-6 text-ink-soft">{en ? "No photos yet — the photos section is hidden on this branch's page until you add photos." : "لا توجد صور بعد — قسم الصور مخفي في صفحة هذا الفرع حتى تضيف صورًا."}</div>;
    return <div dir={dir} className="grid grid-cols-3 gap-2 rounded-xl bg-surface/40 p-3">{real.map((s, i) => (
      isVideo(s)
        ? <div key={i} className="relative h-24 w-full overflow-hidden rounded-lg bg-black ring-1 ring-line"><video src={s} muted playsInline preload="metadata" className="h-full w-full object-contain" /><span className="pointer-events-none absolute inset-0 flex items-center justify-center"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></span></span></div>
        : /* eslint-disable-next-line @next/next/no-img-element */ <img key={i} src={s} alt="" className="h-24 w-full rounded-lg bg-white object-contain ring-1 ring-line" />
    ))}</div>;
  }

  // 6) بيانات الفرع الأساسية (الهيرو) — الاسم + المدينة + التقييم + صفوف معلومات + زرّان
  const rating = raw("rating");
  const reviews = raw("reviews_count");
  const infoRows = [
    { label: en ? "Phone Number" : "رقم الهاتف", value: raw("phone"), icon: "phone" },
    { label: en ? "Evening Phone" : "رقم المساء", value: raw("phone_evening"), icon: "phone" },
    { label: en ? "Email" : "البريد الإلكتروني", value: raw("email"), icon: "mail" },
    { label: en ? "Branch Manager" : "مدير الفرع", value: SHOW_BRANCH_MANAGER ? (en ? (raw("manager_en") || raw("manager")) : raw("manager")) : "", icon: "user" }, // مخفي على الموقع ⇒ مخفي في المعاينة
    { label: en ? "Working Hours" : "ساعات العمل", value: ps("hours"), icon: "clock" },
    { label: en ? "Address" : "العنوان", value: ps("address"), icon: "pin" },
  ].filter((r) => r.value);
  const ICON: Record<string, React.ReactNode> = {
    phone: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" /></svg>,
    mail: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>,
    user: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>,
    clock: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" strokeLinecap="round" /></svg>,
    pin: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 12-9 12s-9-5-9-12a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>,
  };
  return (
    <div dir={dir} className="rounded-2xl bg-gradient-to-b from-[#ebf7f9] to-white p-4 text-start ring-1 ring-line">
      <h1 className="text-xl font-extrabold text-ink">{ps("name") || branchName}</h1>
      {ps("city") && <p className="mt-1 text-[13px] text-brand">{en ? `${ps("city")}, Saudi Arabia` : `${ps("city")} ، السعودية`}</p>}
      {(rating || reviews) && <div className="mt-2 flex items-center gap-2">{reviews && <span className="text-[11px] text-ink-soft">{en ? `(${reviews} reviews)` : `(${reviews} تقييم)`}</span>}{rating && <span className="text-[12px] font-bold text-ink">{rating}</span>}<span className="flex">{Array.from({ length: 5 }).map((_, i) => <svg key={i} width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="text-brand"><polygon points="12 2 15 8.9 22.5 9.3 16.7 14 18.6 21.2 12 17.2 5.4 21.2 7.3 14 1.5 9.3 9 8.9" /></svg>)}</span></div>}
      {infoRows.length > 0 && <div className="mt-4 space-y-2.5">{infoRows.map((r, i) => <div key={i} className="flex items-center gap-2.5"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">{ICON[r.icon]}</span><div><p className="text-[10px] text-ink-soft">{r.label}</p><p className="text-[12px] font-semibold text-ink" dir={r.icon === "phone" || r.icon === "mail" ? "ltr" : undefined}>{r.value}</p></div></div>)}</div>}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row"><span className="flex items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-[11px] font-semibold text-white"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" /></svg>{en ? "Download Profile" : "تحميل البروفايل"}</span><span className="flex items-center justify-center gap-1.5 rounded-xl border border-brand px-4 py-2 text-[11px] font-semibold text-brand"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11" /></svg>{en ? "Directions" : "الاتجاهات"}</span></div>
    </div>
  );
}

// ===== معاينة أقسام «روّادنا» (مطابقة لبطاقة الأخصائي + نافذة التفاصيل) =====
function SpecialistGroupPreview({ bases, values, lang }: { bases: string[]; values: Record<string, unknown>; lang: "ar" | "en" }) {
  const en = lang === "en";
  const dir = en ? "ltr" : "rtl";
  const has = (b: string) => bases.includes(b);
  const ps = (base: string) => { const v = en ? (values[`${base}_en`] || values[`${base}_ar`]) : values[`${base}_ar`]; return typeof v === "string" ? v : ""; };
  const pl = (base: string): string[] => { const e = values[`${base}_en`], a = values[`${base}_ar`]; const v = en ? ((Array.isArray(e) && e.length) ? e : a) : a; return Array.isArray(v) ? (v as string[]) : []; };
  const rawImg = String(values.image_file || values.image || "");
  const img = rawImg ? (/^(https?:|data:|blob:|\/)/.test(rawImg) ? rawImg : "/" + rawImg.replace(/^\/+/, "")) : "";
  const cal = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>;
  const pin = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M21 10c0 7-9 12-9 12s-9-5-9-12a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>;
  const ribbon = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><circle cx="12" cy="8" r="6" /><path d="M8.5 13.5L7 22l5-3 5 3-1.5-8.5" /></svg>;
  const clock = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" strokeLinecap="round" /></svg>;
  const Info = ({ i, t }: { i: React.ReactNode; t: string }) => t ? <span className="flex items-center gap-1.5 text-[11px] text-ink-muted"><span className="text-ink-soft">{i}</span>{t}</span> : null;

  // نافذة التفاصيل — رأس متدرّج + شرائح + نبذة + مؤهلات
  if (has("about") || has("qualifications")) {
    const chips = [
      { i: ribbon, label: en ? "Years of Experience" : "سنوات الخبرة", v: ps("experience") },
      { i: pin, label: en ? "Available Branches" : "الفروع المتواجد بها", v: ps("branches") },
      { i: cal, label: en ? "Working Days" : "أيام العمل", v: ps("days") },
      { i: clock, label: en ? "Working Hours" : "ساعات العمل", v: ps("hours") },
    ].filter((c) => c.v);
    const quals = pl("qualifications");
    return (
      <div dir={dir} className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-line">
        <div className="flex items-center gap-3 bg-gradient-to-bl from-brand to-brand-dark p-4 text-white">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-white/10 ring-2 ring-white/20">{img ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={img} alt="" className="h-16 w-16 object-contain" /> : null}</div>
          <div className="flex-1 text-start">
            <h3 className="text-base font-extrabold">{ps("name") || (en ? "Specialist name" : "اسم الأخصائي")}</h3>
            {ps("specialty") && <span className="mt-1 inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold">{ps("specialty")}</span>}
            {ps("branch") && <p className="mt-1 flex items-center gap-1.5 text-[12px] text-white/90">{pin}{ps("branch")}</p>}
          </div>
        </div>
        <div className="space-y-3 p-4">
          {chips.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {chips.map((c, i) => <div key={i} className="rounded-xl bg-surface p-2 text-start"><span className="flex items-center gap-1.5 text-[10px] text-ink-soft"><span className="text-brand">{c.i}</span>{c.label}</span><p className="mt-0.5 text-[12px] font-bold text-ink">{c.v}</p></div>)}
            </div>
          )}
          {ps("about") && <div><h4 className="flex items-center gap-2 text-[13px] font-bold text-ink"><span className="h-4 w-1 rounded-full bg-brand" />{en ? "About the Specialist" : "نبذة عن الأخصائي"}</h4><p className="mt-1.5 text-[12px] leading-6 text-ink-muted">{ps("about")}</p></div>}
          {quals.length > 0 && <div><h4 className="flex items-center gap-2 text-[13px] font-bold text-ink"><span className="h-4 w-1 rounded-full bg-brand" />{en ? "Certifications & Qualifications" : "الشهادات والمؤهلات"}</h4><ul className="mt-1.5 space-y-1">{quals.map((q, i) => <li key={i} className="flex items-start gap-2 text-[12px] leading-6 text-ink-muted"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 shrink-0 text-brand"><circle cx="12" cy="12" r="9" /><path d="M8.5 12l2.2 2.2L15.5 9.5" strokeLinecap="round" strokeLinejoin="round" /></svg>{q}</li>)}</ul></div>}
        </div>
      </div>
    );
  }

  // بطاقة الأخصائي (الشبكة) — صورة + وسم التخصص + الاسم + الوصف + شبكة معلومات + زر
  return (
    <div dir={dir} className="flex flex-col overflow-hidden rounded-[18px] border border-line bg-white">
      <div className="relative h-48 w-full bg-[#f3f5f6]">{img ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={img} alt="" className="h-48 w-full object-contain" /> : <div className="flex h-48 items-center justify-center text-[11px] text-ink-soft">{en ? "No image" : "لا صورة"}</div>}</div>
      <div className="flex flex-1 flex-col gap-2.5 p-4 text-start">
        {ps("specialty") && <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#e8f7f8] px-2.5 py-1 text-[11px] font-semibold text-[#1a9aa5]">{ps("specialty")}<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><circle cx="7" cy="7" r="1.2" /></svg></span>}
        <h3 className="text-base font-bold text-ink">{ps("name") || (en ? "Specialist name" : "اسم الأخصائي")}</h3>
        {ps("desc") && <p className="text-[12px] leading-6 text-ink-muted">{ps("desc")}</p>}
        <div className="grid grid-cols-2 gap-y-2">
          <Info i={cal} t={ps("days")} /><Info i={pin} t={ps("branch")} />
          <Info i={ribbon} t={ps("experience")} /><Info i={clock} t={ps("hours")} />
        </div>
        <div className="mt-1 flex items-center justify-center gap-1.5 rounded-[14px] bg-brand py-2 text-[11px] font-semibold text-white">{en ? "View Details" : "عرض التفاصيل"}<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg></div>
      </div>
    </div>
  );
}

// ===== معاينة أقسام «أبطال عبور» (قصة نجاح): البطاقة + نافذة التفاصيل =====
function SuccessGroupPreview({ bases, values, lang }: { bases: string[]; values: Record<string, unknown>; lang: "ar" | "en" }) {
  const en = lang === "en";
  const dir = en ? "ltr" : "rtl";
  const has = (b: string) => bases.includes(b);
  const ps = (base: string) => { const v = en ? (values[`${base}_en`] || values[`${base}_ar`]) : values[`${base}_ar`]; return typeof v === "string" ? v : ""; };
  const pl = (base: string): string[] => { const e = values[`${base}_en`], a = values[`${base}_ar`]; const v = en ? ((Array.isArray(e) && e.length) ? e : a) : a; return Array.isArray(v) ? (v as string[]) : []; };
  const rawImg = String(values.image_file || values.image || "");
  const img = rawImg ? (/^(https?:|data:|blob:|\/)/.test(rawImg) ? rawImg : "/" + rawImg.replace(/^\/+/, "")) : "";

  // نافذة «عرض التفاصيل»
  if (has("journey") || has("results") || has("program") || has("badge")) {
    const badge = ps("badge"); const program = ps("program"); const journey = ps("journey"); const results = pl("results");
    const clock = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" strokeLinecap="round" /></svg>;
    const users = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    const book = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></svg>;
    const stats = [
      { i: clock, label: en ? "Duration" : "المدة", v: ps("meta_duration") },
      { i: users, label: en ? "Age" : "الفئة العمرية", v: ps("age") },
      { i: book, label: en ? "Program" : "البرنامج", v: program },
    ].filter((s) => s.v);
    return (
      <div dir={dir} className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-line">
        {/* رأس زخرفي */}
        <div className="relative h-24 bg-[#e8f7f9]">
          <span className="absolute start-1/2 top-3 -translate-x-1/2 text-lg font-extrabold tracking-tight text-brand/30">{en ? "Oboor" : "عبور"}</span>
          {badge && <span className="absolute end-2 top-1/2 z-10 inline-flex -translate-y-1/2 items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-[9px] font-bold text-white shadow">{badge}</span>}
          <div className="absolute left-1/2 top-1/2 h-16 w-14 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl bg-white p-1 shadow-md">
            {img ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={img} alt="" className="h-full w-full rounded-lg object-contain" /> : <div className="h-full w-full rounded-lg bg-surface" />}
          </div>
        </div>
        <div className="space-y-2 p-4">
          <h3 className="text-center text-sm font-extrabold text-ink">{ps("name") || (en ? "Name" : "الاسم")}{ps("age") ? ` - ${ps("age")}` : ""}</h3>
          {stats.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {stats.map((s, i) => <div key={i} className="rounded-xl border border-brand/15 bg-[#f3fbfc] p-2 text-start"><span className="flex items-center gap-1 text-[9px] font-medium text-brand-dark"><span className="text-brand">{s.i}</span>{s.label}</span><p className="mt-0.5 text-[11px] font-bold text-ink">{s.v}</p></div>)}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-[#f4dcdc] bg-[#fdf3f3] p-2 text-start"><p className="text-[9px] font-bold text-[#d9534f]">{en ? "Before" : "قبل الالتحاق"}</p><p className="mt-0.5 text-[10px] leading-4 text-ink-muted">{ps("before")}</p></div>
            <div className="rounded-xl border border-brand/15 bg-[#eef9fa] p-2 text-start"><p className="text-[9px] font-bold text-brand-dark">{en ? "After" : "بعد البرنامج"}</p><p className="mt-0.5 text-[10px] leading-4 text-ink-muted">{ps("after")}</p></div>
          </div>
          {journey && <div><h4 className="flex items-center gap-1.5 text-[12px] font-bold text-ink"><span className="h-3.5 w-1 rounded-full bg-brand" />{en ? "Treatment Journey" : "رحلة العلاج"}</h4><p className="mt-1 text-[11px] leading-5 text-ink-muted">{journey}</p></div>}
          {results.length > 0 && <div><h4 className="flex items-center gap-1.5 text-[12px] font-bold text-ink"><span className="h-3.5 w-1 rounded-full bg-brand" />{en ? "Key Results" : "أبرز النتائج"}</h4><ul className="mt-1 grid grid-cols-1 gap-1 sm:grid-cols-2">{results.map((r, i) => <li key={i} className="flex items-start gap-1.5 text-[11px] leading-5 text-ink-muted"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 shrink-0 text-brand"><circle cx="12" cy="12" r="9" /><path d="M8.5 12l2.2 2.2L15.5 9.5" strokeLinecap="round" strokeLinejoin="round" /></svg>{r}</li>)}</ul></div>}
          {ps("quote") && (
            <div className="rounded-2xl border border-brand/20 bg-[#f3fbfc] p-3 text-start">
              <p className="text-[11px] leading-5 text-ink">“{ps("quote")}”</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[10px] font-semibold text-ink"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>{ps("author")}{ps("meta_duration") && <span className="text-ink-soft"> · {ps("meta_duration")}</span>}</span>
                <div className="flex gap-0.5">{Array.from({ length: 5 }).map((_, i) => <svg key={i} width="11" height="11" viewBox="0 0 24 24" fill="currentColor" className="text-[#f5b50a]"><polygon points="12 2 15 8.9 22.5 9.3 16.7 14 18.6 21.2 12 17.2 5.4 21.2 7.3 14 1.5 9.3 9 8.9" /></svg>)}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // بطاقة القصة (نفس كارت الموقع)
  return <div dir={dir}><MiniStoryCard s={values} en={en} /></div>;
}

// ===== معاينة «بطاقات أنواع التقييم» (assessment-cards) =====
function AssessmentCardGroupPreview({ bases, values, lang }: { bases: string[]; values: Record<string, unknown>; lang: "ar" | "en" }) {
  const en = lang === "en";
  const dir = en ? "ltr" : "rtl";
  const has = (b: string) => bases.includes(b);
  const ps = (base: string) => { const v = en ? (values[`${base}_en`] || values[`${base}_ar`]) : values[`${base}_ar`]; return typeof v === "string" ? v : ""; };
  const qlist = ((): string[] => { const e = values.question_list_en, a = values.question_list_ar; const v = en ? ((Array.isArray(e) && e.length) ? e : a) : a; return Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : String((x as Record<string, unknown>)?.q ?? (x as Record<string, unknown>)?.text ?? (x as Record<string, unknown>)?.question_ar ?? ""))).filter(Boolean) : []; })();
  const clock = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" strokeLinecap="round" /></svg>;
  const qic = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" /><path d="M12 17h.01" /></svg>;
  const age = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>;

  // قائمة الأسئلة (الأسئلة التمهيدية لهذا النوع)
  if (has("question_list")) {
    if (!qlist.length) return <PreviewShell dir={dir} empty en={en} />;
    return (
      <div dir={dir} className="space-y-2">
        <p className="text-[11px] font-semibold text-ink-soft">{en ? "Preliminary Questions" : "أسئلة تمهيدية"}</p>
        {qlist.map((q, i) => (
          <div key={i} className="rounded-2xl border border-line bg-surface/40 p-2.5 text-start">
            <p className="text-[12px] font-semibold text-ink"><span className="me-1 text-brand">{i + 1}.</span>{q}</p>
          </div>
        ))}
      </div>
    );
  }

  // بطاقة نوع التقييم — أيقونة + عنوان + وصف + شبكة (المدة/الأسئلة/الفئة)
  // «عدد الأسئلة» يُحسب تلقائياً من قائمة الأسئلة (مطابق للموقع: qLabel)
  const qLabel = (n: number) => {
    if (en) return `${n} question${n === 1 ? "" : "s"}`;
    if (n === 1) return "سؤال واحد";
    if (n === 2) return "سؤالان";
    if (n >= 3 && n <= 10) return `${n} أسئلة`;
    return `${n} سؤالاً`;
  };
  const metas = [
    { i: clock, label: en ? "Duration" : "المدة", v: ps("duration") },
    { i: qic, label: en ? "Questions" : "الأسئلة", v: qLabel(qlist.length) },
    { i: age, label: en ? "Age" : "الفئة", v: ps("age_range") },
  ];
  return (
    <div dir={dir} className="flex flex-col rounded-2xl border border-line bg-white p-4 text-start shadow-sm">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-brand">{CMS_ICONS[ps("icon") || String(values.icon || "")] ?? CMS_ICONS[String(values.icon || "")] ?? CMS_ICONS.star}</span>
      <h3 className="mt-2 text-[14px] font-bold text-ink">{ps("title") || (en ? "Assessment type" : "نوع التقييم")}</h3>
      {ps("desc") && <p className="mt-1 text-[12px] leading-6 text-ink-muted">{ps("desc")}</p>}
      {metas.some((m) => m.v) && (
        <div className="mt-3 grid grid-cols-3 gap-1 border-t border-line pt-3 text-center">
          {metas.map((m, i) => (
            <div key={i}>
              <span className="flex items-center justify-center gap-1 text-[10px] text-ink-soft"><span className="text-brand">{m.i}</span>{m.label}</span>
              <p className="mt-0.5 text-[11px] font-bold text-ink">{m.v || "—"}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ===== معاينة أقسام «الوظائف» (مطابقة لـ /careers/[slug]) =====
function CareerGroupPreview({ bases, values, lang }: { bases: string[]; values: Record<string, unknown>; lang: "ar" | "en" }) {
  const en = lang === "en";
  const dir = en ? "ltr" : "rtl";
  const has = (b: string) => bases.includes(b);
  const ps = (base: string) => { const v = en ? (values[`${base}_en`] || values[`${base}_ar`]) : values[`${base}_ar`]; return typeof v === "string" ? v : ""; };
  const pl = (base: string): string[] => { const e = values[`${base}_en`], a = values[`${base}_ar`]; const v = en ? ((Array.isArray(e) && e.length) ? e : a) : a; return Array.isArray(v) ? (v as string[]) : []; };
  const pin = <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M21 10c0 7-9 12-9 12s-9-5-9-12a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>;
  const clock = <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" strokeLinecap="round" /></svg>;
  const bag = <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>;
  const cal = <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>;

  // المهام والمسؤوليات — عنوان + قائمة بعلامات صح
  if (has("responsibilities")) {
    const items = pl("responsibilities");
    return (
      <div dir={dir} className="rounded-2xl border border-line bg-white p-4 text-start">
        <h2 className="text-base font-extrabold text-ink">{en ? "Duties & Responsibilities" : "المهام والمسؤوليات"}</h2>
        {items.length ? <ul className="mt-2 space-y-1.5">{items.map((r, i) => <li key={i} className="flex items-start gap-2 text-[12px] leading-6 text-ink-muted"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 shrink-0 text-brand"><circle cx="12" cy="12" r="9" /><path d="M8.5 12l2.2 2.2L15.5 9.5" strokeLinecap="round" strokeLinejoin="round" /></svg>{r}</li>)}</ul> : <p className="mt-1 text-[11px] text-ink-soft">{en ? "No items yet" : "لا توجد بنود بعد"}</p>}
      </div>
    );
  }

  // الخبرة والمتطلبات — قائمة نقاط + كارت «ملخص الوظيفة»
  if (has("requirements") || has("experience") || has("start_date")) {
    const reqs = pl("requirements");
    const rows = [
      { label: en ? "City" : "المدينة", v: ps("city") },
      { label: en ? "Employment" : "الدوام", v: ps("employment") },
      { label: en ? "Experience" : "الخبرة", v: ps("experience") },
      { label: en ? "Start date" : "المباشرة", v: ps("start_date") },
    ].filter((r) => r.v);
    return (
      <div dir={dir} className="space-y-3">
        {reqs.length > 0 && (
          <div className="rounded-2xl border border-line bg-white p-4 text-start">
            <h2 className="text-base font-extrabold text-ink">{en ? "Required Experience" : "الخبرة المطلوبة"}</h2>
            <ul className="mt-2 space-y-1.5">{reqs.map((r, i) => <li key={i} className="flex items-start gap-2 text-[12px] leading-6 text-ink-muted"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />{r}</li>)}</ul>
          </div>
        )}
        {rows.length > 0 && (
          <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
            <h3 className="bg-gradient-to-bl from-brand to-brand-dark px-4 py-3 text-center text-[13px] font-bold text-white">{en ? "Job Summary" : "ملخص الوظيفة"}</h3>
            <div className="divide-y divide-line">{rows.map((r, i) => <div key={i} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[12px]"><span className="font-bold text-ink">{r.v}</span><span className="text-ink-soft">{r.label}</span></div>)}</div>
            <div className="p-3"><div className="flex items-center justify-center gap-1.5 rounded-xl bg-brand py-2 text-[11px] font-semibold text-white"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" /></svg>{en ? "Apply Now" : "قدّم الآن"}</div></div>
          </div>
        )}
        {!reqs.length && !rows.length && <PreviewShell dir={dir} empty en={en} />}
      </div>
    );
  }

  // الوصف الوظيفي — عنوان + فقرة
  if (has("description")) {
    return (
      <div dir={dir} className="rounded-2xl border border-line bg-white p-4 text-start">
        <h2 className="text-base font-extrabold text-ink">{en ? "Job Description" : "الوصف الوظيفي"}</h2>
        {ps("description") ? <p className="mt-2 text-[12px] leading-7 text-ink-muted">{ps("description")}</p> : <p className="mt-1 text-[11px] text-ink-soft">{en ? "No description yet" : "لا يوجد وصف بعد"}</p>}
      </div>
    );
  }

  // الهيرو — قسم داكن + العنوان + وسوم + زر التقديم
  const isNew = Boolean(values.is_new);
  const chips = [
    { i: pin, v: ps("city") },
    { i: clock, v: ps("employment") },
    { i: bag, v: ps("department") },
    { i: cal, v: ps("date") ? `${en ? "Posted: " : "تاريخ الطرح: "}${ps("date")}` : "" },
  ].filter((c) => c.v);
  return (
    <div dir={dir} className="rounded-2xl bg-gradient-to-bl from-brand-deep to-[#0a2329] p-5 text-white">
      <div className="flex items-start justify-between gap-3">
        <div className="text-start">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-extrabold">{ps("title") || (en ? "Job title" : "المسمى الوظيفي")}</h1>
            {isNew && <span className="rounded-full bg-brand px-2 py-0.5 text-[9px] font-bold text-white">{en ? "New" : "جديد"}</span>}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">{chips.map((c, i) => <span key={i} className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-medium text-white/90"><span className="text-brand">{c.i}</span>{c.v}</span>)}</div>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-[10px] font-semibold text-white"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" /></svg>{en ? "Apply Now" : "قدّم الآن"}</span>
      </div>
    </div>
  );
}

export function GroupPreview({ type, bases, values, lang }: { type: string; bases: string[]; values: Record<string, unknown>; lang: "ar" | "en" }) {
  const en = lang === "en";
  const dir = en ? "ltr" : "rtl";
  const has = (b: string) => bases.includes(b);
  // معاينات مطابقة بحسب نوع العنصر (كل صفحة لها تصميم أقسامها)
  if (type === "success") return <SuccessGroupPreview bases={bases} values={values} lang={lang} />;
  if (type === "assessment-cards") return <AssessmentCardGroupPreview bases={bases} values={values} lang={lang} />;
  if (type === "careers") return <CareerGroupPreview bases={bases} values={values} lang={lang} />;
  if (type === "programs") return <ProgramGroupPreview bases={bases} values={values} lang={lang} />;
  if (type === "services") return <ClinicalGroupPreview bases={bases} values={values} lang={lang} />;
  if (type === "techniques") return <TechniqueGroupPreview bases={bases} values={values} lang={lang} />;
  if (type === "branches") return <BranchGroupPreview bases={bases} values={values} lang={lang} />;
  if (type === "specialists") return <SpecialistGroupPreview bases={bases} values={values} lang={lang} />;
  // المعاينة تقرأ فيلدز مجموعتها فقط (لا تتسرّب لحقول أقسام تانية)
  const gs = (base: string) => { if (!has(base)) return ""; const v = en ? (values[`${base}_en`] || values[`${base}_ar`]) : values[`${base}_ar`]; return typeof v === "string" ? v : ""; };
  const gl = (base: string): unknown[] => {
    if (!has(base)) return [];
    const arEn = values[`${base}_en`]; const arAr = values[`${base}_ar`];
    const v = en ? ((Array.isArray(arEn) && arEn.length) ? arEn : arAr) : arAr;
    return Array.isArray(v) ? v : (Array.isArray(values[base]) ? (values[base] as unknown[]) : []);
  };
  const rawImg = (has("image") || has("image_file")) ? String(values.image_file || values.image || values.image_path || "") : "";
  const img = rawImg ? (/^(https?:|data:|blob:|\/)/.test(rawImg) ? rawImg : "/" + rawImg.replace(/^\/+/, "")) : "";

  // 0) بطاقة الخبر (إعلامنا) — صورة + وسم التصنيف + تاريخ + عنوان + وصف (مطابقة NewsCard)
  if (has("desc") && (has("image") || has("image_file")) && (has("title") || has("name"))) {
    const cardTitle = gs("title") || gs("name");
    const cat = gs("category");
    const date = gs("date");
    const desc = gs("desc");
    return (
      <article dir={dir} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        <div className="relative h-44 w-full bg-surface">
          {img
            ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={img} alt="" className="h-44 w-full object-contain" />
            : <div className="flex h-44 w-full items-center justify-center text-[11px] text-ink-soft">{en ? "No image" : "لا صورة"}</div>}
          {cat && <span className="absolute end-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-brand shadow-sm backdrop-blur">{cat}</span>}
        </div>
        <div className="flex flex-1 flex-col p-5 text-start">
          {date && <p className="flex items-center gap-1.5 text-xs text-ink-soft"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>{date}</p>}
          <h3 className="mt-2 text-base font-bold leading-7 text-ink">{cardTitle || (en ? "Article title" : "عنوان الخبر")}</h3>
          {desc && <p className="mt-2 flex-1 text-sm leading-7 text-ink-muted">{desc}</p>}
          <span className="mt-4 flex items-center gap-1 text-sm font-semibold text-brand">{en ? "Read More" : "اقرأ المزيد"}<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="dir-flip"><path strokeLinecap="round" strokeLinejoin="round" d="M15 18l-6-6 6-6" /></svg></span>
        </div>
      </article>
    );
  }

  // 1) قوائم المحتوى (فقرات / نقاط / بطاقات / صور)
  const listBase = LIST_BASES.find(has);
  if (listBase) {
    const items = gl(listBase);
    if (listBase === "gallery") {
      const imgs = items.map((x) => String(typeof x === "string" ? x : ((x as Record<string, unknown>)?.image ?? ""))).filter(Boolean).map((s) => (/^(https?:|\/)/.test(s) ? s : "/" + s.replace(/^\/+/, "")));
      if (!imgs.length) return <PreviewShell dir={dir} empty en={en} />;
      return <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface/40 p-3">{imgs.map((s, i) => (/* eslint-disable-next-line @next/next/no-img-element */<img key={i} src={s} alt="" className="h-20 w-full rounded-lg object-contain bg-surface ring-1 ring-line" />))}</div>;
    }
    const objCards = items.length > 0 && typeof items[0] === "object" && (("title_ar" in (items[0] as object)) || ("desc_ar" in (items[0] as object)) || ("icon" in (items[0] as object)));
    if (objCards) {
      return (
        <div dir={dir} className="grid gap-2 rounded-xl bg-surface/40 p-3 sm:grid-cols-2">
          {items.map((it, i) => { const o = it as Record<string, unknown>; const icon = String(o.icon ?? ""); const title = en ? String(o.title_en || o.title_ar || "") : String(o.title_ar || ""); const desc = en ? String(o.desc_en || o.desc_ar || "") : String(o.desc_ar || ""); return (
            <div key={i} className="rounded-2xl border border-line bg-white p-3 text-center shadow-sm">
              {icon && <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-brand/10 text-brand">{CMS_ICONS[icon] ?? CMS_ICONS.star}</span>}
              <h5 className="mt-1.5 text-[13px] font-bold text-ink">{title || "—"}</h5>
              {desc && <p className="mt-1 text-[11px] leading-5 text-ink-muted">{desc}</p>}
            </div>); })}
        </div>
      );
    }
    // body = فقرات؛ باقي القوائم النصية = نقاط بعلامة صح
    const strs = items.map((it) => itemText(it, en)).filter(Boolean);
    if (!strs.length) return <PreviewShell dir={dir} empty en={en} />;
    if (listBase === "body") {
      return <div dir={dir} className="space-y-3 rounded-xl bg-white p-4 text-start shadow-sm ring-1 ring-line">{strs.map((s, i) => <p key={i} className="text-[12px] leading-7 text-ink-muted">{s}</p>)}</div>;
    }
    return (
      <ul dir={dir} className="space-y-2 rounded-xl bg-white p-4 text-start shadow-sm ring-1 ring-line">
        {strs.map((s, i) => <li key={i} className="flex items-start gap-2 text-[12px] leading-6 text-ink-muted"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 shrink-0 text-brand"><circle cx="12" cy="12" r="9" /><path d="M8.5 12l2.2 2.2L15.5 9.5" strokeLinecap="round" strokeLinejoin="round" /></svg>{s}</li>)}
      </ul>
    );
  }

  // 2) تفاصيل الفعالية (تاريخ/وقت/مكان/فئة/مقاعد)
  if (EVENT_BASES.some(has)) {
    const rows = EVENT_BASES.filter((b) => b !== "reg_status").map((b) => ({ b, label: { date: en ? "Date" : "التاريخ", time: en ? "Time" : "الوقت", location: en ? "Location" : "المكان", audience: en ? "Audience" : "الفئة المستهدفة", seats: en ? "Seats" : "عدد المقاعد" }[b], value: gs(b) })).filter((r) => r.value);
    const reg = gs("reg_status");
    if (!rows.length && !reg) return <PreviewShell dir={dir} empty en={en} />;
    return (
      <div dir={dir} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-line">
        <div className="bg-brand px-4 py-3 text-center text-sm font-bold text-white">{en ? "Event details" : "تفاصيل الفعالية"}</div>
        <div className="space-y-3 p-4">
          {rows.map((r) => (
            <div key={r.b} className="flex items-center justify-between gap-3 text-start">
              <div><p className="text-[10px] text-ink-soft">{r.label}</p><p className="text-[12px] font-semibold text-ink">{r.value}</p></div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">{CMS_ICONS[EVENT_ICON[r.b]] ?? CMS_ICONS.star}</span>
            </div>
          ))}
          {reg && <p className="rounded-lg bg-brand/5 px-3 py-2 text-center text-[11px] font-semibold text-brand">{reg}</p>}
        </div>
      </div>
    );
  }

  // 3) هيرو (صورة + عنوان + عنوان فرعي)
  const title = gs("title") || gs("name") || gs("heading");
  const sub = gs("subtitle") || gs("about") || gs("badge");
  if (img && title) {
    return (
      <div dir={dir} className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img} alt="" className="h-36 w-full object-contain bg-surface" />
        <div className="p-4 text-start"><h4 className="text-base font-bold text-ink">{highlight(title)}</h4>{sub && <p className="mt-1 text-[12px] leading-6 text-ink-muted">{sub}</p>}</div>
      </div>
    );
  }

  // 4) عام: عنوان + نص/فقرات
  const text = gs("text") || gs("about") || gs("desc") || gs("subtitle") || sub;
  if (!title && !text) return <PreviewShell dir={dir} empty en={en} />;
  return (
    <div dir={dir} className="rounded-xl bg-white p-4 text-start shadow-sm ring-1 ring-line">
      {title && <h4 className="text-base font-bold leading-snug text-ink">{highlight(title)}</h4>}
      {text.split("\n").filter((p) => p.trim()).map((p, i) => <p key={i} className="mt-1.5 text-[12px] leading-6 text-ink-muted">{p}</p>)}
    </div>
  );
}

function PreviewShell({ dir, empty, en }: { dir: string; empty?: boolean; en: boolean }) {
  return <div dir={dir} className="rounded-xl border border-dashed border-line bg-white p-6 text-center text-[12px] text-ink-soft/60">{empty ? (en ? "Preview appears here as you type" : "المعاينة تظهر هنا أثناء الكتابة") : ""}</div>;
}

// ===== معاينة عنصر قائمة مفرد (خبر/فرع/أخصائي/قصة…) — كارت عام =====
export function ItemPreview({ values, lang }: { type: string; values: Record<string, unknown>; lang: "ar" | "en" }) {
  const en = lang === "en";
  const g = (base: string) => {
    const v = en ? (values[`${base}_en`] || values[`${base}_ar`]) : values[`${base}_ar`];
    return typeof v === "string" ? v : "";
  };
  const title = g("name") || g("title") || g("heading") || g("label");
  const badge = g("specialty") || g("category") || g("badge") || g("role") || g("region") || g("tag");
  const desc = g("desc") || g("excerpt") || g("about") || g("subtitle") || g("bio") || g("content");
  const rawImg = String(values.image_file || values.image || values.image_path || values.logo_path || "");
  const img = rawImg ? (/^(https?:|data:|blob:|\/)/.test(rawImg) ? rawImg : "/" + rawImg.replace(/^\/+/, "")) : "";
  const empty = !title && !badge && !desc && !img;
  return (
    <div dir={en ? "ltr" : "rtl"} className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      {img && (
        <div className="relative h-40 w-full bg-surface">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img} alt="" className="h-full w-full object-contain bg-surface" />
        </div>
      )}
      <div className="p-4 text-start">
        {empty && <p className="text-sm text-ink-soft/60">{en ? "Preview appears here as you type" : "المعاينة تظهر هنا أثناء الكتابة"}</p>}
        {badge && <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-brand/10 px-3 py-1 text-[11px] font-semibold text-brand">{badge}</span>}
        {title && <h4 className="text-base font-bold leading-snug text-ink">{highlight(title)}</h4>}
        {desc && <p className="mt-1.5 line-clamp-5 text-[12px] leading-6 text-ink-muted">{desc.replace(/\*\*/g, "")}</p>}
      </div>
    </div>
  );
}
