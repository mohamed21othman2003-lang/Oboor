"use client";

import { SHOW_BRANCH_MANAGER, HAS_PRIVACY_PAGE, SHOW_BRANCH_STORIES } from "@/lib/flags";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getSchema, getItem, createItem, updateItem, uploadField, uploadImage, resetDefault, listCollection,
  savePreviewDraft, typeLabel, addLabelFor, type FieldSchema, type CmsItem,
} from "@/lib/cms/api";
import { CMS_ICONS, ICON_LABELS, iconNamesFor } from "@/lib/cms/icons";
import { iconByKey, OFFER_ICON_KEYS } from "@/lib/areaIcon";
import { useCmsLang } from "@/lib/cms/i18n";
import { GroupPreview } from "@/components/cms/SectionPreview";
import { isVideo } from "@/lib/media";
import { fieldLabelEn } from "@/lib/cms/fieldLabels";
import CustomSelect from "@/components/ui/Select";
import { lockScroll } from "@/lib/scrollLock";
// تحميل مكوّن قصّ الصورة عند الحاجة فقط (يقلّل حجم باندل المحرّر)
const ImageCropModal = dynamic(() => import("@/components/cms/ImageCropModal"), { ssr: false });

export default function CollectionEditor({ type, id }: { type: string; id: string }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const t = (ar: string, e: string) => (en ? e : ar);
  const L = (f: FieldSchema) => (en ? (fieldLabelEn(f.name) || f.label) : f.label);
  const router = useRouter();
  const sp = useSearchParams();
  const isNew = id === "new";
  const [fields, setFields] = useState<FieldSchema[]>([]);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [baseline, setBaseline] = useState<Record<string, unknown>>({});
  const [hasDefault, setHasDefault] = useState(false);
  const [readonly, setReadonly] = useState(false);
  const [groupField, setGroupField] = useState<string | null>(null); // حقل التجميع (القسم) — مخفي، يُحدَّد عند الإضافة
  const [revealed, setRevealed] = useState<Set<string>>(new Set()); // حقول محتوى اختيارية فارغة أظهرها المستخدم للإضافة
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [previewing, setPreviewing] = useState(false);

  const label = typeLabel(type, lang);

  // معاينة التعديلات الحالية (غير المحفوظة) على الصفحة الحقيقية قبل الحفظ
  async function doPreview() {
    const to = previewHref(type, values);
    if (!to) return;
    setError("");
    setPreviewing(true);
    try {
      await savePreviewDraft(type, id, values);
      window.open(`/api/preview?ref=${type}:${id}&to=${encodeURIComponent(to)}`, "_blank", "noopener");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("تعذّرت المعاينة.", "Could not open the preview."));
    } finally {
      setPreviewing(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    let gf: string | null = null;
    const tasks: Promise<unknown>[] = [
      getSchema(type).then((s) => { setFields(s.fields); setReadonly(s.readonly); gf = s.group_field ?? null; setGroupField(gf); }),
    ];
    if (!isNew) tasks.push(getItem(type, id).then((it) => {
      const v = it as Record<string, unknown>;
      setValues(v);
      setBaseline(v);
      setHasDefault(Boolean(v._has_default));
    }));
    else {
      // عنصر جديد: ابدأ من قيم أوّليّة — تتضمّن الصفحة (page) وحقل التجميع (القسم)
      // القادمين من الرابط، لأن الإضافة تتم من داخل المجموعة. baseline مطابق حتى لا
      // تُحسَب هذه الافتراضيات كتعديل، فيبقى الحفظ معطّلاً حتى يُدخل المستخدم محتوى.
      const init: Record<string, unknown> = {};
      const pg = sp.get("page");
      if (pg) init.page = pg;
      // بعد تحميل المخطّط نعرف حقل التجميع؛ نقرأ قيمته من الرابط
      Promise.resolve(tasks[0]).then(() => {
        if (gf) { const gv = sp.get(gf); if (gv) { setValues((p) => ({ ...p, [gf!]: gv })); setBaseline((p) => ({ ...p, [gf!]: gv })); } }
      });
      setValues(init);
      setBaseline(init);
    }
    Promise.all(tasks).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [type, id, isNew, sp]);

  function set(name: string, v: unknown) {
    setValues((prev) => ({ ...prev, [name]: v }));
    setOk("");
  }

  // مقارنة التعديلات بآخر نسخة محفوظة (على مستوى الحقول).
  // القيم الفارغة ("" / null / undefined / [] / {}) تُعامَل كقيمة واحدة "لا شيء"،
  // حتى لا يُحسَب مثلاً كتابة نص ثم مسحه كتعديل حقيقي.
  const dirty = useMemo(() => {
    const empty = (v: unknown) => v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0) || (typeof v === "object" && v !== null && !Array.isArray(v) && Object.keys(v as object).length === 0);
    for (const f of fields) {
      if (f.type === "image") continue;
      const a = JSON.stringify(empty(values[f.name]) ? null : values[f.name]);
      const b = JSON.stringify(empty(baseline[f.name]) ? null : baseline[f.name]);
      if (a !== b) return true;
    }
    return false;
  }, [fields, values, baseline]);

  // تحذير قبل إغلاق التبويب/إعادة التحميل مع وجود تعديلات غير محفوظة (منع فقدان العمل)
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  // نسبة الاكتمال = الحقول الإلزامية (المعلَّمة بنجمة) + حقل الصورة (محتوى أساسي وإن لم يكن إلزامياً)
  const isEmpty = (v: unknown) => v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0) || (typeof v === "object" && v !== null && !Array.isArray(v) && Object.keys(v as object).length === 0);
  // الصورة تُعتبر مكتملة إن وُجد ملف مرفوع أو مسار (نتحقق من كل صيغ حقل الصورة)
  const imageFilled = useMemo(() => ["image_file", "image", "image_path", "logo_path"].some((k) => !isEmpty(values[k])), [values]);
  // للأقسام: الصورة تُحتسب فقط للأقسام التي تعرض صورة على الموقع (لا لعناوين/نصوص لا صورة لها)
  const sectionHasImage = type === "sections" && IMAGE_SECTION_KEYS.has(String(values.key ?? ""));
  const counted = useMemo(() => fields.filter((f) => {
    if (HIDDEN_IN_FORM.has(f.name)) return false;
    if (f.type === "image" && type === "sections") return sectionHasImage;
    return f.required || f.type === "image";
  }), [fields, type, sectionHasImage]);
  const fieldFilled = (f: FieldSchema) => (f.type === "image" ? imageFilled : !isEmpty(values[f.name]));
  const completion = useMemo(() => {
    if (!counted.length) return 100;
    const filled = counted.filter(fieldFilled).length;
    return Math.round((filled / counted.length) * 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counted, values, imageFilled]);
  const missing = useMemo(() => counted.filter((f) => !fieldFilled(f)).map((f) => L(f)), [counted, values, imageFilled]); // eslint-disable-line react-hooks/exhaustive-deps

  function discard() {
    if (!dirty) return;
    if (!confirm(t("تجاهل كل التعديلات غير المحفوظة والرجوع لآخر نسخة محفوظة؟", "Discard all unsaved changes and return to the last saved version?"))) return;
    setValues(baseline);
    setError("");
    setOk("");
  }

  async function onResetDefault() {
    if (!confirm(t("استرجاع النسخة الافتراضية الأصلية؟ سيُستبدل المحتوى الحالي بالكامل.", "Restore the original default version? The current content will be completely replaced."))) return;
    setResetting(true);
    setError("");
    setOk("");
    try {
      const restored = await resetDefault(type, id);
      const v = restored as Record<string, unknown>;
      setValues(v);
      setBaseline(v);
      setOk(t("تم استرجاع النسخة الافتراضية ✓", "Default version restored ✓"));
    } catch (e) {
      setError(e instanceof Error ? e.message : t("تعذّر الاسترجاع.", "Could not restore."));
    } finally {
      setResetting(false);
    }
  }

  // تجميع الحقول: أزواج عربي/إنجليزي في صف واحد، الباقي مفرد
  // (الترتيب مخفي — تتم إدارته بالأسهم في القائمة)
  type Row = { kind: "pair" | "single"; ar?: FieldSchema; en?: FieldSchema; f?: FieldSchema };
  // أقسام الروابط (قائمة الهيدر + روابط/سوشيال الفوتر): حقل «القيمة» هو وجهة الرابط
  const sectionBlock = type === "sections" ? String(values.block ?? "") : "";
  const isLinkBlock = ["nav", "quick_links", "services", "social"].includes(sectionBlock);
  const rows = useMemo(() => {
    const out: Row[] = [];
    const done = new Set<string>();
    for (const f of fields) {
      if (done.has(f.name) || HIDDEN_IN_FORM.has(f.name)) continue;
      // حقل التجميع (القسم) مخفي — يُحدَّد عند الإضافة من داخل مجموعته، لا يُعدَّل من هنا
      if (groupField && f.name === groupField) continue;
      // أخفِ الحقول التقنية الاختيارية الفارغة (icon/value/color/href) لتقليل التشويش
      // (بطاقات البرامج/الخدمات/التقنيات: الرابط هو اللي بيربط البطاقة بصفحتها ⇒ لازم يظهر حتى للبطاقة الجديدة)
      // (والأيقونة كذلك: كل البطاقات تبدأ بلا أيقونة، فلو أُخفيت فارغةً لما أمكن اختيارها أبدًا)
      if (HIDE_IF_EMPTY.has(f.name) && isEmpty(baseline[f.name]) && !(type === "service-cards" && (f.name === "href" || f.name === "icon"))) continue;
      // حقول اختيارية خاصة بنوع المحتوى: تُخفى إن كانت فارغة في هذا العنصر (عربي وإنجليزي معًا)،
      // وتظهر فقط في العنصر الذي فيه قيمة فعلية ظاهرة على الموقع حتى تبقى قابلة للتعديل
      if (HIDE_EMPTY_BASES[type]?.has(f.base) && isEmpty(baseline[f.name])
          && (!f.bilingual || (isEmpty(baseline[`${f.base}_ar`]) && isEmpty(baseline[`${f.base}_en`])))) continue;
      // أقسام الصفحات: المسار النصّي يُدار عبر الرافع؛ والرافع يظهر فقط للأقسام التي بها صورة
      if (type === "sections") {
        if (f.name === "image") continue;
        // رافع الصورة يظهر للأقسام التي بها صورة فعلاً، أو الأقسام التي تعرض صورة على الموقع (intro/programs)
        if (f.name === "image_file" && isEmpty(baseline.image) && isEmpty(baseline.image_file) && !sectionHasImage) continue;
        // أقسام الفقرات: المحتوى يُدار من محرّر «الفقرات» (data)، فحقل «النص» المفرد
        // غير مستخدم على الموقع ويظهر فارغاً فيربك المحرّر — نخفيه (طالما لا نص فيه).
        if (f.base === "text" && Array.isArray(baseline.data_ar) && (baseline.data_ar as unknown[]).length > 0
            && isEmpty(values.text_ar) && isEmpty(values.text_en)) continue;
      }
      // عناصر الروابط: «النص» غير مستخدم، ونوضّح أن «القيمة» هي الرابط/الوجهة
      if (isLinkBlock) {
        if (f.base === "text") continue; // النص (عربي/إنجليزي) لا معنى له لعنصر رابط
        if (f.name === "value") {
          const label = sectionBlock === "social"
            ? t("رابط الحساب", "Account Link")
            : t("الرابط (الوجهة عند الضغط)", "Link (destination on click)");
          const help = t(
            "المكان الذي يفتحه هذا العنصر عند الضغط: رابط داخلي في الموقع مثل /about أو /news، أو رابط كامل يبدأ بـ https:// لموقع خارجي.",
            "Where this item opens when clicked: an internal site link such as /about or /news, or a full URL starting with https:// for an external site.",
          );
          // العنوان هنا مُترجَم مسبقاً (أدق من fieldLabelEn العام) — علّمه ليُعرض كما هو
          out.push({ kind: "single", f: { ...f, label, help, _labelResolved: true } as FieldSchema });
          done.add(f.name);
          continue;
        }
      }
      // خانات ملهاش أثر على الموقع حاليًا ⇒ مخفية (نفس المفاتيح اللي الموقع بيقرا منها)
      if (type === "branches" && f.base === "manager" && !SHOW_BRANCH_MANAGER) continue;
      if (type === "branches" && BRANCH_STORY_BASES.has(f.base) && !SHOW_BRANCH_STORIES) continue;
      if (type === "site" && f.base === "privacy_label" && !HAS_PRIVACY_PAGE) continue;
      // بطاقات البرامج/الخدمات/التقنيات: الاسم بيتاخد من صفحة العنصر المرتبط (مصدر واحد) ⇒ نخفي خانة الاسم هنا
      // (البطاقة الجديدة: الاسم مطلوب عند الإنشاء ⇒ يظهر فقط وقت الإضافة)
      if (type === "service-cards" && f.base === "title" && !isNew) continue;
      // الأخبار: حقول كارت الفعالية تظهر فقط للفعاليات والورش
      if (type === "news" && EVENT_FIELDS.has(f.name) && !["events", "workshops"].includes(String(values.section ?? ""))) continue;
      // بطاقات التقييم: «عدد الأسئلة» يُحسب تلقائياً من قائمة الأسئلة، فنخفي الحقل اليدوي
      if (type === "assessment-cards" && f.base === "questions") continue;
      // شارتا الهيرو: تظهران فقط في «المقدمة العلوية» بصفحة «عن عبور»
      if (BADGE_FIELDS.has(f.name) && !(type === "sections" && String(values.page ?? "") === "about" && sectionBlock === "hero")) continue;
      // الترويسة الصغيرة (eyebrow): تظهر لأقسام محدّدة + كل عناصر بلوك «الكل» (عناوين أقسام الأخبار)
      if (TAGLINE_FIELDS.has(f.name) && !(type === "sections" && (TAGLINE_KEYS.has(String(values.key ?? "")) || TAGLINE_BLOCKS.has(sectionBlock) || (sectionBlock === "join" && values.key === "visual")))) continue;
      if (f.bilingual) {
        const ar = fields.find((x) => x.base === f.base && x.lang === "ar");
        const en = fields.find((x) => x.base === f.base && x.lang === "en");
        if (ar) done.add(ar.name);
        if (en) done.add(en.name);
        out.push({ kind: "pair", ar, en });
      } else {
        out.push({ kind: "single", f });
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fields, baseline, type, values.section, sectionBlock, isLinkBlock, groupField, en, isNew]);

  // تقسيم الحقول إلى أقسام مرئية بعناوين بارزة (حسب FIELD_SECTIONS)؛ الحقول غير المُدرَجة في «إعدادات»
  const sectionGroups = useMemo(() => {
    const cfg = FIELD_SECTIONS[type];
    if (!cfg) return [{ title: null as string | null, rows, note: undefined as string | undefined, preview: undefined as string | undefined, bases: [] as string[] }];
    const baseOf = (r: Row) => r.f?.base ?? r.ar?.base ?? r.en?.base ?? "";
    const used = new Set<Row>();
    const out: { title: string | null; rows: Row[]; note?: string; preview?: string; bases: string[] }[] = [];
    for (const sec of cfg) {
      const secRows = rows.filter((r) => sec.bases.includes(baseOf(r)));
      secRows.forEach((r) => used.add(r));
      if (secRows.length) out.push({ title: en ? sec.title_en : sec.title, rows: secRows, note: en ? sec.note_en : sec.note, preview: sec.preview, bases: sec.bases });
    }
    const leftover = rows.filter((r) => !used.has(r));
    if (leftover.length) out.push({ title: en ? "Settings" : "إعدادات", rows: leftover, bases: [] });
    return out;
  }, [rows, type, en]);

  async function onSave() {
    setSaving(true);
    setError("");
    setOk("");
    try {
      // ابنِ الحمولة (استبعد حقول الصور — تُرفع منفصلة)
      const payload: Record<string, unknown> = {};
      for (const f of fields) {
        if (f.type === "image") continue;
        let v = values[f.name];
        if (f.type === "json") {
          if (typeof v === "string") {
            try { v = v.trim() ? JSON.parse(v) : (f.required ? [] : null); }
            catch { throw new Error(en ? `The value in "${L(f)}" is not valid JSON.` : `القيمة في «${f.label}» ليست JSON صحيحة.`); }
          }
          // أزل عناصر القوائم الفارغة (نصوص فارغة أو كائنات كل قيمها فارغة)
          if (Array.isArray(v)) v = v.filter((x) => {
            if (typeof x === "string") return x.trim() !== "";
            if (x && typeof x === "object") return Object.values(x).some((val) => String(val ?? "").trim() !== "");
            return true;
          });
        }
        if (v !== undefined) payload[f.name] = v;
      }
      const saved = isNew ? await createItem(type, payload) : await updateItem(type, id, payload);
      const v = saved as Record<string, unknown>;
      setValues(v);
      setBaseline(v);
      setOk(t("تم الحفظ بنجاح ✓", "Saved successfully ✓"));
      if (isNew) router.replace(`/cms/content/${type}/${(saved as CmsItem).id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("تعذّر الحفظ.", "Could not save."));
    } finally {
      setSaving(false);
    }
  }

  // كل حقل يحمل رابطًا مباشرًا (#field-<اسم الحقل>) حتى يفتحه الدليل مباشرة، مثل /cms/settings#field-whatsapp
  function anchoredRow(row: Row, i: number) {
    const el = renderRow(row, i);
    if (!el) return null;
    const base = row.f?.base ?? row.ar?.base ?? row.en?.base ?? row.f?.name ?? "";
    return <div key={i} id={base ? `field-${base}` : undefined} className="rounded-xl">{el}</div>;
  }

  function renderRow(row: Row, i: number) {
    // حقل محتوى اختياري فارغ: نعرضه كزر «+ إضافة» صغير (داخل قسمه) بدل حقل فارغ يزحم المحرّر
    const rowBase = row.f?.base ?? row.ar?.base ?? row.en?.base ?? "";
    if (COLLAPSIBLE_BASES.has(rowBase) && !revealed.has(rowBase)) {
      const arName = row.ar?.name ?? row.f?.name ?? `${rowBase}_ar`;
      const enName = row.en?.name;
      const bothEmpty = isEmpty(values[arName]) && (!enName || isEmpty(values[enName]));
      if (bothEmpty) {
        const rawLabel = (en ? (fieldLabelEn(arName) || row.ar?.label || row.f?.label) : (row.ar?.label || row.f?.label)) || rowBase;
        const clean = String(rawLabel).replace(/\s*\((عربي|إنجليزي|Arabic|English)\)\s*$/i, "").trim();
        return (
          <button key={i} type="button" onClick={() => setRevealed((p) => new Set(p).add(rowBase))} className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-brand/40 bg-brand/5 px-3.5 py-2 text-xs font-bold text-brand transition-colors hover:border-brand hover:bg-brand hover:text-white">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" d="M12 5v14M5 12h14" /></svg>
            {en ? `Add ${clean}` : `إضافة ${clean}`}
          </button>
        );
      }
    }
    if (row.kind === "pair") {
      // قسم «كيف يساعد…» في التقنيات — محرّر منظّم بعرض كامل
      if (row.ar?.base === "help_section" || row.en?.base === "help_section") {
        return (
          <div key={i}>
            <label className="mb-1.5 block text-sm font-semibold text-ink">{t("قسم «كيف يساعد…» (عنوان + بطاقتان)", "“How it helps…” Section (heading + two cards)")}</label>
            <HelpSectionEditor
              ar={blkObj(values.help_section_ar)}
              en={blkObj(values.help_section_en)}
              onChange={(a, e) => { set("help_section_ar", a); set("help_section_en", e); }}
            />
            <Help text={t("السكشن الذي يشرح كيف تساعد التقنية الطفل — عدّل العنوان وعنوان كل بطاقة وعناصرها (عربي يمين / إنجليزي يسار).", "The section explaining how the technique helps the child — edit the heading, each card's title, and its items (Arabic on the right / English on the left).")} />
          </div>
        );
      }
      // أقسام صفحة الخدمة (blocks) — محرّر منظّم بعرض كامل (عربي + إنجليزي معاً)
      if (row.ar?.base === "blocks" || row.en?.base === "blocks") {
        return (
          <div key={i}>
            <label className="mb-1.5 block text-sm font-semibold text-ink">{t("أقسام محتوى الصفحة", "Page Content Sections")}</label>
            <BlocksEditor
              ar={Array.isArray(values.blocks_ar) ? (values.blocks_ar as unknown[]) : []}
              en={Array.isArray(values.blocks_en) ? (values.blocks_en as unknown[]) : []}
              onChange={(a, e) => { set("blocks_ar", a); set("blocks_en", e); }}
            />
          </div>
        );
      }
      // التاريخ: منتقي تقويم واحد (لا نص حر، ولا تاريخ قديم) يكتب للّغتين معًا
      if (row.ar?.base === "date" || /_date$/.test(row.ar?.base ?? "") || row.en?.base === "date" || /_date$/.test(row.en?.base ?? "")) {
        const arName = row.ar?.name;
        const enName = row.en?.name;
        const cur = String(values[arName ?? ""] ?? values[enName ?? ""] ?? "");
        const f0 = (row.ar || row.en)!;
        return (
          <div key={i}>
            <DateField label={L(f0)} help={f0.help} value={cur} onChange={(v) => { if (arName) set(arName, v); if (enName) set(enName, v); }} />
          </div>
        );
      }
      // الوقت: منتقيان (من / إلى) بدل النص الحر، يكتبان للّغتين معًا
      if (row.ar?.base === "time" || /_time$/.test(row.ar?.base ?? "") || row.en?.base === "time" || /_time$/.test(row.en?.base ?? "")) {
        const arName = row.ar?.name;
        const enName = row.en?.name;
        const cur = String(values[arName ?? ""] ?? values[enName ?? ""] ?? "");
        const f0 = (row.ar || row.en)!;
        return (
          <div key={i}>
            <TimeRangeField label={L(f0)} help={f0.help} value={cur} onChange={(v) => { if (arName) set(arName, v); if (enName) set(enName, v); }} />
          </div>
        );
      }
      return (
        <div key={i} className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
          {row.ar && <FieldInput f={row.ar} value={values[row.ar.name]} onChange={(v) => set(row.ar!.name, v)} badge={t("عربي", "Arabic")} />}
          {row.en && <FieldInput f={row.en} value={values[row.en.name]} onChange={(v) => set(row.en!.name, v)} badge="English" dir="ltr" />}
        </div>
      );
    }
    const f = row.f!;
    if (f.type === "image") {
      const pathFallback = String(values.image ?? values.logo_path ?? values.image_path ?? "");
      // اسم حقل المسار النصّي (CharField) المقابل لحقل الرفع — نكتب فيه رابط الصورة عند إنشاء عنصر جديد
      const pathField = values.logo_path !== undefined ? "logo_path" : values.image_path !== undefined ? "image_path" : "image";
      return <ImageInput key={i} f={f} value={values[f.name]} pathFallback={pathFallback} type={type} id={id} isNew={isNew} onChange={(v) => set(pathField, v)} onUploaded={(it) => { setValues(it as Record<string, unknown>); setBaseline(it as Record<string, unknown>); }} />;
    }
    if (f.name === "icon") {
      return (
        <div key={i}>
          <Label f={f} />
          <IconPicker value={String(values[f.name] ?? "")} onChange={(v) => set(f.name, v)} names={iconNamesFor(type)} />
          <Help text={f.help} />
        </div>
      );
    }
    if (f.name === "gallery") {
      return (
        <div key={i}>
          <Label f={f} />
          <GalleryEditor value={values[f.name]} onChange={(v) => set(f.name, v)} />
          <Help text={t("ارفع صور هذا الفرع الحقيقية — تظهر في معرض صفحة الفرع.", "Upload the real photos of this branch — they appear in the branch page's gallery.")} />
        </div>
      );
    }
    if (f.name === "lat") {
      return (
        <div key={i} className="sm:col-span-2">
          <label className="mb-1.5 block text-sm font-semibold text-ink">{t("موقع الفرع على الخريطة", "Branch Location on the Map")}</label>
          <LocationEditor lat={values.lat} lng={values.lng} onLat={(v) => set("lat", v)} onLng={(v) => set("lng", v)} />
        </div>
      );
    }
    if (f.name === "lng") return null;
    // حقل مقفول (مكان المحتوى) — عرض فقط على العناصر الموجودة
    if (LOCKED_FIELDS.has(f.name) && !isNew) {
      return <ReadOnlyField key={i} f={f} value={String(values[f.name] ?? "")} note={t("هذا يحدّد مكان ظهور المحتوى في الصفحة — لا يُعدّل لتجنّب اختفائه.", "This determines where the content appears on the page — it is not editable to prevent it from disappearing.")} />;
    }
    return <FieldInput key={i} f={f} value={values[f.name]} onChange={(v) => set(f.name, v)} />;
  }

  if (loading) return <p className="text-ink-soft">{t("جارٍ التحميل…", "Loading…")}</p>;

  const canPreview = !isNew && !readonly && previewHref(type, values) !== null;
  // اتساع الصفحة: عناصر بمعاينة حيّة تحتاج مساحة أوسع (حقول عربي/إنجليزي + المعاينة جنبها)
  const wide = LIVE_PREVIEW_TYPES.has(type);
  const widthClass = wide ? "max-w-7xl" : "max-w-4xl";
  return (
    <div className={`mx-auto ${widthClass} space-y-6 pb-24`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={`/cms/content/${type}`} className="text-xs font-semibold text-brand hover:text-brand-dark">← {label}</Link>
          <h1 className="mt-1 text-2xl font-extrabold text-ink">{isNew ? addLabelFor(type, lang) : (en ? `Edit: ${label}` : `تعديل: ${label}`)}</h1>
        </div>
        {canPreview && (
          <button
            type="button"
            onClick={doPreview}
            disabled={previewing}
            title={t("افتح الصفحة الحقيقية وشاهد تعديلاتك الحالية قبل الحفظ — لا تظهر للزوّار", "Open the real page and see your current changes before saving — visitors won't see them")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-sm font-semibold text-brand transition-colors hover:bg-brand hover:text-white disabled:opacity-60"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>
            {previewing ? t("جارٍ فتح المعاينة…", "Opening preview…") : t("معاينة التعديلات", "Preview Changes")}
          </button>
        )}
      </div>

      {/* نسبة الاكتمال */}
      {!readonly && (
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-line">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-ink">{t("اكتمال المحتوى", "Completion")}</span>
            <span className={`font-extrabold ${completion === 100 ? "text-emerald-600" : "text-brand"}`}>{completion}{en ? "%" : "٪"}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface">
            <div className={`h-full rounded-full transition-all ${completion === 100 ? "bg-emerald-500" : "bg-brand"}`} style={{ width: `${completion}%` }} />
          </div>
          {completion < 100 && missing.length > 0 && (
            <p className="mt-2 text-xs text-ink-soft">{t("ناقص:", "Missing:")} {missing.slice(0, 4).join(en ? ", " : "، ")}{missing.length > 4 ? ` (+${missing.length - 4})` : ""}</p>
          )}
        </div>
      )}

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}

      {(() => {
        const note = type === "sections" ? SHARED_CONTENT_NOTES[String(values.key ?? "")] : undefined;
        return note ? (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0"><circle cx="12" cy="12" r="9" /><path d="M12 8h.01M11 12h1v4h1" /></svg>
            <span><span className="font-bold">{t("محتوى مشترك: ", "Shared content: ")}</span>{en ? note.en : note.ar}</span>
          </div>
        ) : null;
      })()}

      <div className="space-y-5">
        {sectionGroups.map((g, gi) => {
          // معاينة حيّة لعناصر «إعلامنا»: عمودان [حقول | كارت الموقع]
          const showPreview = LIVE_PREVIEW_TYPES.has(type) && (g.bases?.length ?? 0) > 0;
          const header = (
            <>
              {g.title && (
                <h2 className="mb-3 flex items-center gap-2.5 border-b border-line pb-3 text-lg font-extrabold text-brand-dark">
                  <span className="h-5 w-1.5 shrink-0 rounded-full bg-brand" />
                  {g.title}
                </h2>
              )}
              {g.note && (
                <div className="mb-5 rounded-lg border border-brand/20 bg-brand/5 px-3 py-2.5 text-[11px] leading-5 text-ink-soft">
                  ℹ️ {g.note}
                  {g.preview && (
                    <a href={g.preview.replace("{slug}", String(values.slug ?? ""))} target="_blank" rel="noopener noreferrer" className="ms-1 inline-flex items-center gap-1 font-semibold text-brand hover:underline">
                      {t("عاين على الموقع", "Preview on site")}
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3" /></svg>
                    </a>
                  )}
                </div>
              )}
            </>
          );
          return (
            <div key={gi} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-line sm:p-8">
              {header}
              {showPreview ? (
                <div className="lg:grid lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] lg:gap-8 lg:items-start">
                  <div className="space-y-7">{g.rows.map(anchoredRow)}</div>
                  {/* المعاينة تلتصق أسفل شريط اللوحة العلوي (لا تحته) وتبقى كاملة الظهور؛ الأطول من الشاشة يُمرَّر داخليًا */}
                  <div className="mt-6 lg:mt-0 lg:sticky lg:top-[84px] lg:max-h-[calc(100vh-100px)] lg:overflow-y-auto">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-soft">{t("كما يظهر في الموقع", "As shown on the site")}</p>
                    <GroupPreview type={type} bases={g.bases} values={values} lang={lang} />
                  </div>
                </div>
              ) : (
                <div className="space-y-7">{g.rows.map(anchoredRow)}</div>
              )}
            </div>
          );
        })}
      </div>

      {/* شريط الحفظ */}
      <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-line bg-white/95 px-6 py-3 backdrop-blur lg:right-72">
        <div className={`mx-auto flex ${widthClass} flex-wrap items-center justify-between gap-3`}>
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-emerald-600">{ok}</span>
            {dirty && !ok && <span className="text-sm font-semibold text-amber-600">{t("• تعديلات غير محفوظة", "• Unsaved changes")}</span>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!isNew && hasDefault && (
              <button
                onClick={onResetDefault}
                disabled={resetting || saving}
                className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink-soft transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-60"
              >
                {resetting ? t("جارٍ الاسترجاع…", "Restoring…") : t("استرجاع النسخة الافتراضية", "Restore Default")}
              </button>
            )}
            <button
              onClick={discard}
              disabled={!dirty || saving}
              className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink-soft transition-colors hover:bg-surface disabled:opacity-40"
            >
              {t("تجاهل التعديلات", "Discard changes")}
            </button>
            <button
              onClick={onSave}
              disabled={saving || !dirty}
              className="rounded-xl bg-brand px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-dark disabled:opacity-60"
            >
              {saving ? t("جارٍ الحفظ…", "Saving…") : t("حفظ التعديلات", "Save Changes")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// شارة «الدور» — توضّح للمحرّر كيف يظهر هذا الحقل في الموقع (عنوان كبير/فرعي/قائمة…)
const ROLE_BY_BASE: Record<string, { t: string; e: string; c: string }> = {
  title: { t: "عنوان رئيسي", e: "Main Heading", c: "bg-brand/15 text-brand-dark" },
  name: { t: "عنوان رئيسي", e: "Main Heading", c: "bg-brand/15 text-brand-dark" },
  heading: { t: "عنوان رئيسي", e: "Main Heading", c: "bg-brand/15 text-brand-dark" },
  subtitle: { t: "عنوان فرعي", e: "Subheading", c: "bg-amber-100 text-amber-700" },
  about_heading: { t: "عنوان فرعي", e: "Subheading", c: "bg-amber-100 text-amber-700" },
  badge: { t: "وسم صغير", e: "Small Badge", c: "bg-violet-100 text-violet-700" },
};
function roleFor(f: FieldSchema, en: boolean): { t: string; c: string } | null {
  if (f.type === "json") return { t: en ? "List / Cards" : "قائمة / بطاقات", c: "bg-sky-100 text-sky-700" };
  if (f.type === "textarea") return { t: en ? "Paragraph Text" : "نص فقرة", c: "bg-slate-100 text-slate-600" };
  const r = ROLE_BY_BASE[f.base];
  return r ? { t: en ? r.e : r.t, c: r.c } : null;
}

function Label({ f, badge }: { f: FieldSchema; badge?: string }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const resolved = (f as FieldSchema & { _labelResolved?: boolean })._labelResolved;
  const label = en ? (resolved ? f.label : (fieldLabelEn(f.name) || f.label)) : f.label;
  const role = badge === "English" ? null : roleFor(f, en); // الشارة مرة واحدة (الجانب العربي)
  return (
    <label className="mb-2 flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
      {label}
      {f.required && <span className="text-red-500">*</span>}
      {role && <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${role.c}`}>{role.t}</span>}
      {badge && <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-bold text-ink-soft">{badge}</span>}
    </label>
  );
}

const INPUT = "w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/20";

// منطقة نص تكبر تلقائياً لتعرض كامل المحتوى (بدل قصّ النص في سطر واحد)
function AutoTextarea({ value, onChange, dir, className, minRows = 1 }: { value: string; onChange: (v: string) => void; dir?: string; className?: string; minRows?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={minRows}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      dir={dir}
      className={`${className ?? INPUT} resize-none overflow-hidden`}
    />
  );
}

const isSimpleArray = (v: unknown): v is (string | number)[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string" || typeof x === "number");

// حقول JSON من نوع كائن (object) — تُحرَّر كخانات بسيطة بدل كود JSON
const OBJECT_FIELDS: Record<string, { key: string; label: string; label_en?: string }[]> = {
  about_tag: [
    { key: "heading", label: "عنوان البطاقة (مثال: الفئات المستهدفة)", label_en: "Card title (e.g. Target Groups)" },
    { key: "label", label: "نص البطاقة (مثال: الأفراد من ذوي الإعاقة)", label_en: "Card text (e.g. Individuals with disabilities)" },
  ],
};

// رابط الصفحة الحقيقية المقابلة للعنصر (لزر «عاين هذه الصفحة»)
const PAGE_URL: Record<string, string> = {
  home: "/", about: "/about", success: "/success-stories", specialists: "/specialists",
  assessment: "/assessment", branches: "/branches", careers: "/careers", news: "/news",
  programs: "/programs", header: "/", footer: "/",
};
function previewHref(type: string, v: Record<string, unknown>): string | null {
  const slug = String(v.slug ?? "");
  switch (type) {
    case "programs": return slug ? `/programs/${slug}` : "/programs";
    case "services": return slug ? `/services/${slug}` : "/programs";
    case "techniques": return slug ? `/techniques/${slug}` : "/programs";
    case "branches": return slug ? `/branches/${slug}` : "/branches";
    case "careers": return slug ? `/careers/${slug}` : "/careers";
    case "news": return slug ? `/news/${slug}` : "/news";
    case "specialists": return "/specialists";
    case "success": return "/success-stories";
    case "assessment-cards": return "/assessment";
    case "service-cards": return "/programs";
    case "hero": case "stats": case "features": return "/";
    case "gallery": return "/gallery";
    case "site": return "/";
    case "sections": return PAGE_URL[String(v.page ?? "")] ?? null;
    default: return null;
  }
}

// حقول مخفية من الفورم (الترتيب يُدار بأسهم القائمة)
// «مسار الصورة» النصّي مخفي — الصورة تُدار بأداة الرفع (image_file) التي تعرض الصورة الحالية تلقائياً
const HIDDEN_IN_FORM = new Set(["order", "page", "image"]);
// خانات قصص النجاح في محرر الفرع (مخفية لما SHOW_BRANCH_STORIES = false)
const BRANCH_STORY_BASES = new Set(["success_heading", "success_sub", "success_story_slugs", "success_stories"]);
// أقسام صفحات تعرض صورة على الموقع ⇒ يظهر لها رافع الصورة (حتى قبل رفع صورة) وتُحتسب في الاكتمال.
// بقية الأقسام (عناوين/نصوص) لا تعرض صورة، فلا نعرض لها رافعاً ولا نحسبها ناقصة.
const IMAGE_SECTION_KEYS = new Set(["about-intro", "about-programs"]);
// ملاحظات «محتوى مشترك»: أقسام تعرض بطاقات/محتوى تُديره صفحة أخرى — نوضّح للأدمن أين يُحرَّر فعلاً
// (مفتاح القسم → رسالة). يُظهرها المحرّر كتنبيه بارز فوق الحقول.
const SHARED_CONTENT_NOTES: Record<string, { ar: string; en: string }> = {
  "about-specialists": {
    ar: "بطاقات الأخصائيين المعروضة في هذا القسم تُدار من صفحة «روّادنا (الأخصائيون)». عدّل الأخصائيين هناك وسيظهر التعديل تلقائياً هنا. (من هنا تُحرَّر العنوان والجملة التوضيحية فقط.)",
    en: "The specialist cards shown in this section are managed from the “Our Pioneers (Specialists)” page. Edit specialists there and the change appears here automatically. (Only the heading and description are edited here.)",
  },
  "about-branches": {
    ar: "بطاقات الفروع المعروضة في هذا القسم تُدار من صفحة «مراكزنا (الفروع)». عدّل الفروع هناك وسيظهر التعديل تلقائياً هنا. (من هنا تُحرَّر العنوان والجملة التوضيحية فقط.)",
    en: "The branch cards shown in this section are managed from the “Our Centers (Branches)” page. Edit branches there and the change appears here automatically. (Only the heading and description are edited here.)",
  },
};
// تجميع حقول المحرّر في أقسام مرئية بعناوين بارزة تطابق أقسام الصفحة على الموقع —
// حتى يعرف الأدمن أي مجموعة حقول تتحكّم في أي قسم. الحقول غير المُدرَجة تظهر تحت «إعدادات».
const FIELD_SECTIONS: Record<string, { title: string; title_en: string; bases: string[]; note?: string; note_en?: string; preview?: string }[]> = {
  news: [
    { title: "بطاقة الخبر", title_en: "News card", bases: ["title", "category", "date", "image", "image_file", "desc"],
      note: "الكارت الذي يظهر في قائمة «إعلامنا» وأعلى صفحة الخبر (صورة + تصنيف + تاريخ + عنوان + وصف).",
      note_en: "The card shown in the \"News\" list and at the top of the article (image + category + date + title + description).", preview: "/news/{slug}" },
    { title: "تفاصيل الفعالية", title_en: "Event details", bases: ["time", "location", "map_url", "audience", "seats", "reg_status"],
      note: "تظهر فقط لعناصر «الفعاليات» و«الورش» — بطاقة التفاصيل الجانبية (الوقت/المكان/الفئة/المقاعد/حالة التسجيل).",
      note_en: "Shown only for \"Events\" and \"Workshops\" — the side details card (time/location/audience/seats/registration).", preview: "/news/{slug}" },
    { title: "محتوى المقال", title_en: "Article content", bases: ["body"],
      note: "فقرات المقال داخل صفحة الخبر — كل فقرة في حقل منفصل.",
      note_en: "The article paragraphs inside the news page — each paragraph in its own field.", preview: "/news/{slug}" },
    { title: "أبرز النقاط / ماذا ستتعلم", title_en: "Key points / What you'll learn", bases: ["learn"],
      note: "قائمة النقاط المميّزة في صفحة الخبر (تظهر كنقاط بعلامة صح).",
      note_en: "The key-points list on the news page (shown as checkmarked points).", preview: "/news/{slug}" },
  ],
  success: [
    { title: "بيانات القصة (البطاقة)", title_en: "Story info (card)", bases: ["name", "age", "category", "image", "image_file", "duration_label", "before", "after"],
      note: "تظهر على بطاقة القصة في صفحة قصص النجاح.", note_en: "Shown on the story card in the Success Stories page.", preview: "/success-stories" },
    { title: "نافذة «عرض التفاصيل»", title_en: "\"View Details\" popup", bases: ["badge", "program", "journey", "results", "meta_duration", "meta_age", "quote", "author", "rating"],
      note: "تظهر داخل النافذة التي تُفتح عند الضغط على «عرض التفاصيل» لهذه القصة تحديداً (الوسم + البرنامج + رحلة العلاج + أبرز النتائج + كلمة ولي الأمر).",
      note_en: "Shown inside the popup that opens when clicking \"View Details\" for this specific story (badge + program + treatment journey + key results + parent's words).", preview: "/success-stories" },
  ],
  branches: [
    { title: "بيانات الفرع الأساسية", title_en: "Branch basic info", bases: ["name", "city", "region", "address", "hours", "phone", "phone_evening", "email", "manager", "map_url", "lat", "lng", "rating", "reviews_count", "is_new", "show_on_about"],
      note: "تظهر في أعلى صفحة الفرع (الاسم ومعلومات التواصل)، وعلى بطاقة الفرع في صفحة مراكزنا، وفي ملف الـPDF.",
      note_en: "Shown at the top of the branch page (name & contact info), on the branch card in the Branches page, and in the PDF profile.", preview: "/branches/{slug}" },
    { title: "الخدمات المقدَّمة في الفرع", title_en: "Services offered at the branch", bases: ["service_cards", "services"],
      note: "«كروت خدمات الفرع» = الكروت الكبيرة داخل صفحة الفرع. «الخدمات» = وسوم سريعة تظهر على بطاقة الفرع وفي قائمة الخدمات بملف الـPDF.",
      note_en: "\"Service cards\" = the big cards inside the branch page. \"Services\" = quick tags shown on the branch card and in the PDF services list.", preview: "/branches/{slug}" },
    { title: "ما يميّز الفرع", title_en: "What sets the branch apart", bases: ["distinctions"],
      note: "البطاقات في قسم «ما يميّز الفرع» داخل صفحة الفرع — لكل بطاقة أيقونة + عنوان + وصف.",
      note_en: "The cards in the \"What sets the branch apart\" section on the branch page — each card has an icon + title + description.", preview: "/branches/{slug}" },
    ...(SHOW_BRANCH_STORIES ? [
      { title: "قصص النجاح", title_en: "Success stories", bases: ["success_heading", "success_sub", "success_story_slugs", "success_stories"],
      note: "عنوان ووصف قسم «قصص النجاح» في صفحة الفرع فقط. أمّا بطاقات القصص نفسها فتُدار من صفحة «أبطال عبور». (لتمييز جزء من العنوان بلون مختلف ضعه بين نجمتين **هكذا**).",
      note_en: "The heading and subtitle of the \"Success stories\" section on the branch page only. The story cards themselves are managed from the \"Oboor Heroes\" page. (Wrap part of the heading in **asterisks** to highlight it).", preview: "/branches/{slug}" },
    ] : []),
    { title: "ملف الفرع (PDF)", title_en: "Branch profile (PDF)", bases: ["profile_intro", "profile_stats", "journey", "accreditations"],
      note: "يظهر داخل ملف الـPDF الذي يُنزَّل عند الضغط على «تحميل البروفايل» في صفحة الفرع.",
      note_en: "Appears inside the PDF downloaded when clicking \"Download profile\" on the branch page.", preview: "/branches/{slug}/profile" },
    { title: "معرض صور الفرع", title_en: "Branch photo gallery", bases: ["gallery"],
      note: "صور المعرض في أسفل صفحة الفرع (سلايدشو + عارض صور).",
      note_en: "The gallery photos at the bottom of the branch page (slideshow + viewer).", preview: "/branches/{slug}" },
  ],
  programs: [
    { title: "أعلى الصفحة (الهيرو)", title_en: "Top of page (Hero)", bases: ["title", "subtitle"],
      note: "بادج + عنوان البرنامج + وصف مختصر، تظهر في أعلى صفحة البرنامج.", note_en: "Badge + program title + short subtitle, shown at the top of the program page.", preview: "/programs/{slug}" },
    { title: "نبذة عن البرنامج", title_en: "About the program", bases: ["image", "image_file", "about"],
      note: "الصورة تظهر بجانب فقرات النبذة في قسم «عن البرنامج».", note_en: "The image appears beside the About paragraphs in the \"About the program\" section.", preview: "/programs/{slug}" },
    { title: "فلسفة البرنامج", title_en: "Program philosophy", bases: ["philosophy_intro", "philosophy"] },
    { title: "معلومات البرنامج (٣ بطاقات: المنهج + المدة + الفئة المستهدفة)", title_en: "Program info (3 cards: methodology + duration + target group)", bases: ["methods", "duration", "target", "target_tags", "target_list"] },
    { title: "مجالات التدريب", title_en: "Training areas", bases: ["training_intro", "training_areas"] },
    { title: "المحطات التطبيقية", title_en: "Practical stations", bases: ["stations_intro", "stations"] },
    { title: "قسم التواصل السفلي (CTA)", title_en: "Bottom contact section (CTA)", bases: ["cta_badge", "cta_title", "cta_text"],
      note: "قسم التواصل أسفل صفحة هذا البرنامج — خاص به وحده. اتركه فارغاً لاستخدام النص الافتراضي.", note_en: "The contact section at the bottom of this program's page — unique to it. Leave empty for the default text.", preview: "/programs/{slug}" },
  ],
  services: [
    { title: "أعلى الصفحة (الهيرو)", title_en: "Top of page (Hero)", bases: ["title", "subtitle"],
      note: "بادج + عنوان الخدمة + وصف مختصر، تظهر في أعلى صفحة الخدمة.", note_en: "Badge + service title + short subtitle, shown at the top of the service page.", preview: "/services/{slug}" },
    { title: "نبذة عن الخدمة", title_en: "About the service", bases: ["image", "image_file", "about_heading", "about", "about_list", "about_tag"],
      note: "الصورة + فقرات النبذة + قائمة النقاط + وسوم، في قسم «عن الخدمة».", note_en: "Image + About paragraphs + points list + tags, in the \"About the service\" section.", preview: "/services/{slug}" },
    { title: "أقسام محتوى الصفحة", title_en: "Page content sections", bases: ["blocks"],
      note: "الأقسام التفصيلية للصفحة (بطاقات/نقاط/وسوم/مجالات…) بترتيب ظهورها.", note_en: "The page's detailed sections (cards/points/tags/areas…) in order.", preview: "/services/{slug}" },
    { title: "قسم التواصل السفلي (CTA)", title_en: "Bottom contact section (CTA)", bases: ["cta_badge", "cta_title", "cta_text"],
      note: "قسم التواصل أسفل صفحة هذه الخدمة — خاص بها وحدها. اتركه فارغاً لاستخدام النص الافتراضي.", note_en: "The contact section at the bottom of this service's page — unique to it. Leave empty for the default text.", preview: "/services/{slug}" },
  ],
  careers: [
    { title: "بيانات الوظيفة (الهيرو)", title_en: "Job info (Hero)", bases: ["title", "department", "city", "employment", "date", "is_new"],
      note: "أعلى صفحة الوظيفة: المسمى + وسوم (المدينة/الدوام/القسم/تاريخ الطرح) + زر «قدّم الآن».",
      note_en: "Top of the job page: title + tags (city/employment/department/posted date) + \"Apply Now\".", preview: "/careers/{slug}" },
    { title: "الوصف الوظيفي", title_en: "Job description", bases: ["description"],
      note: "فقرة «الوصف الوظيفي» في متن الصفحة.", note_en: "The \"Job Description\" paragraph in the page body.", preview: "/careers/{slug}" },
    { title: "المهام والمسؤوليات", title_en: "Duties & responsibilities", bases: ["responsibilities"],
      note: "قائمة «المهام والمسؤوليات» (بعلامات صح).", note_en: "The \"Duties & Responsibilities\" checklist.", preview: "/careers/{slug}" },
    { title: "الخبرة والمتطلبات", title_en: "Experience & requirements", bases: ["experience", "requirements", "start_date"],
      note: "نقاط «الخبرة المطلوبة» + كارت «ملخص الوظيفة» الجانبي (المدينة/الدوام/الخبرة/المباشرة).",
      note_en: "The \"Required Experience\" points + the side \"Job Summary\" card (city/employment/experience/start date).", preview: "/careers/{slug}" },
  ],
  "assessment-cards": [
    { title: "بطاقة نوع التقييم", title_en: "Assessment-type card", bases: ["icon", "title", "desc", "duration", "age_range"],
      note: "الكارت في قسم «اختر التقييم المناسب» بصفحة التقييم (أيقونة + عنوان + وصف + المدة/الفئة). «عدد الأسئلة» يُحسب تلقائياً من قائمة الأسئلة بالأسفل.",
      note_en: "The card in the \"Choose the right assessment\" section on the Assessment page (icon + title + desc + duration/age). The questions count is computed automatically from the questions list below.", preview: "/assessment" },
    { title: "أسئلة هذا النوع", title_en: "Questions for this type", bases: ["question_list"],
      note: "الأسئلة التمهيدية التي تظهر عند اختيار هذا النوع — وعددها يظهر تلقائياً على البطاقة.", note_en: "The preliminary questions shown when this type is selected — their count shows automatically on the card.", preview: "/assessment" },
  ],
  specialists: [
    { title: "بطاقة الأخصائي", title_en: "Specialist card", bases: ["image", "image_file", "name", "specialty", "desc", "days", "branch", "experience", "hours"],
      note: "البطاقة في شبكة «روّادنا» (صورة + التخصص + الاسم + الوصف + أيام/فرع/خبرة/ساعات + زر عرض التفاصيل).",
      note_en: "The card in the \"Our Pioneers\" grid (image + specialty + name + desc + days/branch/experience/hours + View Details button).", preview: "/specialists" },
    { title: "نافذة التفاصيل", title_en: "Details popup", bases: ["about", "qualifications", "branches"],
      note: "تظهر عند الضغط على «عرض التفاصيل»: رأس + شرائح (خبرة/فروع/أيام/ساعات) + نبذة + الشهادات والمؤهلات.",
      note_en: "Shown when clicking \"View Details\": header + chips (experience/branches/days/hours) + about + certifications.", preview: "/specialists" },
  ],
  techniques: [
    { title: "أعلى الصفحة (الهيرو)", title_en: "Top of page (Hero)", bases: ["title", "heading", "subheading", "badge", "image", "image_file"],
      note: "الصورة + بادج التوفّر + اسم التقنية، في أعلى الصفحة.", note_en: "Image + availability badge + technique name, at the top of the page.", preview: "/techniques/{slug}" },
    { title: "نبذة عن التقنية", title_en: "About the technique", bases: ["about"],
      note: "فقرات النبذة بجانب الصورة في أعلى الصفحة.", note_en: "The About paragraphs beside the image at the top of the page.", preview: "/techniques/{slug}" },
    { title: "الفئات المستهدفة", title_en: "Target groups", bases: ["targets"],
      note: "وسوم الفئات المستهدفة أسفل النبذة.", note_en: "The target-group tags below the About text.", preview: "/techniques/{slug}" },
    { title: "ما تقدّمه التقنية", title_en: "What the technique offers", bases: ["offers", "offer_icons"],
      note: "بطاقات «ماذا تقدّم التقنية» (أيقونة + عنوان).", note_en: "The \"What the technique offers\" cards (icon + title).", preview: "/techniques/{slug}" },
    { title: "قسم «كيف تساعد التقنية»", title_en: "\"How the technique helps\" section", bases: ["help_section"],
      note: "بطاقتا الفوائد والقيمة بقوائم تحقّق.", note_en: "The benefits and value cards with checklists.", preview: "/techniques/{slug}" },
    { title: "قسم التواصل السفلي (CTA)", title_en: "Bottom contact section (CTA)", bases: ["cta_badge", "cta_title", "cta_text"],
      note: "قسم التواصل أسفل صفحة هذه التقنية — خاص بها وحدها. اتركه فارغاً لاستخدام النص الافتراضي.", note_en: "The contact section at the bottom of this technique's page — unique to it. Leave empty for the default text.", preview: "/techniques/{slug}" },
  ],
};
// أنواع العناصر التي تعرض معاينة حيّة بجوار الحقول (كما في الموقع)
const LIVE_PREVIEW_TYPES = new Set(["news", "programs", "services", "techniques", "branches", "specialists", "success", "assessment-cards", "careers"]);
// حقول تقنية/اختيارية تُخفى إن كانت فارغة (تقليل التشويش لمن لا يحتاجها)
// تشمل حقول البرامج الشرطية (قائمة الفئة المستهدفة + المحطات التطبيقية):
// تظهر فقط في البرامج التي تستخدمها فعلاً على الصفحة، وتختفي في غيرها.
// حقول تقنية تُخفى تماماً عند الفراغ (لا معنى لإضافتها يدوياً)
const HIDE_IF_EMPTY = new Set(["icon", "value", "color", "href", "data_ar", "data_en"]);
// حقول اختيارية تُخفى عند فراغها في العنصر نفسه — ملؤها غير مطلوب، وظهورها فارغةً يربك المستخدم
// (عند الفراغ يعرض الموقع نصًا تلقائيًا/افتراضيًا أو لا يعرض شيئًا). تظهر فقط حيث توجد قيمة فعلية.
const HIDE_EMPTY_BASES: Record<string, Set<string>> = {
  // العنوان الرئيسي يُبنى من اسم التقنية، وقسم «كيف تساعد التقنية» وقسم التواصل الخاص اختياريان
  techniques: new Set(["heading", "subheading", "help_section", "cta_badge", "cta_title", "cta_text"]),
  // قسم التواصل السفلي الخاص بكل برنامج/خدمة (عند الفراغ يُستخدم القسم المشترك)
  programs: new Set(["cta_badge", "cta_title", "cta_text"]),
  services: new Set(["cta_badge", "cta_title", "cta_text"]),
  // وجهة زر شريحة الواجهة (عند الفراغ يذهب إلى صفحة البرامج)
  hero: new Set(["cta_href"]),
  // شارة المدة ومدة العلاج في قصص النجاح (عند الفراغ لا تظهران في الموقع)
  success: new Set(["duration_label", "meta_duration"]),
};
// حقول محتوى اختيارية: تُطوى إلى زر «+ إضافة» صغير داخل قسمها عند الفراغ — تبقى متاحة
// للإضافة من مكانها الصحيح دون أن تزحم المحرّر بحقل فارغ.
const COLLAPSIBLE_BASES = new Set([
  "target", "target_tags", "target_list",   // بطاقة الفئة المستهدفة (نص/وسوم/نقاط)
  "stations_intro", "stations",             // المحطات التطبيقية
  "about_tag", "about_list", "help_section", // حقول الخدمات/التقنيات الاختيارية
]);
// نص زر الإضافة لكل قائمة (حسب اسم الحقل) — ليكون واضحاً ما الذي يُضاف
const LIST_ADD_LABELS: Record<string, string> = {
  target_tags: "إضافة وسم", target_list: "إضافة نقطة",
  methods: "إضافة أسلوب", training_areas: "إضافة مجال",
  about: "إضافة فقرة", paragraphs: "إضافة فقرة",
  stations: "إضافة محطة", responsibilities: "إضافة مهمة",
  requirements: "إضافة متطلب", question_list: "إضافة سؤال",
  targets: "إضافة فئة", offers: "إضافة عنصر",
  values: "إضافة نتيجة", benefits: "إضافة بند",
  bullets: "إضافة نقطة", tags: "إضافة وسم",
  qualifications: "إضافة مؤهّل", days: "إضافة يوم",
};
const LIST_ADD_LABELS_EN: Record<string, string> = {
  target_tags: "Add Tag", target_list: "Add Point",
  methods: "Add Method", training_areas: "Add Area",
  about: "Add Paragraph", paragraphs: "Add Paragraph",
  stations: "Add Station", responsibilities: "Add Responsibility",
  requirements: "Add Requirement", question_list: "Add Question",
  targets: "Add Group", offers: "Add Item",
  values: "Add Outcome", benefits: "Add Item",
  bullets: "Add Point", tags: "Add Tag",
  qualifications: "Add Qualification", days: "Add Day",
};
const listAdd = (base: string, en = false) =>
  (en ? (LIST_ADD_LABELS_EN[base] || "Add Item") : (LIST_ADD_LABELS[base] || "إضافة عنصر"));

// حقول كارت الفعالية (في الأخبار) — تظهر فقط للفعاليات والورش
const EVENT_FIELDS = new Set([
  "time_ar", "time_en", "location_ar", "location_en", "map_url", "audience_ar", "audience_en",
  "seats_ar", "seats_en", "reg_status_ar", "reg_status_en",
  // «ما الذي ستتعلمه» بتظهر في صفحة الفعالية/الورشة بس ⇒ نخفيها من المقالات وأخبار المراكز
  "learn_ar", "learn_en",
]);
// شارتا الهيرو — تظهران فقط في «المقدمة العلوية» بصفحة «عن عبور»
const BADGE_FIELDS = new Set([
  "badge1_label_ar", "badge1_label_en", "badge1_value_ar", "badge1_value_en",
  "badge2_label_ar", "badge2_label_en", "badge2_value_ar", "badge2_value_en",
]);
// الترويسة الصغيرة (eyebrow) فوق العنوان — تظهر فقط لعناصر الأقسام التي تعرضها على الموقع
const TAGLINE_FIELDS = new Set(["tagline_ar", "tagline_en"]);
const TAGLINE_KEYS = new Set(["about-intro", "about-branches"]);
// أقسام تعرض الـtagline على الموقع: شارة قسم التواصل السفلي (cta) + ترويسة أقسام «إعلامنا» (overview)
const TAGLINE_BLOCKS = new Set(["overview", "cta"]);
// حقول مقفولة (تُعرض للاطلاع فقط؛ تغييرها يكسر مكان المحتوى)
const LOCKED_FIELDS = new Set(["block"]);
// قوائم بطاقات — كل عنصر كائن بخانات معنونة بسيطة (بدل JSON)
const CARD_LIST_FIELDS: Record<string, { key: string; label: string; label_en?: string; optional?: boolean }[]> = {
  methods: [
    { key: "name", label: "اسم الأسلوب/المنهج (عنوان عريض)", label_en: "Method/approach name (bold title)", optional: true },
    { key: "desc", label: "وصف الأسلوب", label_en: "Method description" },
  ],
  training_areas: [
    { key: "title", label: "اسم المجال (عنوان عريض)", label_en: "Area name (bold title)" },
    { key: "desc", label: "وصف المجال", label_en: "Area description" },
  ],
};
// حقول محتوى منظّم معقّد — للعرض فقط (تعديلها الخام يكسر الصفحة)
const COMPLEX_JSON = new Set(["blocks"]);
const isComplexJson = (v: unknown) =>
  (v != null && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 0) ||
  (Array.isArray(v) && v.some((x) => x != null && typeof x === "object"));

function Help({ text }: { text?: string }) {
  if (!text) return null;
  return <p className="mt-1 text-[11px] text-ink-soft">{text}</p>;
}


const AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const AR_DOW = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
const EN_DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const isoOf = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

// منتقي تاريخ (تقويم مخصّص) — اختيار فقط، بلا كتابة يدوية، ولا يسمح بتاريخ قبل اليوم. يخزّن ISO.
function DateField({ label, help, value, onChange }: { label?: string; help?: string; value: string; onChange: (v: string) => void }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const t = (ar: string, e: string) => (en ? e : ar);
  const MONTHS = en ? EN_MONTHS : AR_MONTHS;
  const DOW = en ? EN_DOW : AR_DOW;
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
  const sel = iso ? { y: +iso.slice(0, 4), m: +iso.slice(5, 7) - 1, d: +iso.slice(8, 10) } : null;
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => (sel ? new Date(sel.y, sel.m, 1) : (() => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), 1); })()));
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const y = view.getFullYear(), m = view.getMonth();
  const firstDow = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(firstDow).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const isToday = (d: number) => new Date(y, m, d).getTime() === today.getTime();
  const isSel = (d: number) => !!sel && sel.y === y && sel.m === m && sel.d === d;
  // تواريخ المحتوى (طرح الوظيفة، المباشرة، الأخبار) قد تكون في الماضي أو المستقبل
  // ⇒ نسمح باختيار أي تاريخ ولا نقيّد بالتنقّل للأمام فقط.
  const canPrev = y > 1970;
  const display = sel ? (en ? `${MONTHS[sel.m]} ${sel.d}, ${sel.y}` : `${sel.d} ${MONTHS[sel.m]} ${sel.y}`) : t("اختر التاريخ", "Pick a date");
  const pick = (d: number) => { onChange(isoOf(y, m, d)); setOpen(false); };

  return (
    <div ref={ref} className="relative">
      {label && <label className="mb-1.5 block text-sm font-semibold text-ink">{label}</label>}
      <button type="button" onClick={() => setOpen((o) => !o)} className={INPUT + " flex items-center justify-between gap-2 text-start"}>
        <span className={sel ? "text-ink" : "text-ink-soft"}>{display}</span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className={sel ? "text-brand" : "text-ink-soft"} aria-hidden>
          <rect x="3" y="4.5" width="18" height="16" rx="3" stroke="currentColor" strokeWidth="1.7" />
          <path d="M3 9h18M8 2.5v4M16 2.5v4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <rect x="6.5" y="12" width="4" height="4" rx="1" fill="currentColor" />
        </svg>
      </button>

      {open && (
        <div className="absolute start-0 z-30 mt-2 w-[320px] rounded-2xl border border-line bg-white p-3 shadow-xl" dir={en ? "ltr" : "rtl"}>
          <div className="mb-2 flex items-center justify-between">
            <button type="button" disabled={!canPrev} onClick={() => setView(new Date(y, m - 1, 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink transition-colors enabled:hover:bg-surface disabled:opacity-30" aria-label={t("الشهر السابق", "Previous month")}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <span className="text-sm font-bold text-ink">{MONTHS[m]} {y}</span>
            <button type="button" onClick={() => setView(new Date(y, m + 1, 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink transition-colors hover:bg-surface" aria-label={t("الشهر التالي", "Next month")}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
          <div className="mb-1 grid grid-cols-7 gap-1">
            {DOW.map((w) => <div key={w} className="text-center text-[10px] font-medium text-ink-soft">{w}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d, i) => d === null ? <div key={i} /> : (
              <button key={i} type="button" onClick={() => pick(d)}
                className={"flex h-9 items-center justify-center rounded-lg text-sm transition-colors " + (
                  isSel(d) ? "bg-brand font-semibold text-white"
                  : isToday(d) ? "font-semibold text-brand ring-1 ring-brand/40 hover:bg-brand/10"
                  : "text-ink hover:bg-surface")}>
                {d}
              </button>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
            <button type="button" onClick={() => { onChange(""); setOpen(false); }} className="text-xs text-ink-soft transition-colors hover:text-ink">{t("مسح", "Clear")}</button>
            <button type="button" onClick={() => { const d = new Date(); onChange(isoOf(d.getFullYear(), d.getMonth(), d.getDate())); setOpen(false); }} className="text-xs font-semibold text-brand hover:underline">{t("اليوم", "Today")}</button>
          </div>
        </div>
      )}
      {help && <Help text={help} />}
      {value && !iso && <p className="mt-1 text-[11px] text-amber-600">{en ? `The current value "${value}" is invalid — pick a date from the calendar.` : `القيمة الحالية «${value}» غير صالحة — اختر تاريخاً من التقويم.`}</p>}
    </div>
  );
}

// منتقي وقت (من / إلى) — يخزّن "HH:MM" أو "HH:MM - HH:MM"
function TimeRangeField({ label, help, value, onChange }: { label?: string; help?: string; value: string; onChange: (v: string) => void }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const t = (ar: string, e: string) => (en ? e : ar);
  const norm = (s: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim()); return m ? `${m[1].padStart(2, "0")}:${m[2]}` : ""; };
  const range = /^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/.exec(value.trim());
  const single = /^\d{1,2}:\d{2}$/.test(value.trim());
  const from = norm(range ? range[1] : single ? value : "");
  const to = norm(range ? range[2] : "");
  const parsed = !!range || single || !value.trim();
  const emit = (f: string, t: string) => onChange(f && t ? `${f} - ${t}` : f || "");
  return (
    <div>
      {label && <label className="mb-1.5 block text-sm font-semibold text-ink">{label}</label>}
      <div className="flex items-end gap-2">
        <label className="flex-1">
          <span className="mb-1 block text-[11px] text-ink-soft">{t("من", "From")}</span>
          <input type="time" value={from} dir="ltr" onChange={(e) => emit(e.target.value, to)} className={INPUT + " [color-scheme:light]"} />
        </label>
        <span className="pb-2.5 text-ink-soft">—</span>
        <label className="flex-1">
          <span className="mb-1 block text-[11px] text-ink-soft">{t("إلى (اختياري)", "To (optional)")}</span>
          <input type="time" value={to} dir="ltr" onChange={(e) => emit(from, e.target.value)} className={INPUT + " [color-scheme:light]"} />
        </label>
      </div>
      {help && <Help text={help} />}
      {value && !parsed && <p className="mt-1 text-[11px] text-amber-600">{en ? `The current value "${value}" is free text — pick a time from the pickers.` : `القيمة الحالية «${value}» نصّية — اختر الوقت من المنتقيين.`}</p>}
    </div>
  );
}

const LOCK_ICON = (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="inline-block"><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
);

// حقل نصّي مقفول — عرض فقط
function ReadOnlyField({ f, value, note }: { f: FieldSchema; value: string; note?: string }) {
  const { lang } = useCmsLang();
  const label = lang === "en" ? (fieldLabelEn(f.name) || f.label) : f.label;
  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-ink-soft">{LOCK_ICON} {label}</label>
      <div className="w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink-soft">{value || "—"}</div>
      {note && <p className="mt-1 text-[11px] text-amber-600">{note}</p>}
    </div>
  );
}

// محتوى منظّم معقّد — عرض فقط (آمن من الكسر)
function ReadOnlyJson({ f, value }: { f: FieldSchema; value: unknown }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const t = (ar: string, e: string) => (en ? e : ar);
  const label = en ? (fieldLabelEn(f.name) || f.label) : f.label;
  const count = Array.isArray(value) ? value.length : value && typeof value === "object" ? Object.keys(value).length : 0;
  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-ink-soft">{LOCK_ICON} {label}</label>
      <details className="rounded-xl border border-line bg-surface">
        <summary className="cursor-pointer px-4 py-2.5 text-sm text-ink-soft">{en ? `Structured content (${count} items) — click to view` : `محتوى منظّم (${count} عنصر) — اضغط للعرض`}</summary>
        <pre dir="ltr" className="max-h-60 overflow-auto border-t border-line p-3 text-[11px] leading-5 text-ink-soft">{JSON.stringify(value, null, 2)}</pre>
      </details>
      <p className="mt-1 text-[11px] text-amber-600">{t("محتوى منظّم — للعرض فقط؛ لتعديله بأمان تواصل مع المطوّر.", "Structured content — view only; contact the developer to edit it safely.")}</p>
    </div>
  );
}

function FieldInput({ f, value, onChange, badge, dir }: { f: FieldSchema; value: unknown; onChange: (v: unknown) => void; badge?: string; dir?: string }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const resolved = (f as FieldSchema & { _labelResolved?: boolean })._labelResolved;
  const label = en ? (resolved ? f.label : (fieldLabelEn(f.name) || f.label)) : f.label;
  const showHelp = badge !== "English"; // لا نكرّر الشرح على الجانب الإنجليزي
  if (f.type === "bool") {
    return (
      <div>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
          <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 accent-brand" />
          <span className="text-sm font-semibold text-ink">{label}</span>
        </label>
        {showHelp && <Help text={f.help} />}
      </div>
    );
  }
  return (
    <div>
      <Label f={f} badge={badge} />
      {f.type === "textarea" ? (
        <AutoTextarea value={String(value ?? "")} onChange={onChange} dir={dir} minRows={3} />
      ) : f.type === "json" ? (
        f.base === "offer_icons" ? (
          <IconListEditor value={value} onChange={onChange} />
        ) : f.base === "about_tag" ? (
          <AboutTagEditor value={value} onChange={onChange} dir={dir} />
        ) : f.base === "service_cards" ? (
          <ServiceCardsEditor value={value} onChange={onChange} />
        ) : f.base === "success_story_slugs" ? (
          <StorySelectEditor value={value} onChange={onChange} />
        ) : f.base === "success_stories" ? (
          <BranchStoriesEditor value={value} onChange={onChange} />
        ) : BRANCH_LIST_FIELDS[f.base] ? (
          <BranchListEditor value={value} onChange={onChange} base={f.base} />
        ) : OBJECT_FIELDS[f.base] ? (
          <ObjectEditor value={value} onChange={onChange} fields={OBJECT_FIELDS[f.base]} dir={dir} />
        ) : CARD_LIST_FIELDS[f.base] ? (
          <CardListEditor value={value} onChange={onChange} fields={CARD_LIST_FIELDS[f.base]} dir={dir} addLabel={listAdd(f.base, en)} iconPicker={f.base === "training_areas" && f.lang === "ar"} />
        ) : COMPLEX_JSON.has(f.base) || isComplexJson(value) ? (
          <ReadOnlyJson f={f} value={value} />
        ) : isSimpleArray(value) || value == null ? (
          <ListEditor value={isSimpleArray(value) ? value : []} onChange={onChange} dir={dir} addLabel={listAdd(f.base, en)} />
        ) : (
          <ReadOnlyJson f={f} value={value} />
        )
      ) : f.type === "select" ? (
        <CustomSelect
          value={String(value ?? "")}
          onChange={onChange}
          placeholder={en ? "— Select —" : "— اختر —"}
          options={f.choices ?? []}
        />
      ) : f.type === "number" ? (
        <input
          type="number"
          min={f.name === "order" ? 0 : undefined}
          value={value === null || value === undefined ? "" : String(value)}
          onChange={(e) => {
            const n = e.target.value === "" ? null : Number(e.target.value);
            onChange(f.name === "order" && n !== null ? Math.max(0, n) : n);
          }}
          className={INPUT}
        />
      ) : f.base === "date" || /_date$/.test(f.base) ? (
        <DateField value={String(value ?? "")} onChange={(v) => onChange(v)} />
      ) : f.base === "time" || /_time$/.test(f.base) ? (
        <TimeRangeField value={String(value ?? "")} onChange={(v) => onChange(v)} />
      ) : (
        <AutoTextarea value={String(value ?? "")} onChange={onChange} dir={dir} />
      )}
      {showHelp && <Help text={f.help} />}
    </div>
  );
}

// منتقي أيقونات بصري — اختيار بدل كتابة الاسم
function IconPicker({ value, onChange, names }: { value: string; onChange: (v: string) => void; names: string[] }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  // اعرض القيمة الحالية دائماً حتى لو خارج المجموعة المقترحة
  const display = value && CMS_ICONS[value] && !names.includes(value) ? [value, ...names] : names;
  return (
    <div>
      <div className="grid grid-cols-4 gap-2 rounded-xl border border-line bg-surface p-3 sm:grid-cols-6">
        <button
          type="button"
          onClick={() => onChange("")}
          className={`flex flex-col items-center justify-center gap-1 rounded-lg border p-2 text-[10px] transition-colors ${value === "" ? "border-brand bg-brand/10 text-brand" : "border-line bg-white text-ink-soft hover:border-brand/40"}`}
        >
          <span className="flex h-6 w-6 items-center justify-center text-base">✕</span>
          {en ? "None" : "بدون"}
        </button>
        {display.map((name) => {
          const active = value === name;
          return (
            <button
              key={name}
              type="button"
              onClick={() => onChange(name)}
              title={ICON_LABELS[name] || name}
              className={`flex flex-col items-center justify-center gap-1 rounded-lg border p-2 text-[10px] transition-colors ${active ? "border-brand bg-brand/10 text-brand" : "border-line bg-white text-ink hover:border-brand/40"}`}
            >
              <span className="flex h-6 w-6 items-center justify-center">{CMS_ICONS[name]}</span>
              <span className="truncate w-full text-center">{ICON_LABELS[name] || name}</span>
            </button>
          );
        })}
      </div>
      {value && !CMS_ICONS[value] && (
        <p className="mt-1 text-[11px] text-amber-600">{en ? `The icon "${value}" is unknown — pick one from above.` : `الأيقونة «${value}» غير معروفة — اختر واحدة من الأعلى.`}</p>
      )}
    </div>
  );
}

// محرّر موقع — يلصق إحداثيات خرائط جوجل فتُقسَّم تلقائياً إلى خط عرض/طول
function LocationEditor({ lat, lng, onLat, onLng }: { lat: unknown; lng: unknown; onLat: (v: number | null) => void; onLng: (v: number | null) => void }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const t = (ar: string, e: string) => (en ? e : ar);
  const num = (v: unknown) => (v === null || v === undefined || v === "" ? "" : String(v));
  const parsePaste = (s: string) => {
    const m = s.match(/(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)/);
    if (m) { onLat(parseFloat(m[1])); onLng(parseFloat(m[2])); }
  };
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface/50 p-3">
      <div>
        <p className="mb-1 text-xs font-semibold text-ink-soft">{t("الصق إحداثيات الموقع من خرائط جوجل", "Paste the location coordinates from Google Maps")}</p>
        <input
          dir="ltr"
          placeholder={t("مثال: 24.7136, 46.6753", "Example: 24.7136, 46.6753")}
          onChange={(e) => parsePaste(e.target.value)}
          className={INPUT + " bg-white font-mono"}
        />
        <p className="mt-1 text-[11px] text-ink-soft">{t("في خرائط جوجل: كليك يمين على موقع الفرع بالضبط ← انسخ أول سطر (الأرقام) ← الصقه هنا.", "In Google Maps: right-click on the exact branch location → copy the first line (the numbers) → paste it here.")}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="mb-1 text-xs font-semibold text-ink-soft">{t("خط العرض (lat)", "Latitude (lat)")}</p>
          <input type="number" step="any" dir="ltr" value={num(lat)} onChange={(e) => onLat(e.target.value === "" ? null : Number(e.target.value))} className={INPUT + " bg-white"} />
        </div>
        <div>
          <p className="mb-1 text-xs font-semibold text-ink-soft">{t("خط الطول (lng)", "Longitude (lng)")}</p>
          <input type="number" step="any" dir="ltr" value={num(lng)} onChange={(e) => onLng(e.target.value === "" ? null : Number(e.target.value))} className={INPUT + " bg-white"} />
        </div>
      </div>
      {(num(lat) || num(lng)) && (
        <a href={`https://www.google.com/maps/search/?api=1&query=${num(lat)},${num(lng)}`} target="_blank" rel="noopener" className="inline-block text-xs font-semibold text-brand hover:underline">{t("معاينة الموقع على الخريطة ↗", "Preview location on the map ↗")}</a>
      )}
    </div>
  );
}

// عارض صورة بالحجم الكامل — يُرسَل عبر Portal إلى body حتى لا يتأثّر بأي عنصر أب
// له transform/filter (الذي يجعل fixed نسبةً إليه لا للشاشة فتظهر الصورة صغيرة).
function Lightbox({ src, onClose }: { src: string; onClose: () => void }) {
  const { lang } = useCmsLang();
  const t = (ar: string, e: string) => (lang === "en" ? e : ar);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const unlock = lockScroll();
    return () => { document.removeEventListener("keydown", onKey); unlock(); };
  }, [onClose]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 p-4 sm:p-10" onClick={onClose}>
      {isVideo(src) ? (
        <video src={src} controls autoPlay playsInline className="max-h-[92vh] max-w-[94vw] rounded-xl shadow-2xl" onClick={(e) => e.stopPropagation()} />
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={src} alt="" className="max-h-[92vh] max-w-[94vw] rounded-xl object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
      )}
      <button type="button" onClick={onClose} aria-label={t("إغلاق", "Close")} className="absolute end-5 top-5 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition-colors hover:bg-white/30">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>,
    document.body
  );
}

// محرّر معرض صور — رفع متعدد + معاينة مصغّرة + حذف/ترتيب (يخزّن قائمة روابط)
function GalleryEditor({ value, onChange }: { value: unknown; onChange: (v: unknown) => void }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const t = (ar: string, e: string) => (en ? e : ar);
  const urls = (Array.isArray(value) ? value : []).filter((x) => typeof x === "string") as string[];
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [zoom, setZoom] = useState(""); // الصورة المعروضة بالحجم الكامل عند الضغط
  const [editIdx, setEditIdx] = useState<number | null>(null); // صورة قيد التعديل في محرّر الصورة

  async function replaceAt(idx: number, out: Blob | File) {
    setBusy(true); setErr("");
    try {
      const file = out instanceof File ? out : new File([out], "image.jpg", { type: "image/jpeg" });
      const r = await uploadImage(file);
      onChange(urls.map((u, j) => (j === idx ? r.url : u)));
    } catch (e) {
      setErr(e instanceof Error ? e.message : t("تعذّر حفظ التعديل.", "Could not save the edit."));
    } finally { setBusy(false); }
  }

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files || [])];
    if (!files.length) return;
    setBusy(true); setErr("");
    const added: string[] = [];
    try {
      for (const f of files) {
        const maxMb = 50;
        if (f.size > maxMb * 1024 * 1024) { setErr(t(`بعض الملفات أكبر من ${maxMb} ميجابايت — تم تخطّيها.`, `Some files are larger than ${maxMb} MB — they were skipped.`)); continue; }
        const r = await uploadImage(f);
        added.push(r.url);
      }
      if (added.length) onChange([...urls, ...added]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : t("تعذّر رفع بعض الصور.", "Could not upload some images."));
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }
  const remove = (i: number) => onChange(urls.filter((_, j) => j !== i));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= urls.length) return;
    const a = [...urls];
    [a[i], a[j]] = [a[j], a[i]];
    onChange(a);
  };

  return (
    <div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {urls.map((u, i) => (
          <div key={u + i} className="group relative aspect-square overflow-hidden rounded-xl ring-1 ring-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <button type="button" onClick={() => setZoom(u)} title={t("اضغط للعرض", "Click to view")} className="block h-full w-full">
              {isVideo(u) ? (
                <video src={u} muted playsInline preload="metadata" className="h-full w-full bg-black object-cover" />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={u} alt="" className="h-full w-full object-cover" />
              )}
              {isVideo(u) && (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></span>
                </span>
              )}
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-white opacity-0 transition-all group-hover:bg-black/25 group-hover:opacity-100">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3M11 8v6M8 11h6" /></svg>
              </span>
            </button>
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/45 px-1.5 py-1 opacity-0 transition-opacity group-hover:opacity-100">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded p-0.5 text-white/90 hover:text-white disabled:opacity-30" title={t("لليمين", "Move earlier")}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" d="M9 6l6 6-6 6" /></svg>
              </button>
              <div className="flex items-center gap-1">
                {!isVideo(u) && (
                  <button type="button" onClick={() => setEditIdx(i)} className="rounded p-0.5 text-white/90 hover:text-white" title={t("تعديل", "Edit")}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
                  </button>
                )}
                <button type="button" onClick={() => remove(i)} className="rounded bg-red-500/90 px-1.5 py-0.5 text-[10px] font-bold text-white" title={t("حذف", "Remove")}>{t("حذف", "Remove")}</button>
              </div>
              <button type="button" onClick={() => move(i, 1)} disabled={i === urls.length - 1} className="rounded p-0.5 text-white/90 hover:text-white disabled:opacity-30" title={t("لليسار", "Move later")}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" d="M15 6l-6 6 6 6" /></svg>
              </button>
            </div>
          </div>
        ))}
        <label className={`flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-line text-ink-soft transition-colors hover:border-brand/50 hover:text-brand ${busy ? "opacity-60" : ""}`}>
          {busy ? (
            <span className="text-xs font-semibold">{t("جارٍ الرفع…", "Uploading…")}</span>
          ) : (
            <>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
              <span className="text-xs font-semibold">{t("إضافة صور/فيديو", "Add Media")}</span>
            </>
          )}
          <input type="file" accept="image/*,video/*" multiple onChange={onFiles} disabled={busy} className="hidden" />
        </label>
      </div>
      {urls.length === 0 && <p className="mt-2 text-xs text-ink-soft">{t("لا توجد وسائط بعد — اضغط «إضافة صور/فيديو» لرفع صور أو فيديوهات هذا الفرع (فيديو حتى 50 ميجا).", "No media yet — click “Add Media” to upload this branch's photos or videos (video up to 50 MB).")}</p>}
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
      {zoom && <Lightbox src={zoom} onClose={() => setZoom("")} />}
      {editIdx != null && urls[editIdx] && <ImageCropModal src={urls[editIdx]} onCancel={() => setEditIdx(null)} onConfirm={(b) => { const idx = editIdx; setEditIdx(null); replaceAt(idx, b); }} />}
    </div>
  );
}

// محرّر كائن — خانات بسيطة معنونة بدل كود JSON (مثل البطاقة المميّزة: عنوان + نص)
function ObjectEditor({ value, onChange, fields, dir }: { value: unknown; onChange: (v: unknown) => void; fields: { key: string; label: string; label_en?: string }[]; dir?: string }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const flLabel = (fl: { label: string; label_en?: string }) => (en ? (fl.label_en || fl.label) : fl.label);
  const obj = (value && typeof value === "object" && !Array.isArray(value)) ? (value as Record<string, unknown>) : {};
  const set = (k: string, v: string) => {
    const next = { ...obj, [k]: v };
    // إن كانت كل الخانات فارغة، احفظ كائناً فارغاً (لا تظهر بطاقة فاضية)
    const allEmpty = fields.every((fl) => !String(next[fl.key] ?? "").trim());
    onChange(allEmpty ? {} : next);
  };
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface/50 p-3">
      {fields.map((fl) => (
        <div key={fl.key}>
          <p className="mb-1 text-xs font-semibold text-ink-soft">{flLabel(fl)}</p>
          <AutoTextarea value={String(obj[fl.key] ?? "")} onChange={(v) => set(fl.key, v)} dir={dir} className={INPUT + " bg-white"} />
        </div>
      ))}
      <p className="text-[11px] text-ink-soft">{en ? "Leave empty if the service doesn't need a featured card." : "اتركها فارغة إن لم تكن الخدمة تحتاج بطاقة مميّزة."}</p>
    </div>
  );
}

// محرّر «الفئات المستهدفة» — عنوان + قائمة فئات (يمكن للأدمن إضافة أكثر من فئة)
// يتوافق مع البيانات القديمة: { heading, label } (فئة واحدة) ويحفظ { heading, labels: [...] }
function AboutTagEditor({ value, onChange, dir }: { value: unknown; onChange: (v: unknown) => void; dir?: string }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const obj = (value && typeof value === "object" && !Array.isArray(value)) ? (value as Record<string, unknown>) : {};
  const heading = String(obj.heading ?? "");
  const labels: string[] = Array.isArray(obj.labels)
    ? (obj.labels as unknown[]).map(String)
    : (typeof obj.label === "string" && obj.label.trim() ? [obj.label] : []);
  // يحفظ كائناً فارغاً إن كان كل شيء فارغاً (حتى لا تظهر بطاقة فاضية على الموقع)
  const commit = (h: string, ls: string[]) => {
    const allEmpty = !h.trim() && ls.every((s) => !s.trim());
    onChange(allEmpty ? {} : { heading: h, labels: ls });
  };
  const setLabel = (i: number, v: string) => commit(heading, labels.map((s, j) => (j === i ? v : s)));
  const removeLabel = (i: number) => commit(heading, labels.filter((_, j) => j !== i));
  const addLabel = () => commit(heading, [...labels, ""]);
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface/50 p-3">
      <div>
        <p className="mb-1 text-xs font-semibold text-ink-soft">{en ? "Card title (e.g. Target Groups)" : "عنوان البطاقة (مثال: الفئات المستهدفة)"}</p>
        <AutoTextarea value={heading} onChange={(v) => commit(v, labels)} dir={dir} className={INPUT + " bg-white"} />
      </div>
      <div>
        <p className="mb-1 text-xs font-semibold text-ink-soft">{en ? "Categories (e.g. Individuals with disabilities)" : "الفئات (مثال: الأفراد من ذوي الإعاقة)"}</p>
        <div className="space-y-2">
          {labels.map((it, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="mt-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface text-[11px] font-bold text-ink-soft">{i + 1}</span>
              <div className="flex-1"><AutoTextarea value={it} onChange={(v) => setLabel(i, v)} dir={dir} className={INPUT + " bg-white"} /></div>
              <button type="button" onClick={() => removeLabel(i)} className="mt-1 shrink-0 rounded-lg bg-red-50 px-2.5 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-600 hover:text-white">{en ? "Remove" : "حذف"}</button>
            </div>
          ))}
          <button type="button" onClick={addLabel} className="inline-flex items-center gap-1.5 rounded-lg bg-brand/10 px-3 py-1.5 text-xs font-semibold text-brand transition-colors hover:bg-brand hover:text-white">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" d="M12 5v14M5 12h14" /></svg>
            {en ? "Add Category" : "إضافة فئة"}
          </button>
        </div>
      </div>
      <p className="text-[11px] text-ink-soft">{en ? "Leave empty if the service doesn't need this card." : "اتركها فارغة إن لم تكن الخدمة تحتاج هذه البطاقة."}</p>
    </div>
  );
}

// محرّر قائمة بطاقات — كل عنصر كائن بخانات معنونة (بدل قائمة JSON مركّبة)
function CardListEditor({ value, onChange, fields, dir, addLabel, iconPicker }: { value: unknown; onChange: (v: unknown) => void; fields: { key: string; label: string; label_en?: string; optional?: boolean }[]; dir?: string; addLabel?: string; iconPicker?: boolean }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const [reveal, setReveal] = useState<Record<string, boolean>>({}); // إظهار حقل اختياري فارغ عند الطلب
  const flLabel = (fl: { label: string; label_en?: string }) => (en ? (fl.label_en || fl.label) : fl.label);
  const addTxt = addLabel ?? (en ? "Add Item" : "إضافة عنصر");
  const items = (Array.isArray(value) ? value : []).filter((x) => x && typeof x === "object" && !Array.isArray(x)) as Record<string, unknown>[];
  const update = (i: number, key: string, v: string) => onChange(items.map((it, j) => (j === i ? { ...it, [key]: v } : it)));
  const remove = (i: number) => onChange(items.filter((_, j) => j !== i));
  const add = () => onChange([...items, Object.fromEntries(fields.map((fl) => [fl.key, ""]))]);
  return (
    <div className="space-y-3">
      {items.length === 0 && <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-2.5 text-xs text-ink-soft">{en ? "No items — click “Add Item”." : "لا توجد عناصر — اضغط «إضافة عنصر»."}</p>}
      {items.map((it, i) => (
        <div key={i} className="rounded-xl border border-line bg-surface/50 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-brand/10 px-2 text-[11px] font-bold text-brand">{en ? `Item ${i + 1}` : `عنصر ${i + 1}`}</span>
            <button type="button" onClick={() => remove(i)} className="rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-600 hover:text-white">{en ? "Remove" : "حذف"}</button>
          </div>
          <div className="space-y-2">
            {fields.map((fl) => {
              // حقل اختياري فارغ: نخفيه ونعرض زر «+ إضافة» بدله لتقليل التشويش
              const rk = `${i}:${fl.key}`;
              if (fl.optional && !String(it[fl.key] ?? "").trim() && !reveal[rk]) {
                return (
                  <button key={fl.key} type="button" onClick={() => setReveal((p) => ({ ...p, [rk]: true }))} className="inline-flex items-center gap-1 rounded-lg border border-dashed border-line px-2.5 py-1 text-[11px] font-semibold text-ink-soft transition-colors hover:border-brand/40 hover:text-brand">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" d="M12 5v14M5 12h14" /></svg>
                    {en ? `Add ${flLabel(fl)}` : `إضافة ${flLabel(fl)}`}
                  </button>
                );
              }
              return (
                <div key={fl.key}>
                  <p className="mb-1 text-xs font-semibold text-ink-soft">{flLabel(fl)}</p>
                  <AutoTextarea value={String(it[fl.key] ?? "")} onChange={(v) => update(i, fl.key, v)} dir={dir} className={INPUT + " bg-white"} />
                </div>
              );
            })}
            {iconPicker && (
              <div>
                <p className="mb-1 text-xs font-semibold text-ink-soft">{en ? "Icon" : "الأيقونة"}</p>
                <div className="grid grid-cols-6 gap-1.5 rounded-xl border border-line bg-white p-2 sm:grid-cols-9">
                  <button type="button" onClick={() => update(i, "icon", "")} title={en ? "Automatic" : "تلقائي"} className={`flex h-9 items-center justify-center rounded-lg border text-[10px] transition-colors ${!it.icon ? "border-brand bg-brand/10 text-brand" : "border-line bg-white text-ink-soft hover:border-brand/40"}`}>{en ? "Auto" : "تلقائي"}</button>
                  {OFFER_ICON_KEYS.map((k) => (
                    <button type="button" key={k} onClick={() => update(i, "icon", k)} title={k} className={`flex h-9 items-center justify-center rounded-lg border transition-colors ${it.icon === k ? "border-brand bg-brand/10 text-brand" : "border-line bg-white text-ink hover:border-brand/40"}`}>{iconByKey(k)}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ))}
      <button type="button" onClick={add} className="inline-flex items-center gap-1.5 rounded-lg bg-brand/10 px-3 py-1.5 text-xs font-semibold text-brand transition-colors hover:bg-brand hover:text-white">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" d="M12 5v14M5 12h14" /></svg>
        {addTxt}
      </button>
    </div>
  );
}

// محرّر قوائم سهل — صفّ لكل عنصر مع زر حذف + زر إضافة (بدل JSON)
function ListEditor({ value, onChange, dir, addLabel }: { value: (string | number)[]; onChange: (v: unknown) => void; dir?: string; addLabel?: string }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const addTxt = addLabel ?? (en ? "Add Item" : "إضافة عنصر");
  const items = value.map(String);
  const update = (i: number, v: string) => { const copy = [...items]; copy[i] = v; onChange(copy); };
  const remove = (i: number) => onChange(items.filter((_, j) => j !== i));
  const add = () => onChange([...items, ""]);
  return (
    <div className="space-y-2">
      {items.length === 0 && <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-2.5 text-xs text-ink-soft">{en ? "No items — click “Add Item”." : "لا توجد عناصر — اضغط «إضافة عنصر»."}</p>}
      {items.map((it, i) => (
        <div key={i} className="flex items-start gap-2">
          <span className="mt-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface text-[11px] font-bold text-ink-soft">{i + 1}</span>
          <div className="flex-1"><AutoTextarea value={it} onChange={(v) => update(i, v)} dir={dir} /></div>
          <button type="button" onClick={() => remove(i)} className="mt-1 shrink-0 rounded-lg bg-red-50 px-2.5 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-600 hover:text-white">{en ? "Remove" : "حذف"}</button>
        </div>
      ))}
      <button type="button" onClick={add} className="inline-flex items-center gap-1.5 rounded-lg bg-brand/10 px-3 py-1.5 text-xs font-semibold text-brand transition-colors hover:bg-brand hover:text-white">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" d="M12 5v14M5 12h14" /></svg>
        {addTxt}
      </button>
    </div>
  );
}

// ===================== محرّر أقسام صفحة الخدمة (blocks) =====================
// كل خدمة عيادية لها قائمة «أقسام» (blocks) بأنواع مختلفة. نعرضها بمحرّر منظّم
// يتيح تعديل كل النصوص (عربي/إنجليزي) مع الحفاظ على النوع والشكل (التصميم ثابت).
type Rec = Record<string, unknown>;
const blkStr = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));
const blkArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const blkStrArr = (v: unknown): string[] => blkArr(v).map((x) => blkStr(x));
const blkObj = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const blkObjArr = (v: unknown): Rec[] => blkArr(v).map((x) => blkObj(x));

const BLOCK_KIND_LABEL: Record<string, string> = {
  cards: "بطاقات (عنوان + وصف لكل بطاقة)",
  prose: "فقرات نصّية",
  agePrograms: "برامج حسب الفئة العمرية",
  pills: "وسوم (أزرار صغيرة)",
  tiles: "مربّعات",
  checklist: "قائمة بعلامات صح ✓",
  areas: "مجالات (عنوان + وصف لكل مجال)",
};
const BLOCK_KIND_LABEL_EN: Record<string, string> = {
  cards: "Cards (title + description per card)",
  prose: "Text paragraphs",
  agePrograms: "Programs by age group",
  pills: "Pills (small buttons)",
  tiles: "Tiles",
  checklist: "Checklist with ✓ marks",
  areas: "Areas (title + description per area)",
};

// حقل نصّي ثنائي اللغة (عربي يمين / إنجليزي يسار)
function BiScalar({ label, a, e, onA, onE }: { label: string; a: string; e: string; onA: (v: string) => void; onE: (v: string) => void }) {
  return (
    <div>
      <p className="mb-1 text-xs font-semibold text-ink-soft">{label}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="relative">
          <span className="absolute -top-0 left-2 hidden">ع</span>
          <AutoTextarea value={a} onChange={onA} className={INPUT + " bg-white"} />
        </div>
        <AutoTextarea value={e} onChange={onE} dir="ltr" className={INPUT + " bg-white"} />
      </div>
    </div>
  );
}

// حقل نصّي اختياري — يُخفى إن كان فارغاً ويظهر زر صغير لإضافته (تقليل التشويش)
function OptionalScalar({ label, addLabel, a, e, onA, onE }: { label: string; addLabel: string; a: string; e: string; onA: (v: string) => void; onE: (v: string) => void }) {
  const has = a.trim() !== "" || e.trim() !== "";
  const [show, setShow] = useState(false);
  if (!has && !show) {
    return <button type="button" onClick={() => setShow(true)} className="text-[11px] font-semibold text-brand hover:underline">+ {addLabel}</button>;
  }
  return <BiScalar label={label} a={a} e={e} onA={onA} onE={onE} />;
}

// قائمة نصوص ثنائية اللغة (صفّ لكل عنصر: عربي + إنجليزي + حذف)
function BiStrList({ a, e, onChange, addLabel }: { a: string[]; e: string[]; onChange: (a: string[], e: string[]) => void; addLabel?: string }) {
  const { lang } = useCmsLang();
  const isEn = lang === "en";
  const addTxt = addLabel ?? (isEn ? "Add Item" : "إضافة عنصر");
  const n = Math.max(a.length, e.length);
  const norm = (arr: string[]) => { const c = [...arr]; while (c.length < n) c.push(""); return c; };
  const setRow = (i: number, av: string, ev: string) => { const na = norm(a); const ne = norm(e); na[i] = av; ne[i] = ev; onChange(na, ne); };
  const removeRow = (i: number) => onChange(norm(a).filter((_, j) => j !== i), norm(e).filter((_, j) => j !== i));
  const add = () => onChange([...a, ""], [...e, ""]);
  return (
    <div className="space-y-2">
      {n === 0 && <p className="rounded-xl border border-dashed border-line bg-surface px-3 py-2 text-[11px] text-ink-soft">{isEn ? "No items — click “Add Item”." : "لا توجد عناصر — اضغط «إضافة عنصر»."}</p>}
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex items-start gap-2">
          <span className="mt-2 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface text-[10px] font-bold text-ink-soft">{i + 1}</span>
          <div className="grid flex-1 gap-2 sm:grid-cols-2">
            <AutoTextarea value={a[i] ?? ""} onChange={(v) => setRow(i, v, e[i] ?? "")} className={INPUT + " bg-white"} />
            <AutoTextarea value={e[i] ?? ""} onChange={(v) => setRow(i, a[i] ?? "", v)} dir="ltr" className={INPUT + " bg-white"} />
          </div>
          <button type="button" onClick={() => removeRow(i)} className="mt-1 shrink-0 rounded-lg bg-red-50 px-2 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-600 hover:text-white">{isEn ? "Remove" : "حذف"}</button>
        </div>
      ))}
      <button type="button" onClick={add} className="inline-flex items-center gap-1 rounded-lg bg-brand/10 px-2.5 py-1 text-[11px] font-semibold text-brand hover:bg-brand hover:text-white">+ {addTxt}</button>
    </div>
  );
}

// محرّر «كروت خدمات الفرع» — قائمة كروت خاصة بالفرع (عنوان + وصف + مميّزات + رابط)
// ثنائي اللغة في مكان واحد. كل عنصر: {title_ar,title_en,desc_ar,desc_en,features_ar,features_en,href}
function ServiceCardsEditor({ value, onChange }: { value: unknown; onChange: (v: unknown) => void }) {
  const { lang } = useCmsLang();
  const isEn = lang === "en";
  const tt = (arTxt: string, e: string) => (isEn ? e : arTxt);
  const cards = blkObjArr(value);
  const commit = (next: Rec[]) => onChange(next);
  const patch = (i: number, key: string, v: unknown) => commit(cards.map((c, j) => (j === i ? { ...c, [key]: v } : c)));
  const move = (i: number, dir: -1 | 1) => { const j = i + dir; if (j < 0 || j >= cards.length) return; const next = [...cards]; [next[i], next[j]] = [next[j], next[i]]; commit(next); };
  const removeAt = (i: number) => commit(cards.filter((_, j) => j !== i));
  const add = () => commit([...cards, { title_ar: "", title_en: "", desc_ar: "", desc_en: "", features_ar: [], features_en: [], href: "" }]);
  return (
    <div className="space-y-3">
      {cards.length === 0 && <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-2.5 text-xs text-ink-soft">{tt("لا توجد كروت — اضغط «إضافة خدمة».", "No cards — click “Add Service”.")}</p>}
      {cards.map((c, i) => (
        <div key={i} className="space-y-3 rounded-2xl border border-line bg-surface/40 p-4">
          <div className="flex items-center justify-between">
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-brand px-2 text-[11px] font-bold text-white">{tt(`خدمة ${i + 1}`, `Service ${i + 1}`)}</span>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded-lg border border-line bg-white px-2 py-1 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand disabled:opacity-30" title={tt("أعلى", "Up")}>↑</button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === cards.length - 1} className="rounded-lg border border-line bg-white px-2 py-1 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand disabled:opacity-30" title={tt("أسفل", "Down")}>↓</button>
              <button type="button" onClick={() => removeAt(i)} className="rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-600 hover:text-white">{tt("حذف", "Remove")}</button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 px-1 text-[10px] font-bold text-ink-soft"><span>{tt("عربي", "Arabic")}</span><span dir="ltr">English</span></div>
          <BiScalar label={tt("عنوان الخدمة", "Service title")} a={blkStr(c.title_ar)} e={blkStr(c.title_en)} onA={(v) => patch(i, "title_ar", v)} onE={(v) => patch(i, "title_en", v)} />
          <BiScalar label={tt("وصف الخدمة", "Service description")} a={blkStr(c.desc_ar)} e={blkStr(c.desc_en)} onA={(v) => patch(i, "desc_ar", v)} onE={(v) => patch(i, "desc_en", v)} />
          <div>
            <p className="mb-1 text-xs font-semibold text-ink-soft">{tt("المميّزات (نقاط)", "Features (bullets)")}</p>
            <BiStrList a={blkStrArr(c.features_ar)} e={blkStrArr(c.features_en)} addLabel={tt("إضافة ميزة", "Add feature")}
              onChange={(av, ev) => commit(cards.map((cc, j) => (j === i ? { ...cc, features_ar: av, features_en: ev } : cc)))} />
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold text-ink-soft">{tt("رابط صفحة الخدمة (اختياري)", "Service page link (optional)")}</p>
            <input value={blkStr(c.href)} onChange={(e) => patch(i, "href", e.target.value)} dir="ltr" placeholder="/services/physical" className={INPUT + " bg-white"} />
            <p className="mt-1 text-[11px] leading-4 text-ink-soft">{tt("الوجهة عند الضغط على «عرض التفاصيل». صفحة داخل الموقع، فتُكتب كمسار مختصر يبدأ بـ/ (مثل /services/social) لا رابطاً كاملاً.", "Where “View Details” goes. It's a page inside this site, so write a short path starting with / (e.g. /services/social), not a full URL.")}</p>
          </div>
        </div>
      ))}
      <button type="button" onClick={add} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-dark">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" d="M12 5v14M5 12h14" /></svg>
        {tt("إضافة خدمة", "Add Service")}
      </button>
    </div>
  );
}

// محرّر «اختيار قصص من أبطال عبور» — قائمة اختيار (checkbox) بأسماء القصص العامة
// القيمة = قائمة slugs بالترتيب الذي اختيرت به. تظهر القصص المختارة على صفحة هذا الفرع.
function StorySelectEditor({ value, onChange }: { value: unknown; onChange: (v: unknown) => void }) {
  const { lang } = useCmsLang();
  const isEn = lang === "en";
  const tt = (a: string, e: string) => (isEn ? e : a);
  const selected = Array.isArray(value) ? (value as unknown[]).filter((x): x is string => typeof x === "string") : [];
  const [items, setItems] = useState<CmsItem[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    listCollection("success").then((r) => { if (alive) { setItems(r.items || []); setLoading(false); } }).catch(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);
  const toggle = (slug: string) => onChange(selected.includes(slug) ? selected.filter((s) => s !== slug) : [...selected, slug]);
  const nameOf = (it: CmsItem) => String((isEn ? it.name_en || it.name_ar : it.name_ar) || it.name_ar || it.slug || `#${it.id}`);
  const ageOf = (it: CmsItem) => String((isEn ? it.age_en || it.age_ar : it.age_ar) || "");
  if (loading) return <p className="rounded-xl border border-dashed border-line bg-surface px-3 py-2 text-[11px] text-ink-soft">{tt("جارٍ تحميل القصص…", "Loading stories…")}</p>;
  if (!items.length) return <p className="rounded-xl border border-dashed border-line bg-surface px-3 py-2 text-[11px] text-ink-soft">{tt("لا توجد قصص في «أبطال عبور» بعد.", "No stories in “Oboor Heroes” yet.")}</p>;
  return (
    <div className="space-y-1.5">
      <div className="grid gap-1.5 sm:grid-cols-2">
        {items.map((it) => {
          const slug = String(it.slug || "");
          const on = selected.includes(slug);
          const order = selected.indexOf(slug) + 1;
          return (
            <button key={it.id} type="button" onClick={() => toggle(slug)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-start transition-colors ${on ? "border-brand bg-brand/5" : "border-line bg-surface hover:border-brand/40"}`}>
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold ${on ? "bg-brand text-white" : "border border-line bg-white text-transparent"}`}>{on ? order : ""}</span>
              <span className="min-w-0"><span className="block truncate text-[13px] font-semibold text-ink">{nameOf(it)}</span>{ageOf(it) && <span className="block truncate text-[11px] text-ink-soft">{ageOf(it)}</span>}</span>
            </button>
          );
        })}
      </div>
      <p className="text-[11px] leading-4 text-ink-soft">{tt("اختر القصص التي تظهر في هذا الفرع — الرقم يوضّح ترتيب الظهور. محتوى الكارت ونافذة التفاصيل يُحرَّر في صفحة «أبطال عبور».", "Pick the stories shown on this branch — the number shows display order. Each card's content & popup are edited in the “Oboor Heroes” page.")}</p>
    </div>
  );
}

// محرّر «قصص نجاح خاصة بالفرع» — قائمة قصص كاملة (الكارت + نافذة التفاصيل) ثنائية اللغة.
// كل قصة تُخزَّن كـ {name_ar/en, age_ar/en, image, category_ar/en, ... , results_ar/en}.
function BranchStoriesEditor({ value, onChange }: { value: unknown; onChange: (v: unknown) => void }) {
  const { lang } = useCmsLang();
  const isEn = lang === "en";
  const tt = (a: string, e: string) => (isEn ? e : a);
  const stories = blkObjArr(value);
  const commit = (next: Rec[]) => onChange(next);
  const patch = (i: number, key: string, v: unknown) => commit(stories.map((s, j) => (j === i ? { ...s, [key]: v } : s)));
  const move = (i: number, d: -1 | 1) => { const j = i + d; if (j < 0 || j >= stories.length) return; const next = [...stories]; [next[i], next[j]] = [next[j], next[i]]; commit(next); };
  const removeAt = (i: number) => commit(stories.filter((_, j) => j !== i));
  const add = () => commit([...stories, { slug: `branch-story-${stories.length + 1}` }]);
  const bi = (i: number, base: string, label: string) => (
    <BiScalar label={label} a={blkStr(stories[i][`${base}_ar`])} e={blkStr(stories[i][`${base}_en`])} onA={(v) => patch(i, `${base}_ar`, v)} onE={(v) => patch(i, `${base}_en`, v)} />
  );
  return (
    <div className="space-y-4">
      {stories.length === 0 && <p className="rounded-xl border border-dashed border-line bg-surface px-3 py-2 text-[11px] text-ink-soft">{tt("لا توجد قصص خاصة بالفرع — اضغط «إضافة قصة».", "No branch-specific stories — click “Add Story”.")}</p>}
      {stories.map((s, i) => (
        <div key={i} className="rounded-2xl border border-line bg-surface/40 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-bold text-brand-dark">{tt("قصة", "Story")} {i + 1}{blkStr(s.name_ar) || blkStr(s.name_en) ? ` — ${blkStr(isEn ? s.name_en || s.name_ar : s.name_ar)}` : ""}</span>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded-lg border border-line px-2 py-1 text-[11px] disabled:opacity-40">↑</button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === stories.length - 1} className="rounded-lg border border-line px-2 py-1 text-[11px] disabled:opacity-40">↓</button>
              <button type="button" onClick={() => removeAt(i)} className="rounded-lg bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-600 hover:text-white">{tt("حذف", "Remove")}</button>
            </div>
          </div>
          {/* الصورة */}
          <div className="mb-3">
            <p className="mb-1 text-xs font-semibold text-ink-soft">{tt("صورة القصة", "Story image")}</p>
            <div className="flex items-center gap-3">
              {blkStr(s.image) ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={blkStr(s.image)} alt="" className="h-16 w-16 rounded-xl object-cover ring-1 ring-line" /> : <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-white text-[10px] text-ink-soft ring-1 ring-line">{tt("لا صورة", "No image")}</div>}
              <label className="cursor-pointer rounded-xl border border-line bg-white px-3 py-2 text-[11px] font-semibold text-brand hover:border-brand">
                {tt("رفع صورة", "Upload image")}
                <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { const r = await uploadImage(f); patch(i, "image", r.url); } catch { /* ignore */ } e.target.value = ""; }} />
              </label>
            </div>
          </div>
          {/* بيانات الكارت */}
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-ink-soft">{tt("بيانات الكارت", "Card fields")}</p>
          <div className="space-y-2.5">
            {bi(i, "name", tt("الاسم", "Name"))}
            {bi(i, "age", tt("العمر (مثل: ٣ سنوات)", "Age (e.g. 3 years)"))}
            {bi(i, "category", tt("الفئة (الوسم أعلى الصورة)", "Category (badge over image)"))}
            {bi(i, "duration_label", tt("شارة المدة (أسفل الصورة)", "Duration badge (under image)"))}
            {bi(i, "before", tt("قبل الالتحاق", "Before"))}
            {bi(i, "after", tt("بعد البرنامج", "After"))}
            {bi(i, "quote", tt("الاقتباس", "Quote"))}
            {bi(i, "author", tt("راوي القصة (مثل: أم فهد)", "Story author (e.g. Fahd's mom)"))}
            {bi(i, "meta_duration", tt("مدة العلاج (أيقونة الساعة)", "Treatment duration (clock)"))}
          </div>
          {/* نافذة التفاصيل */}
          <p className="mb-2 mt-4 text-[11px] font-bold uppercase tracking-wide text-ink-soft">{tt("نافذة التفاصيل (عرض التفاصيل)", "Details popup (View details)")}</p>
          <div className="space-y-2.5">
            {bi(i, "badge", tt("الوسم أعلى النافذة (مثل: حياة جديدة وثقة)", "Top badge (e.g. New life & confidence)"))}
            {bi(i, "program", tt("البرنامج", "Program"))}
            {bi(i, "meta_age", tt("الفئة العمرية (داخل النافذة)", "Age group (in popup)"))}
            {bi(i, "journey", tt("رحلة العلاج (سرد)", "Treatment journey (narrative)"))}
            <div>
              <p className="mb-1 text-xs font-semibold text-ink-soft">{tt("أبرز النتائج", "Key results")}</p>
              <BiStrList a={blkStrArr(s.results_ar)} e={blkStrArr(s.results_en)} addLabel={tt("إضافة نتيجة", "Add result")} onChange={(av, ev) => commit(stories.map((ss, j) => (j === i ? { ...ss, results_ar: av, results_en: ev } : ss)))} />
            </div>
          </div>
        </div>
      ))}
      <button type="button" onClick={add} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-dark">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" d="M12 5v14M5 12h14" /></svg>
        {tt("إضافة قصة", "Add Story")}
      </button>
    </div>
  );
}

// محرّر عام لقوائم كائنات ثنائية اللغة على مستوى الفرع (إحصائيات/رحلة/اعتمادات).
// kind: "scalar" = قيمة واحدة (item[key])؛ "bi-scalar" = عربي/إنجليزي (item[key_ar]/item[key_en]).
type BranchListField = { key: string; label: string; label_en: string; kind: "scalar" | "bi-scalar" | "icon"; iconNames?: string[] };
const DISTINCTION_ICONS = ["graduation", "shield", "heart", "building", "team", "book", "target", "star", "trophy", "bulb", "hand", "activity", "clipboard", "list"];
const BRANCH_LIST_FIELDS: Record<string, { addLabel: string; addLabel_en: string; fields: BranchListField[] }> = {
  distinctions: {
    addLabel: "إضافة ميزة", addLabel_en: "Add feature",
    fields: [
      { key: "icon", label: "الأيقونة", label_en: "Icon", kind: "icon", iconNames: DISTINCTION_ICONS },
      { key: "title", label: "العنوان", label_en: "Title", kind: "bi-scalar" },
      { key: "desc", label: "الوصف", label_en: "Description", kind: "bi-scalar" },
    ],
  },
  profile_stats: {
    addLabel: "إضافة إحصائية", addLabel_en: "Add stat",
    fields: [
      { key: "value", label: "الرقم (مثال: ‎+19)", label_en: "Number (e.g. +19)", kind: "scalar" },
      { key: "label", label: "التسمية", label_en: "Label", kind: "bi-scalar" },
    ],
  },
  journey: {
    addLabel: "إضافة خطوة", addLabel_en: "Add step",
    fields: [
      { key: "title", label: "عنوان الخطوة", label_en: "Step title", kind: "bi-scalar" },
      { key: "desc", label: "وصف الخطوة", label_en: "Step description", kind: "bi-scalar" },
    ],
  },
  accreditations: {
    addLabel: "إضافة اعتماد", addLabel_en: "Add accreditation",
    fields: [
      { key: "title", label: "الاعتماد", label_en: "Accreditation", kind: "bi-scalar" },
    ],
  },
};

function BranchListEditor({ value, onChange, base }: { value: unknown; onChange: (v: unknown) => void; base: string }) {
  const { lang } = useCmsLang();
  const isEn = lang === "en";
  const tt = (arTxt: string, e: string) => (isEn ? e : arTxt);
  const cfg = BRANCH_LIST_FIELDS[base];
  const items = blkObjArr(value);
  const commit = (next: Rec[]) => onChange(next);
  const patch = (i: number, key: string, v: unknown) => commit(items.map((c, j) => (j === i ? { ...c, [key]: v } : c)));
  const move = (i: number, dir: -1 | 1) => { const j = i + dir; if (j < 0 || j >= items.length) return; const next = [...items]; [next[i], next[j]] = [next[j], next[i]]; commit(next); };
  const removeAt = (i: number) => commit(items.filter((_, j) => j !== i));
  const add = () => {
    const blank: Rec = {};
    for (const fl of cfg.fields) { if (fl.kind === "bi-scalar") { blank[`${fl.key}_ar`] = ""; blank[`${fl.key}_en`] = ""; } else { blank[fl.key] = fl.kind === "icon" ? (fl.iconNames?.[0] ?? "") : ""; } }
    commit([...items, blank]);
  };
  const flLabel = (fl: BranchListField) => (isEn ? fl.label_en : fl.label);
  return (
    <div className="space-y-3">
      {items.length === 0 && <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-2.5 text-xs text-ink-soft">{tt("لا توجد عناصر — اضغط الزر بالأسفل.", "No items — click the button below.")}</p>}
      {items.map((it, i) => (
        <div key={i} className="space-y-3 rounded-2xl border border-line bg-surface/40 p-4">
          <div className="flex items-center justify-between">
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-brand px-2 text-[11px] font-bold text-white">{i + 1}</span>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded-lg border border-line bg-white px-2 py-1 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand disabled:opacity-30" title={tt("أعلى", "Up")}>↑</button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} className="rounded-lg border border-line bg-white px-2 py-1 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand disabled:opacity-30" title={tt("أسفل", "Down")}>↓</button>
              <button type="button" onClick={() => removeAt(i)} className="rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-600 hover:text-white">{tt("حذف", "Remove")}</button>
            </div>
          </div>
          {cfg.fields.map((fl) => fl.kind === "icon" ? (
            <div key={fl.key}>
              <p className="mb-1 text-xs font-semibold text-ink-soft">{flLabel(fl)}</p>
              <div className="grid grid-cols-7 gap-1.5 rounded-xl border border-line bg-white p-2 sm:grid-cols-10">
                {(fl.iconNames ?? []).map((k) => {
                  const sel = blkStr(it[fl.key]) === k;
                  return (
                    <button type="button" key={k} onClick={() => patch(i, fl.key, k)} title={ICON_LABELS[k] || k} className={`flex h-9 items-center justify-center rounded-lg border transition-colors ${sel ? "border-brand bg-brand/10 text-brand" : "border-line bg-white text-ink hover:border-brand/40"}`}>{CMS_ICONS[k]}</button>
                  );
                })}
              </div>
            </div>
          ) : fl.kind === "scalar" ? (
            <div key={fl.key}>
              <p className="mb-1 text-xs font-semibold text-ink-soft">{flLabel(fl)}</p>
              <input value={blkStr(it[fl.key])} onChange={(e) => patch(i, fl.key, e.target.value)} dir="ltr" className={INPUT + " bg-white"} />
            </div>
          ) : (
            <BiScalar key={fl.key} label={flLabel(fl)} a={blkStr(it[`${fl.key}_ar`])} e={blkStr(it[`${fl.key}_en`])}
              onA={(v) => patch(i, `${fl.key}_ar`, v)} onE={(v) => patch(i, `${fl.key}_en`, v)} />
          ))}
        </div>
      ))}
      <button type="button" onClick={add} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-dark">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" d="M12 5v14M5 12h14" /></svg>
        {isEn ? cfg.addLabel_en : cfg.addLabel}
      </button>
    </div>
  );
}

type ItemFieldSchema = { key: string; label: string; label_en?: string; list?: boolean; optional?: boolean };

// عنصر واحد داخل قائمة البطاقات/المجالات — يُظهر الحقول الأساسية فقط،
// والحقول الاختيارية الفارغة تُخفى خلف زر صغير لتقليل التشويش
function ObjItem({ index, ia, ie, schema, onChange, onRemove, iconPicker }: { index: number; ia: Rec; ie: Rec; schema: ItemFieldSchema[]; onChange: (av: Rec, ev: Rec) => void; onRemove: () => void; iconPicker?: boolean }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const hasVal = (s: ItemFieldSchema) => s.list
    ? (blkStrArr(ia[s.key]).length > 0 || blkStrArr(ie[s.key]).length > 0)
    : (blkStr(ia[s.key]).trim() !== "" || blkStr(ie[s.key]).trim() !== "");
  const [showExtra, setShowExtra] = useState(false);
  const sLabel = (s: ItemFieldSchema) => (en ? (s.label_en || s.label) : s.label);
  const hiddenExtras = schema.filter((s) => s.optional && !hasVal(s));
  const visible = schema.filter((s) => !s.optional || hasVal(s) || showExtra);
  return (
    <div className="rounded-xl border border-line bg-white p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand/10 px-2 text-[10px] font-bold text-brand">{en ? `Item ${index + 1}` : `عنصر ${index + 1}`}</span>
        <button type="button" onClick={onRemove} className="rounded-lg bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-600 hover:text-white">{en ? "Remove" : "حذف"}</button>
      </div>
      <div className="space-y-2">
        {visible.map((s) => s.list ? (
          <div key={s.key}>
            <p className="mb-1 text-xs font-semibold text-ink-soft">{sLabel(s)}</p>
            <BiStrList a={blkStrArr(ia[s.key])} e={blkStrArr(ie[s.key])} addLabel={listAdd(s.key, en)} onChange={(av, ev) => onChange({ ...ia, [s.key]: av }, { ...ie, [s.key]: ev })} />
          </div>
        ) : (
          <BiScalar key={s.key} label={sLabel(s)} a={blkStr(ia[s.key])} e={blkStr(ie[s.key])} onA={(v) => onChange({ ...ia, [s.key]: v }, { ...ie })} onE={(v) => onChange({ ...ia }, { ...ie, [s.key]: v })} />
        ))}
        {iconPicker && (
          <div>
            <p className="mb-1 text-xs font-semibold text-ink-soft">{en ? "Icon" : "الأيقونة"}</p>
            <div className="grid grid-cols-6 gap-1.5 rounded-xl border border-line bg-white p-2 sm:grid-cols-9">
              <button type="button" onClick={() => onChange({ ...ia, icon: "" }, { ...ie, icon: "" })} title={en ? "Automatic" : "تلقائي"} className={`flex h-9 items-center justify-center rounded-lg border text-[10px] transition-colors ${!blkStr(ia.icon) ? "border-brand bg-brand/10 text-brand" : "border-line bg-white text-ink-soft hover:border-brand/40"}`}>{en ? "Auto" : "تلقائي"}</button>
              {OFFER_ICON_KEYS.map((k) => (
                <button type="button" key={k} onClick={() => onChange({ ...ia, icon: k }, { ...ie, icon: k })} title={k} className={`flex h-9 items-center justify-center rounded-lg border transition-colors ${blkStr(ia.icon) === k ? "border-brand bg-brand/10 text-brand" : "border-line bg-white text-ink hover:border-brand/40"}`}>{iconByKey(k)}</button>
              ))}
            </div>
          </div>
        )}
      </div>
      {hiddenExtras.length > 0 && (
        <button type="button" onClick={() => setShowExtra((s) => !s)} className="mt-2 text-[11px] font-semibold text-brand hover:underline">
          {showExtra ? (en ? "Hide extra fields" : "إخفاء الحقول الإضافية") : (en ? `+ Optional extra fields (${hiddenExtras.length})` : `+ حقول إضافية اختيارية (${hiddenExtras.length})`)}
        </button>
      )}
    </div>
  );
}

// محرّر قائمة بطاقات/مجالات ثنائي اللغة (كل عنصر كائن بخاناته)
function ObjItemsEditor({ a, e, onChange, schema, addLabel, iconPicker }: { a: Rec[]; e: Rec[]; onChange: (a: Rec[], e: Rec[]) => void; schema: ItemFieldSchema[]; addLabel: string; iconPicker?: boolean }) {
  const { lang } = useCmsLang();
  const isEn = lang === "en";
  const n = Math.max(a.length, e.length);
  const norm = (arr: Rec[]) => { const c = arr.map(blkObj); while (c.length < n) c.push({}); return c; };
  const patch = (i: number, av: Rec, ev: Rec) => { const na = norm(a); const ne = norm(e); na[i] = av; ne[i] = ev; onChange(na, ne); };
  const removeAt = (i: number) => onChange(norm(a).filter((_, j) => j !== i), norm(e).filter((_, j) => j !== i));
  // عنصر جديد يبدأ بالحقول الأساسية فقط (غير الاختيارية)
  const blank = () => Object.fromEntries(schema.filter((s) => !s.optional).map((s) => [s.key, s.list ? [] : ""])) as Rec;
  const add = () => onChange([...a.map(blkObj), blank()], [...e.map(blkObj), blank()]);
  return (
    <div className="space-y-2">
      {n === 0 && <p className="rounded-xl border border-dashed border-line bg-surface px-3 py-2 text-[11px] text-ink-soft">{isEn ? `No items — click “${addLabel}”.` : `لا توجد عناصر — اضغط «${addLabel}».`}</p>}
      {Array.from({ length: n }, (_, i) => (
        <ObjItem key={i} index={i} ia={blkObj(a[i])} ie={blkObj(e[i] ?? a[i])} schema={schema} iconPicker={iconPicker}
          onChange={(av, ev) => patch(i, av, ev)} onRemove={() => removeAt(i)} />
      ))}
      <button type="button" onClick={add} className="inline-flex items-center gap-1 rounded-lg bg-brand/10 px-2.5 py-1 text-[11px] font-semibold text-brand hover:bg-brand hover:text-white">+ {addLabel}</button>
    </div>
  );
}

function BlocksEditor({ ar, en, onChange }: { ar: unknown[]; en: unknown[]; onChange: (ar: Rec[], en: Rec[]) => void }) {
  const { lang } = useCmsLang();
  const isEn = lang === "en";
  const tt = (arTxt: string, e: string) => (isEn ? e : arTxt);
  const n = Math.max(ar.length, en.length);
  const pairs = Array.from({ length: n }, (_, i) => ({ a: blkObj(ar[i]), e: blkObj(en[i] ?? ar[i]) }));
  const commit = (next: { a: Rec; e: Rec }[]) => onChange(next.map((p) => p.a), next.map((p) => p.e));
  const patch = (i: number, av: Rec, ev: Rec) => commit(pairs.map((p, j) => (j === i ? { a: av, e: ev } : p)));
  const move = (i: number, dir: -1 | 1) => { const j = i + dir; if (j < 0 || j >= n) return; const next = [...pairs]; [next[i], next[j]] = [next[j], next[i]]; commit(next); };
  const removeAt = (i: number) => commit(pairs.filter((_, j) => j !== i));

  return (
    <div className="space-y-4">
      {n === 0 && <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-3 text-xs text-ink-soft">{tt("لا توجد أقسام بعد — أضف قسماً من الأسفل.", "No sections yet — add one from below.")}</p>}
      {pairs.map((p, i) => {
        const kind = blkStr(p.a.kind || p.e.kind);
        const sc = (key: string, label: string) => (
          <BiScalar key={key} label={label} a={blkStr(p.a[key])} e={blkStr(p.e[key])}
            onA={(v) => patch(i, { ...p.a, [key]: v }, { ...p.e })} onE={(v) => patch(i, { ...p.a }, { ...p.e, [key]: v })} />
        );
        const strList = (key: string, label: string) => (
          <div key={key}>
            <p className="mb-1 text-xs font-semibold text-ink-soft">{label}</p>
            <BiStrList a={blkStrArr(p.a[key])} e={blkStrArr(p.e[key])} addLabel={listAdd(key, isEn)} onChange={(av, ev) => patch(i, { ...p.a, [key]: av }, { ...p.e, [key]: ev })} />
          </div>
        );
        const introField = (key: string) => (
          <OptionalScalar key={key} label={tt("مقدمة (سطر تعريفي تحت العنوان)", "Introduction (a short line under the heading)")} addLabel={tt("إضافة مقدمة", "Add introduction")}
            a={blkStr(p.a[key])} e={blkStr(p.e[key])}
            onA={(v) => patch(i, { ...p.a, [key]: v }, { ...p.e })} onE={(v) => patch(i, { ...p.a }, { ...p.e, [key]: v })} />
        );
        const objList = (key: string, schema: ItemFieldSchema[], addLabel: string, iconPicker?: boolean) => (
          <div key={key}>
            <ObjItemsEditor a={blkObjArr(p.a[key])} e={blkObjArr(p.e[key])} schema={schema} addLabel={addLabel} iconPicker={iconPicker}
              onChange={(av, ev) => patch(i, { ...p.a, [key]: av }, { ...p.e, [key]: ev })} />
          </div>
        );
        const nestScalar = (objKey: string, key: string, label: string) => (
          <BiScalar key={objKey + key} label={label} a={blkStr(blkObj(p.a[objKey])[key])} e={blkStr(blkObj(p.e[objKey])[key])}
            onA={(v) => patch(i, { ...p.a, [objKey]: { ...blkObj(p.a[objKey]), [key]: v } }, { ...p.e })}
            onE={(v) => patch(i, { ...p.a }, { ...p.e, [objKey]: { ...blkObj(p.e[objKey]), [key]: v } })} />
        );

        let body: React.ReactNode;
        if (kind === "prose") body = <>{sc("heading", tt("العنوان", "Heading"))}{strList("paragraphs", tt("الفقرات", "Paragraphs"))}</>;
        else if (kind === "pills") body = <>{sc("heading", tt("العنوان", "Heading"))}{introField("intro")}{strList("items", tt("الوسوم", "Pills"))}</>;
        else if (kind === "tiles") body = <>{sc("heading", tt("العنوان", "Heading"))}{introField("intro")}{strList("items", tt("المربّعات", "Tiles"))}</>;
        else if (kind === "checklist") body = <>{sc("heading", tt("العنوان (اختياري)", "Heading (optional)"))}{introField("intro")}{strList("items", tt("عناصر القائمة", "Checklist items"))}</>;
        else if (kind === "areas") body = <>{sc("heading", tt("العنوان", "Heading"))}{introField("intro")}{objList("items", [{ key: "title", label: "العنوان", label_en: "Title" }, { key: "desc", label: "الوصف", label_en: "Description" }], tt("إضافة مجال", "Add Area"), true)}</>;
        else if (kind === "cards") body = <>{sc("heading", tt("العنوان", "Heading"))}{introField("intro")}{objList("items", [{ key: "title", label: "عنوان البطاقة", label_en: "Card title" }, { key: "desc", label: "الوصف", label_en: "Description" }, { key: "sub", label: "نص جانبي صغير", label_en: "Small side text", optional: true }, { key: "bullets", label: "نقاط", label_en: "Bullets", list: true, optional: true }, { key: "tags", label: "وسوم", label_en: "Tags", list: true, optional: true }], tt("إضافة بطاقة", "Add Card"), true)}</>;
        else if (kind === "agePrograms") body = (
          <>
            {sc("heading", tt("العنوان", "Heading"))}
            {introField("intro")}
            <div className="rounded-xl border border-line bg-white p-3">
              <p className="mb-2 text-xs font-bold text-ink">{tt("بطاقة الكبار", "Adults Card")}</p>
              <div className="space-y-2">{nestScalar("adult", "title", tt("العنوان", "Title"))}{nestScalar("adult", "sub", tt("الوصف", "Description"))}{nestScalar("adult", "label", tt("الوسم", "Badge"))}</div>
            </div>
            <div className="rounded-xl border border-line bg-white p-3">
              <p className="mb-2 text-xs font-bold text-ink">{tt("بطاقة الأطفال", "Children Card")}</p>
              <div className="space-y-2">
                {nestScalar("child", "title", tt("العنوان", "Title"))}{nestScalar("child", "label", tt("الوصف", "Description"))}
                <div>
                  <p className="mb-1 text-xs font-semibold text-ink-soft">{tt("المستويات", "Levels")}</p>
                  <BiStrList a={blkStrArr(blkObj(p.a.child).levels)} e={blkStrArr(blkObj(p.e.child).levels)} addLabel={tt("إضافة مستوى", "Add Level")}
                    onChange={(av, ev) => patch(i, { ...p.a, child: { ...blkObj(p.a.child), levels: av } }, { ...p.e, child: { ...blkObj(p.e.child), levels: ev } })} />
                </div>
              </div>
            </div>
          </>
        );
        else body = sc("heading", tt("العنوان", "Heading"));

        return (
          <div key={i} className="rounded-2xl border border-line bg-surface/40 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-brand px-2 text-[11px] font-bold text-white">{tt(`قسم ${i + 1}`, `Section ${i + 1}`)}</span>
                <span className="rounded-lg bg-brand/10 px-2 py-1 text-[11px] font-bold text-brand">{(isEn ? BLOCK_KIND_LABEL_EN[kind] : BLOCK_KIND_LABEL[kind]) || kind}</span>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded-lg border border-line bg-white px-2 py-1 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand disabled:opacity-30" title={tt("أعلى", "Move up")}>↑</button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === n - 1} className="rounded-lg border border-line bg-white px-2 py-1 text-xs font-bold text-ink-soft hover:border-brand hover:text-brand disabled:opacity-30" title={tt("أسفل", "Move down")}>↓</button>
                <button type="button" onClick={() => removeAt(i)} className="rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-600 hover:text-white">{tt("حذف القسم", "Remove Section")}</button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 px-1 pb-2 text-[10px] font-bold text-ink-soft">
              <span>{tt("عربي", "Arabic")}</span><span dir="ltr">English</span>
            </div>
            <div className="space-y-3">{body}</div>
          </div>
        );
      })}
    </div>
  );
}

// محرّر قسم «كيف يساعد…» في التقنيات — عنوان + بطاقتين (فوائد + قيمة تربوية)، عربي/إنجليزي
function HelpSectionEditor({ ar, en, onChange }: { ar: Rec; en: Rec; onChange: (ar: Rec, en: Rec) => void }) {
  const { lang } = useCmsLang();
  const isEn = lang === "en";
  const tt = (arTxt: string, e: string) => (isEn ? e : arTxt);
  const sc = (key: string, label: string) => (
    <BiScalar label={label} a={blkStr(ar[key])} e={blkStr(en[key])}
      onA={(v) => onChange({ ...ar, [key]: v }, { ...en })} onE={(v) => onChange({ ...ar }, { ...en, [key]: v })} />
  );
  const list = (key: string, label: string) => (
    <div>
      <p className="mb-1 text-xs font-semibold text-ink-soft">{label}</p>
      <BiStrList a={blkStrArr(ar[key])} e={blkStrArr(en[key])} addLabel={listAdd(key, isEn)} onChange={(av, ev) => onChange({ ...ar, [key]: av }, { ...en, [key]: ev })} />
    </div>
  );
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface/40 p-4">
      <div className="grid grid-cols-2 gap-2 px-1 text-[10px] font-bold text-ink-soft"><span>{tt("عربي", "Arabic")}</span><span dir="ltr">English</span></div>
      {sc("title", tt("عنوان القسم", "Section heading"))}
      <div className="space-y-2 rounded-xl border border-line bg-white p-3">
        <p className="text-xs font-bold text-ink">{tt("البطاقة الأولى — الفوائد", "First card — Benefits")}</p>
        {sc("benefitsHeading", tt("عنوان البطاقة", "Card title"))}
        {list("benefits", tt("عناصر البطاقة", "Card items"))}
      </div>
      <div className="space-y-2 rounded-xl border border-line bg-white p-3">
        <p className="text-xs font-bold text-ink">{tt("البطاقة الثانية — القيمة التربوية", "Second card — Educational value")}</p>
        {sc("valueHeading", tt("عنوان البطاقة", "Card title"))}
        {list("values", tt("عناصر البطاقة", "Card items"))}
      </div>
    </div>
  );
}

// صفّ أيقونة واحدة — معاينة + اختيار بصري من شبكة الأيقونات
function IconRow({ index, value, onChange, onRemove }: { index: number; value: string; onChange: (k: string) => void; onRemove: () => void }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const [pick, setPick] = useState(false);
  return (
    <div className="rounded-xl border border-line bg-surface/50 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface text-[11px] font-bold text-ink-soft">{index + 1}</span>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-brand">{iconByKey(value)}</span>
          <button type="button" onClick={() => setPick((p) => !p)} className="rounded-lg bg-brand/10 px-3 py-1.5 text-[11px] font-semibold text-brand hover:bg-brand hover:text-white">{pick ? (en ? "Close" : "إغلاق") : (en ? "Change Icon" : "تغيير الأيقونة")}</button>
        </div>
        <button type="button" onClick={onRemove} className="rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-600 hover:text-white">{en ? "Remove" : "حذف"}</button>
      </div>
      {pick && (
        <div className="mt-3 grid grid-cols-6 gap-2 sm:grid-cols-10">
          {OFFER_ICON_KEYS.map((k) => (
            <button key={k} type="button" onClick={() => { onChange(k); setPick(false); }} title={k}
              className={`flex items-center justify-center rounded-lg border p-2 transition-colors ${value === k ? "border-brand bg-brand/10 text-brand" : "border-line bg-white text-ink-soft hover:border-brand/40 hover:text-brand"}`}>
              {iconByKey(k)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// محرّر قائمة أيقونات بصري — لكل بطاقة أيقونة تُختار من شبكة (بدل كتابة الاسم)
function IconListEditor({ value, onChange }: { value: unknown; onChange: (v: unknown) => void }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const items = (Array.isArray(value) ? value : []).map((x) => String(x ?? ""));
  const update = (i: number, k: string) => { const c = [...items]; c[i] = k; onChange(c); };
  const remove = (i: number) => onChange(items.filter((_, j) => j !== i));
  const add = () => onChange([...items, "check"]);
  return (
    <div className="space-y-2">
      <p className="text-[11px] text-ink-soft">{en ? "Each card in the section has an icon — in the same order as the cards. Pick the icon visually." : "لكل بطاقة في القسم أيقونة — بنفس ترتيب البطاقات. اختر الأيقونة بصرياً."}</p>
      {items.length === 0 && <p className="rounded-xl border border-dashed border-line bg-surface px-3 py-2 text-xs text-ink-soft">{en ? "No icons — click “Add Icon”." : "لا توجد أيقونات — اضغط «إضافة أيقونة»."}</p>}
      {items.map((k, i) => (
        <IconRow key={i} index={i} value={k} onChange={(nk) => update(i, nk)} onRemove={() => remove(i)} />
      ))}
      <button type="button" onClick={add} className="inline-flex items-center gap-1.5 rounded-lg bg-brand/10 px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand hover:text-white">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" d="M12 5v14M5 12h14" /></svg>
        {en ? "Add Icon" : "إضافة أيقونة"}
      </button>
    </div>
  );
}

// طبّع المسار ليكون قابلاً للعرض (روابط الموقع تبدأ بـ "/figma..."، روابط Django مطلقة)
function resolveSrc(s: string): string {
  if (!s) return "";
  if (/^(https?:|data:|blob:|\/)/.test(s)) return s;
  return "/" + s.replace(/^\/+/, "");
}

function ImageInput({ f, value, pathFallback, type, id, isNew, onUploaded, onChange }: { f: FieldSchema; value: unknown; pathFallback: string; type: string; id: string; isNew: boolean; onUploaded: (it: CmsItem) => void; onChange: (v: string) => void }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const t = (ar: string, e: string) => (en ? e : ar);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [localPreview, setLocalPreview] = useState("");
  const [pending, setPending] = useState<File | null>(null); // الملف المختار قبل المعاينة/الاعتماد
  const [editing, setEditing] = useState(false); // فتح محرّر الصورة على الصورة الحالية
  const [zoom, setZoom] = useState(false); // معاينة الصورة بحجم كامل عند الضغط عليها
  // كاسر كاش: التخزين قد يعيد استخدام نفس اسم/مسار الملف عند التغيير، فالمتصفح
  // يعرض الصورة القديمة المخزّنة. نضيف بصمة زمنية تتغيّر عند كل فتح وبعد كل رفع
  // حتى تُظهر لوحة التحكّم الصورة الحالية فعلاً لا نسخة قديمة من الكاش.
  const [bust, setBust] = useState(() => Date.now());

  // أولوية العرض: معاينة فورية → ملف مرفوع → الصورة الحالية على الموقع (المسار)
  const uploaded = typeof value === "string" ? value : "";
  const resolved = resolveSrc(uploaded || pathFallback);
  // نضيف كاسر الكاش لروابط الخادم فقط (لا نلمس blob/data الخاصة بالمعاينة الفورية)
  const current = resolved && /^(https?:|\/)/.test(resolved) ? `${resolved}${resolved.includes("?") ? "&" : "?"}v=${bust}` : resolved;
  const src = localPreview || current;

  // عند اختيار ملف: نفتح المعاينة بدل الرفع المباشر
  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) { setErr(t("الحد الأقصى 50 ميجابايت.", "Maximum size is 50 MB.")); return; }
    setErr("");
    setPending(file);
  }

  // بعد الاعتماد من المعاينة: نرفع الصورة (الأصلية أو المقصوصة)
  async function doUpload(out: Blob | File) {
    setPending(null);
    const file = out instanceof File ? out : new File([out], "image.jpg", { type: out.type || "image/jpeg" });
    setLocalPreview(URL.createObjectURL(file));
    setBusy(true);
    try {
      if (isNew) {
        // عنصر جديد لم يُحفظ بعد: نرفع الصورة بشكل مستقل ونضع رابطها ليُحفظ مع العنصر
        const r = await uploadImage(file);
        onChange(r.url);
      } else {
        const saved = await uploadField(type, id, f.name, file);
        onUploaded(saved);
      }
      setBust(Date.now()); // اجعل رابط الخادم طازجاً بعد الرفع (لو أعاد التخزين نفس المسار)
    } catch (e) {
      setErr(e instanceof Error ? e.message : t("تعذّر الرفع.", "Could not upload."));
      setLocalPreview("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Label f={f} />
      <div className="flex items-center gap-4">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <button type="button" onClick={() => setZoom(true)} title={t("اضغط لعرض الصورة", "Click to view")} className="group relative h-24 w-24 shrink-0 overflow-hidden rounded-xl ring-1 ring-line">
            <img src={src} alt="" className="h-full w-full object-cover" />
            <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition-all group-hover:bg-black/35 group-hover:opacity-100">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3M11 8v6M8 11h6" /></svg>
            </span>
          </button>
        ) : (
          <div className="flex h-24 w-24 items-center justify-center rounded-xl bg-surface text-ink-soft ring-1 ring-dashed ring-line">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></svg>
          </div>
        )}
        <div>
          <label className="inline-block cursor-pointer rounded-xl bg-brand/10 px-4 py-2.5 text-sm font-semibold text-brand transition-colors hover:bg-brand hover:text-white">
            {busy ? t("جارٍ الرفع…", "Uploading…") : src ? t("تغيير الصورة", "Change Image") : t("رفع صورة", "Upload Image")}
            <input type="file" accept="image/*" onChange={onPick} disabled={busy} className="hidden" />
          </label>
          {src && !busy && (
            <button type="button" onClick={() => setEditing(true)} className="ms-2 inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2.5 text-sm font-semibold text-ink-soft transition-colors hover:border-brand hover:text-brand">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
              {t("تعديل الصورة", "Edit Image")}
            </button>
          )}
          {localPreview && !busy && <p className="mt-1.5 text-xs font-semibold text-emerald-600">{t("تم رفع الصورة ✓", "Image uploaded ✓")}</p>}
        </div>
      </div>
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
      <Help text={f.help} />
      {pending && <ImageCropModal file={pending} onCancel={() => setPending(null)} onConfirm={doUpload} />}
      {editing && src && <ImageCropModal src={src} onCancel={() => setEditing(false)} onConfirm={(b) => { setEditing(false); doUpload(b); }} />}
      {zoom && src && <Lightbox src={src} onClose={() => setZoom(false)} />}
    </div>
  );
}
