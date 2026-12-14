"use client";

import { useState } from "react";
import { pick, type Locale } from "@/i18n/config";

// الرقم المرجعي للطلب بعد الإرسال (نظام المتابعة) — مع زر نسخ
export default function RefNumber({ value, locale }: { value: string; locale: Locale }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  return (
    <div className="mt-5 inline-flex items-center gap-3 rounded-xl border border-brand/25 bg-brand/5 px-4 py-2.5">
      <span className="text-xs font-semibold text-ink-muted">{pick(locale, "رقمك المرجعي للمتابعة", "Your reference number")}</span>
      <span dir="ltr" className="font-mono text-base font-extrabold tracking-wide text-brand-dark">{value}</span>
      <button
        type="button"
        onClick={() => navigator.clipboard?.writeText(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
        className="rounded-lg border border-brand/30 bg-white px-2.5 py-1 text-[11px] font-bold text-brand-dark transition-colors hover:bg-brand hover:text-white"
      >
        {copied ? pick(locale, "تم النسخ", "Copied") : pick(locale, "نسخ", "Copy")}
      </button>
    </div>
  );
}
