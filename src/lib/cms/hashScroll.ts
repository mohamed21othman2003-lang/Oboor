"use client";
// التمرير إلى القسم المذكور في الرابط (#id) بعد تحميل الصفحة.
// صفحات اللوحة والدليل تُرسم على المتصفح بعد جلب البيانات، فالمتصفح لا يجد العنصر لحظة فتح الرابط
// ولا يمرّر إليه. هنا ننتظر ظهور العنصر (حتى ~8 ثوانٍ)، ثم نمرّر إليه ونميّزه لحظيًا حتى يلحظه المستخدم.
import { useEffect } from "react";

const HEADER_OFFSET = 96; // ارتفاع الشريط العلوي الثابت + هامش بسيط

function place(el: HTMLElement, smooth: boolean) {
  const top = el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
  window.scrollTo({ top: Math.max(0, top), behavior: smooth ? "smooth" : "auto" });
}

export function scrollToHash(hash: string = typeof window !== "undefined" ? window.location.hash : "") {
  const id = decodeURIComponent((hash || "").replace(/^#/, ""));
  if (!id) return () => {};
  let tries = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tick = () => {
    const el = document.getElementById(id);
    if (!el) {
      if (++tries < 55) timer = setTimeout(tick, 150);
      return;
    }
    place(el, false);
    // تصحيح ثانٍ بعد استقرار الصور/المحتوى المتأخّر حتى لا ينزاح القسم عن مكانه
    timer = setTimeout(() => place(el, true), 700);
    el.classList.remove("hash-target");
    void el.offsetWidth; // إعادة تشغيل التمييز لو فُتح نفس الرابط مرتين
    el.classList.add("hash-target");
    setTimeout(() => el.classList.remove("hash-target"), 2600);
  };
  tick();
  return () => timer && clearTimeout(timer);
}

// ready: لا نبدأ قبل أن تكون الصفحة جاهزة لرسم محتواها (مثل انتهاء التحقّق من الدخول)
export function useHashScroll(ready = true, key: unknown = null) {
  useEffect(() => {
    if (!ready) return;
    let cancel = scrollToHash();
    const onHash = () => { cancel(); cancel = scrollToHash(); };
    window.addEventListener("hashchange", onHash);
    return () => { cancel(); window.removeEventListener("hashchange", onHash); };
  }, [ready, key]);
}
