// قفل اسكرول الصفحة وقت فتح نافذة (صورة مكبّرة / تفاصيل) بدون ما الصفحة تتزق:
// لما شريط الاسكرول يختفي بنعوّض عرضه بمسافة على الـbody في نفس الجهة اللي كان فيها.
// وعند القفل بنرجّع التركيز للزرار اللي فتح النافذة (من غير ما نحرّك الصفحة)،
// عشان زرار Tab ميرميش الزائر في آخر الصفحة.
let locks = 0;
let saved: { overflow: string; pl: string; pr: string } | null = null;

export function lockScroll(): () => void {
  const body = document.body;
  const opener = document.activeElement instanceof HTMLElement && document.activeElement !== body ? document.activeElement : null;

  if (locks++ === 0) {
    saved = { overflow: body.style.overflow, pl: body.style.paddingLeft, pr: body.style.paddingRight };
    const gap = window.innerWidth - document.documentElement.clientWidth;
    const probe = body.firstElementChild as HTMLElement | null;
    const before = probe?.getBoundingClientRect().left ?? 0;
    body.style.overflow = "hidden";
    if (gap > 0) {
      const base = parseFloat(getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${base + gap}px`;
      // الشريط كان على الشمال (بعض المتصفحات في الصفحات العربية) ⇒ نعوّض من الشمال بدلًا منه
      const after = probe?.getBoundingClientRect().left ?? 0;
      if (Math.abs(after - before) > 0.5) {
        body.style.paddingRight = saved.pr;
        const baseL = parseFloat(getComputedStyle(body).paddingLeft) || 0;
        body.style.paddingLeft = `${baseL + gap}px`;
      }
    }
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--locks === 0 && saved) {
      body.style.overflow = saved.overflow;
      body.style.paddingLeft = saved.pl;
      body.style.paddingRight = saved.pr;
      saved = null;
    }
    const cur = document.activeElement;
    if (opener && opener.isConnected && (!cur || cur === body || !cur.isConnected)) {
      opener.focus({ preventScroll: true });
    }
  };
}
