// نصوص الواجهة القابلة للتعديل من لوحة التحكم (عناصر أقسام الصفحات) — آمن للعميل والسيرفر.
//
// كل عنصر في قسم (page/block/key) يتحوّل إلى مفاتيح نصية:
//   "block.key"          → العنوان (title)
//   "block.key.text"     → النص (text)
//   "block.key.tagline"  → الترويسة الصغيرة (tagline)
//   "block.key.value"    → القيمة (value)
// والقوائم (data) تُجمع في LabelLists بالمفتاح "block.key".
//
// القاعدة: نص اللوحة إن وُجد، وإلا النص الافتراضي المكتوب في الكود حسب اللغة.
// في الإنجليزية لا نسقط للعربي — نسقط للنص الإنجليزي الافتراضي حتى لا يظهر نص عربي للزائر الإنجليزي.

export type Labels = Record<string, string>;
export type LabelLists = Record<string, string[]>;

type Row = {
  block?: string; key?: string;
  title_ar?: string; title_en?: string; text_ar?: string; text_en?: string;
  tagline_ar?: string; tagline_en?: string; value?: string;
  data_ar?: unknown; data_en?: unknown;
};

const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x.trim() : "")).filter(Boolean) : []);

/** يحوّل أقسام صفحة كاملة ({block: rows}) إلى قاموس نصوص حسب اللغة. */
export function packLabels(sections: Record<string, Row[]> | null | undefined, en: boolean): Labels {
  const out: Labels = {};
  if (!sections) return out;
  for (const [block, rows] of Object.entries(sections)) {
    for (const r of rows ?? []) {
      const k = `${block}.${r.key ?? ""}`;
      const title = en ? s(r.title_en) : s(r.title_ar);
      const text = en ? s(r.text_en) : s(r.text_ar);
      const tagline = en ? s(r.tagline_en) : s(r.tagline_ar);
      if (title) out[k] = title;
      if (text) out[`${k}.text`] = text;
      if (tagline) out[`${k}.tagline`] = tagline;
      if (s(r.value)) out[`${k}.value`] = s(r.value);
    }
  }
  return out;
}

/** القوائم (data_ar/data_en) لكل عنصر: "block.key" → عناصر نصية (تُستبعد الفارغة). */
export function packLists(sections: Record<string, Row[]> | null | undefined, en: boolean): LabelLists {
  const out: LabelLists = {};
  if (!sections) return out;
  for (const [block, rows] of Object.entries(sections)) {
    for (const r of rows ?? []) {
      const list = strList(en ? r.data_en : r.data_ar);
      if (list.length) out[`${block}.${r.key ?? ""}`] = list;
    }
  }
  return out;
}

/** قارئ نص: نص اللوحة إن وُجد، وإلا الافتراضي حسب اللغة. يدعم {name} وما شابه عبر vars. */
export function labeler(labels: Labels | undefined | null, en: boolean) {
  return (key: string, ar: string, eng: string, vars?: Record<string, string | number>): string => {
    let v = labels?.[key]?.trim() || (en ? eng : ar);
    if (vars) for (const [n, val] of Object.entries(vars)) v = v.split(`{${n}}`).join(String(val));
    return v;
  };
}

/** قارئ قائمة: قائمة اللوحة إن وُجدت، وإلا الافتراضية حسب اللغة. */
export function lister(lists: LabelLists | undefined | null, en: boolean) {
  return (key: string, ar: string[], eng: string[]): string[] => {
    const v = lists?.[key];
    return v && v.length ? v : en ? eng : ar;
  };
}
