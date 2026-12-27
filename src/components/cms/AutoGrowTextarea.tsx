"use client";

import { useLayoutEffect, useRef, type RefObject, type TextareaHTMLAttributes } from "react";

// يضبط ارتفاع مربع النص على قدر محتواه كاملاً، فلا يحتاج المستخدم للتمرير داخله.
function fit(el: HTMLTextAreaElement) {
  if (!el.offsetParent) return; // مخفي (قسم مطوي): يُضبط عند ظهوره
  el.style.height = "auto";
  const border = el.offsetHeight - el.clientHeight;
  el.style.height = `${el.scrollHeight + border}px`;
}

// يعيد الضبط عند تغيّر النص، وعند تغيّر عرض الخانة (فتح قسم مطوي أو تغيير حجم النافذة)، وبعد تحميل الخط.
export function useAutoGrow(ref: RefObject<HTMLTextAreaElement | null>, value: string) {
  useLayoutEffect(() => {
    if (ref.current) fit(ref.current);
  }, [ref, value]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let width = -1;
    const ro = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => { if (el.clientWidth !== width) { width = el.clientWidth; fit(el); } })
      : null;
    ro?.observe(el);
    let alive = true;
    document.fonts?.ready.then(() => { if (alive) fit(el); });
    return () => { alive = false; ro?.disconnect(); };
  }, [ref]);
}

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange" | "rows"> & {
  value: string;
  onChange: (v: string) => void;
  minRows?: number;
};

export default function AutoGrowTextarea({ value, onChange, minRows = 1, className = "", ...rest }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useAutoGrow(ref, value);
  return (
    <textarea
      {...rest}
      ref={ref}
      rows={minRows}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`${className} resize-none overflow-hidden`}
    />
  );
}
