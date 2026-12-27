"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import dynamic from "next/dynamic";
import { listCollection, updateItem, createItem, deleteItem, uploadField, type CmsItem } from "@/lib/cms/api";
import { useCmsLang } from "@/lib/cms/i18n";
import { CMS_ICONS, ICON_LABELS } from "@/lib/cms/icons";
import { BlockPreview, type PItem } from "@/components/cms/SectionPreview";
import AutoGrowTextarea from "@/components/cms/AutoGrowTextarea";
// الحقول التي يحفظها المحرّر (تُجمع لكل عنصر عند «حفظ كل التغييرات»)
const SAVE_FIELDS = ["title_ar", "title_en", "text_ar", "text_en", "tagline_ar", "tagline_en",
  "badge1_label_ar", "badge1_label_en", "badge1_value_ar", "badge1_value_en",
  "badge2_label_ar", "badge2_label_en", "badge2_value_ar", "badge2_value_en",
  "data_ar", "data_en", "value", "icon"];
// تحميل مكوّن قصّ الصورة عند الحاجة فقط
const ImageCropModal = dynamic(() => import("@/components/cms/ImageCropModal"), { ssr: false });

// ترتيب الأقسام كما تظهر على الصفحة (لعرضها مرتّبة بدل ترتيب قاعدة البيانات)
const BLOCK_ORDER = ["hero", "intro", "strategy", "mission", "vision", "programs", "specialists", "branches", "tab_names", "tabs", "card_labels", "about", "smart_search", "stats", "filter", "grid", "join", "join_cards", "why_us", "success", "gallery", "news", "certs", "features", "services", "profile_intro", "profile_stats", "journey", "accreditations", "steps", "prelim_questions", "answer_options", "wizard", "wizard_form", "wizard_messages", "wizard_result", "wizard_whatsapp", "categories", "overview", "detail_labels", "list", "cities", "employment_types", "info", "form", "form_intro", "form_sections", "form_fields", "form_messages", "map", "social", "contact_prompt", "labels", "cta", "highlights", "cta_buttons", "notfound", "seo"];
const blockRank = (b: string) => { const i = BLOCK_ORDER.indexOf(b); return i === -1 ? 999 : i; };
// أقسام محتواها منظّم معقّد ⇒ تُحرّر بالمحرّر الكامل (رابط) بدل الحقول المبسّطة
const COMPLEX_BLOCKS = new Set(["highlights", "services"]);
// أقسام هي قوائم متكررة ⇒ يُسمح بإضافة/حذف عناصرها
const LIST_BLOCKS = new Set([
  "answer_options", "prelim_questions", "cities", "employment_types",
  "accreditations", "journey", "profile_stats", "join_cards",
  "features", "stats", "steps", "services", "certs",
  // كروت «برامج عبور» في صفحة «عن عبور» (عدا عنوان القسم about-programs)
  "programs",
]);
// عناصر داخل قوائم الإضافة/الحذف لكنها عناوين ثابتة للقسم — لا تُحذف
const isFixedHeading = (block: string, key: string) => (block === "certs" && key === "heading") || (block === "programs" && key === "about-programs");
// عناصر الشهادات (عدا عنوان القسم): لها حقول ثابتة — الجهة المانحة + تاريخ الإصدار + تاريخ الانتهاء
const isCertItem = (block: string, key: string) => block === "certs" && key !== "heading";
// بلوكات لم تعُد تُدار من هنا (انتقل تحكّمها لمكان أنسب) — تُخفى من محرّر الصفحة
// محتوى صفحة الفرع/ملف الفرع صار لكل فرع مستقلاً داخل محرّر الفرع نفسه.
const HIDDEN_BLOCKS = new Set([
  "branches.services", "branches.profile_intro", "branches.profile_stats",
  "branches.journey", "branches.accreditations",
  // تفاصيل «القصة المميّزة» صارت تُدار داخل كل قصة نجاح على حدة
  "success.highlights",
  // صفحة «غير موجودة» (404): أُخفيت من اللوحة، وتبقى نصوصها الحالية تعمل في الموقع
  "site.notfound",
  // تنبيهات معالج التقييم (رسائل الخطأ عند نقص البيانات) تبقى ثابتة من النظام
  "assessment.wizard_messages",
]);
// أقسام تُخفى من محرّر كل الصفحات: «عنوان الصفحة ووصفها في محركات البحث» (تبقى قيمها الحالية تعمل في الموقع)
const HIDDEN_ALL_PAGES = new Set(["seo"]);
// عناصر مفردة تُخفى من محرّر الصفحة (تبقى قيمها الحالية تعمل في الموقع):
// عناوين فيها {name} تربك المحرّر، وتلميح تصفية الفروع، ونص المشاركة مع الفرع
const HIDDEN_ITEMS = new Set([
  "program-detail.labels.about", "technique-detail.labels.offers",
  "assessment.wizard_form.region_hint", "assessment.wizard_result.share_branch",
]);
// رسائل النماذج: تبقى رسالة النجاح وزر «طلب جديد» فقط، أما رسائل التنبيه والخطأ و«جارٍ الإرسال» فثابتة من النظام
const FORM_MESSAGES_KEEP = new Set(["success", "again"]);
const isHiddenItem = (page: string, block: string, key: string) =>
  HIDDEN_ITEMS.has(`${page}.${block}.${key}`) || (block === "form_messages" && !FORM_MESSAGES_KEEP.has(key));
// صف «أقسام الصفحات» مخفي من اللوحة؟ (يُستخدم أيضًا في قائمة «أقسام الصفحات» العامة)
export const isHiddenSectionRow = (page: string, block: string, key: string) =>
  HIDDEN_BLOCKS.has(`${page}.${block}`) || HIDDEN_ALL_PAGES.has(block) || isHiddenItem(page, block, key);
// صفحات تقرأ الرقم الإنجليزي للإحصائية من data_en.value (يظهر له حقل «الرقم بالإنجليزي»)
const EN_VALUE_PAGES = new Set(["assessment", "specialists", "success"]);
// بيانات عرض العنصر داخل اللوحة (من النظام): الاسم الودّي، نوعه، حقوله، تسميات حقوله، ملاحظة
type Pair = [string, string];
type AdminMeta = { label?: Pair; kind?: string; fields?: string[]; title?: Pair; text?: Pair; tagline?: Pair; data?: Pair; note?: Pair };
const adminOf = (it: CmsItem): AdminMeta => {
  const a = (it as Record<string, unknown>).admin;
  return a && typeof a === "object" && !Array.isArray(a) ? (a as AdminMeta) : {};
};
// أقسام يعرض كل عنصر فيها أيقونة قابلة للاختيار (المفتاح = اسم البلوك، القيمة = الأيقونات المتاحة)
const ICON_BLOCK_NAMES: Record<string, string[]> = {
  features: ["graduation", "shield", "heart", "building", "team", "book", "target", "star", "trophy", "bulb", "hand", "activity", "clipboard", "list", "chart", "search"],
  join_cards: ["growth", "building", "book", "heart", "target", "star", "trophy", "bulb", "hand", "activity", "team", "graduation", "shield", "clipboard"],
  programs: ["chat", "activity", "hand", "brain", "team", "heart", "shield", "star", "bulb", "target"],
};
// عناصر مفردة (block.key) تعرض منتقي أيقونة — لبلوكات فيها بعض العناصر أيقونات فقط
const CONTACT_FEATURE_ICONS = ["clock", "clipboard", "phone", "heart", "chat", "shield", "star", "bulb", "hand", "user", "team", "calendar", "activity"];
const ICON_ITEM_KEYS: Record<string, string[]> = {
  "form.feat1": CONTACT_FEATURE_ICONS, "form.feat2": CONTACT_FEATURE_ICONS, "form.feat3": CONTACT_FEATURE_ICONS,
};
// قائمة الأيقونات المتاحة لعنصر ما (per-item يتقدّم على per-block)
const iconChoicesFor = (block: string, key: string): string[] | undefined =>
  ICON_ITEM_KEYS[`${block}.${key}`] ?? ICON_BLOCK_NAMES[block];
// نص زر الإضافة محدّد لكل قسم
// رابط الصفحة الحقيقية لكل صفحة (لزر «عاين الصفحة»)
const PAGE_URL: Record<string, string> = {
  home: "/", careers: "/careers", success: "/success-stories", specialists: "/specialists",
  branches: "/branches", news: "/news", assessment: "/assessment", about: "/about", programs: "/programs",
  contact: "/contact", admission: "/admission", gallery: "/gallery",
};
const BLOCK_ADD: Record<string, string> = {
  answer_options: "إضافة خيار إجابة", prelim_questions: "إضافة سؤال",
  cities: "إضافة مدينة", employment_types: "إضافة نوع دوام",
  accreditations: "إضافة اعتماد", journey: "إضافة خطوة",
  profile_stats: "إضافة إحصائية", join_cards: "إضافة بطاقة",
  features: "إضافة ميزة",
  stats: "إضافة رقم", steps: "إضافة خطوة", services: "إضافة خدمة", programs: "إضافة برنامج",
  certs: "إضافة شهادة",
};
const BLOCK_ADD_EN: Record<string, string> = {
  answer_options: "Add answer option", prelim_questions: "Add question",
  cities: "Add city", employment_types: "Add employment type",
  accreditations: "Add accreditation", journey: "Add step",
  profile_stats: "Add statistic", join_cards: "Add card",
  features: "Add feature",
  stats: "Add number", steps: "Add step", services: "Add service", programs: "Add program",
  certs: "Add certificate",
};

// أسماء ودّية لأقسام رأس الصفحة وعناصرها
const BLOCK_LABELS: Record<string, string> = {
  hero: "المقدمة العلوية (الهيرو)",
  list: "ترويسة القائمة",
  cities: "المدن (فلاتر البحث)",
  employment_types: "أنواع الدوام (فلاتر البحث)",
  about: "قسم «عن عبور»",
  smart_search: "قسم البحث الذكي",
  stats: "قسم الأرقام",
  why_us: "قسم «لماذا عبور؟»",
  success: "قسم قصص النجاح",
  gallery: "قسم المعرض",
  news: "قسم الأخبار",
  certs: "قسم الشهادات والاعتمادات",
  highlights: "القصة المميّزة",
  join_cards: "بطاقات الانضمام",
  join: "قسم «انضم إلى الفريق»",
  contact_prompt: "شريط دعوة التواصل",
  features: "المميزات",
  steps: "خطوات التقييم",
  prelim_questions: "الأسئلة الأولية",
  answer_options: "خيارات الإجابة",
  categories: "تصنيفات الأخبار",
  overview: "الكل (عناوين أقسام الأخبار)",
  tabs: "عناوين التبويبات (البرامج / العيادية / التقنيات)",
  cta: "قسم التواصل السفلي (CTA)",
  profile_stats: "إحصائيات ملف الفرع",
  journey: "رحلة التأهيل (ملف الفرع)",
  accreditations: "الاعتمادات (ملف الفرع)",
  profile_intro: "نبذة ملف الفرع",
  services: "كروت خدمات الفرع",
  info: "معلومات التواصل",
  form: "قسم «ارسل طلبك»",
  map: "قسم الخريطة (مراكزنا)",
  social: "قسم «تابعنا» (السوشيال)",
  intro: "قسم التعريف (تعرّف على عبور)",
  mission: "قسم الرسالة",
  vision: "قسم الرؤية",
  programs: "قسم البرامج",
  specialists: "قسم الأخصائيين",
  branches: "قسم الفروع",
  strategy: "عنوان «توجهاتنا الاستراتيجية»",
  tab_names: "أسماء التبويبات",
  card_labels: "نصوص بطاقات البرامج",
  labels: "العناوين المشتركة لصفحات التفاصيل",
  cta_buttons: "شريط التواصل أسفل الصفحات (الأزرار والشارة)",
  notfound: "صفحة «غير موجودة» (404)",
  seo: "عنوان الصفحة ووصفها في محركات البحث",
  filter: "فلتر البحث",
  grid: "عنوان القائمة",
  form_intro: "نموذج التقديم: العنوان",
  form_sections: "النموذج: العنوان ومجموعات الحقول",
  form_fields: "النموذج: الحقول والأزرار",
  form_messages: "النموذج: رسالة نجاح الإرسال",
  wizard: "معالج التقييم: الخطوات والبطاقات والأزرار",
  wizard_form: "معالج التقييم: خطوة البيانات",
  wizard_messages: "معالج التقييم: التنبيهات",
  wizard_result: "معالج التقييم: شاشة النتيجة",
  wizard_whatsapp: "معالج التقييم: رسالة الواتساب",
  detail_labels: "عناوين صفحة الفعالية / الخبر",
};
const BLOCK_LABELS_EN: Record<string, string> = {
  hero: "Top intro (Hero)",
  list: "List header",
  cities: "Cities (search filters)",
  employment_types: "Employment types (search filters)",
  about: "“About Oboor” section",
  smart_search: "Smart search section",
  stats: "Numbers section",
  why_us: "“Why Oboor?” section",
  success: "Success stories section",
  gallery: "Gallery section",
  news: "News section",
  certs: "Certificates & accreditations section",
  highlights: "Featured story",
  join_cards: "Join cards",
  join: "“Join the Team” section",
  contact_prompt: "Contact call-to-action bar",
  features: "Features",
  steps: "Assessment steps",
  prelim_questions: "Preliminary questions",
  answer_options: "Answer options",
  categories: "News categories",
  overview: "All (news section headings)",
  tabs: "Tab headings (Programs / Clinical / Technologies)",
  cta: "Bottom contact section (CTA)",
  profile_stats: "Branch profile statistics",
  journey: "Rehabilitation journey (branch profile)",
  accreditations: "Accreditations (branch profile)",
  profile_intro: "Branch profile intro",
  services: "Branch service cards",
  info: "Contact information",
  form: "“Send Your Request” section",
  map: "Map section (Our Branches)",
  social: "“Follow Us” (social) section",
  intro: "Introduction section",
  mission: "Mission section",
  vision: "Vision section",
  programs: "Programs section",
  specialists: "Specialists section",
  branches: "Branches section",
  strategy: "“Our Strategic Directions” heading",
  tab_names: "Tab names",
  card_labels: "Program card texts",
  labels: "Shared headings of the detail pages",
  cta_buttons: "Bottom contact bar (buttons and badge)",
  notfound: "“Not found” page (404)",
  seo: "Page title and search description",
  filter: "Search filter",
  grid: "List heading",
  form_intro: "Application form: heading",
  form_sections: "Form: heading and field groups",
  form_fields: "Form: fields and buttons",
  form_messages: "Form: success message",
  wizard: "Assessment wizard: steps, cards and buttons",
  wizard_form: "Assessment wizard: details step",
  wizard_messages: "Assessment wizard: alerts",
  wizard_result: "Assessment wizard: result screen",
  wizard_whatsapp: "Assessment wizard: WhatsApp message",
  detail_labels: "Event / news page labels",
};
const ITEM_LABELS: Record<string, string> = {
  "info.main": "عنوان قسم «معلومات التواصل»",
  "info.email": "بطاقة البريد الإلكتروني (العنوان + الوصف)",
  "info.customer": "بطاقة خدمة العملاء (العنوان + الوصف)",
  "info.unified": "بطاقة الرقم الموحّد (العنوان + الوصف)",
  "form.badge": "الوسم أعلى قسم النموذج",
  "form.main": "عنوان قسم «ارسل طلبك»",
  "form.feat1": "ميزة ١ (العنوان + الوصف)",
  "form.feat2": "ميزة ٢ (العنوان + الوصف)",
  "form.feat3": "ميزة ٣ (العنوان + الوصف)",
  "form.note": "الجملة أسفل المميزات (فوق النموذج)",
  "map.main": "عنوان + وصف قسم الخريطة",
  "social.main": "عنوان + وصف قسم «تابعنا»",
  "hero.badge": "الوسم العلوي",
  "hero.heading": "العنوان + الوصف + الصورة",
  "hero.stat": "الشارة العائمة (العدّاد)",
  "join.visual": "قسم «انضم إلى الفريق» (العنوان + الوصف + الصورة)",
  "hero.map_heading": "عنوان قسم الخريطة",
  "hero.features_heading": "عنوان قسم المميزات",
  "hero.why_heading": "عنوان قسم «لماذا هذا التقييم»",
  "hero.steps_heading": "عنوان قسم الخطوات",
  "hero.wizard_heading": "عنوان بدء التقييم (فوق خيارات التقييم)",
  "list.header": "ترويسة قائمة الوظائف",
  // الصفحة الرئيسية
  "hero.chrome": "الوسم + زر الإجراء (ثابتان فوق كل الشرائح)",
  "about.badge": "الوسم وزر «تعرّف أكثر»",
  "about.intro": "العنوان + الفقرات",
  "about.accred": "بطاقة «مركز معتمد»",
  "about.img1": "الصورة الكبيرة",
  "about.img2": "الصورة الصغيرة",
  "smart_search.badge": "الوسم العلوي",
  "smart_search.main": "العنوان + الجملة التوضيحية",
  "stats.main": "العنوان + الجملة التوضيحية",
  "why_us.badge": "الوسم العلوي",
  "why_us.main": "العنوان + الجملة التوضيحية",
  "success.badge": "الوسم العلوي",
  "success.main": "العنوان + الجملة التوضيحية",
  "gallery.badge": "الوسم العلوي",
  "gallery.main": "العنوان",
  "news.main": "العنوان + الجملة التوضيحية",
  "certs.heading": "العنوان + الجملة التوضيحية",
  "certs.cert1": "الشهادة الأولى",
  "certs.cert2": "الشهادة الثانية",
  "certs.cert3": "الشهادة الثالثة",
  "certs.cert4": "الشهادة الرابعة",
};
const ITEM_LABELS_EN: Record<string, string> = {
  "info.main": "“Contact Information” heading",
  "info.email": "Email card (title + note)",
  "info.customer": "Customer service card (title + note)",
  "info.unified": "Unified number card (title + note)",
  "form.badge": "Badge above the form section",
  "form.main": "“Send Your Request” heading",
  "form.feat1": "Feature 1 (title + note)",
  "form.feat2": "Feature 2 (title + note)",
  "form.feat3": "Feature 3 (title + note)",
  "form.note": "Line below the features (above the form)",
  "map.main": "Map section heading + text",
  "social.main": "“Follow Us” heading + text",
  "hero.badge": "Top badge",
  "hero.heading": "Heading + description + image",
  "join.visual": "“Join the Team” section (heading + text + image)",
  "hero.stat": "Floating badge (counter)",
  "hero.map_heading": "Map section heading",
  "hero.features_heading": "Features section heading",
  "hero.why_heading": "“Why this assessment” section heading",
  "hero.steps_heading": "Steps section heading",
  "hero.wizard_heading": "Start-assessment heading (above the assessment options)",
  "list.header": "Jobs list header",
  // Home page
  "hero.chrome": "Badge + action button (fixed above all slides)",
  "about.badge": "Badge and “Learn more” button",
  "about.intro": "Heading + paragraphs",
  "about.accred": "“Accredited center” card",
  "about.img1": "Large image",
  "about.img2": "Small image",
  "smart_search.badge": "Top badge",
  "smart_search.main": "Heading + descriptive line",
  "stats.main": "Heading + descriptive line",
  "why_us.badge": "Top badge",
  "why_us.main": "Heading + descriptive line",
  "success.badge": "Top badge",
  "success.main": "Heading + descriptive line",
  "gallery.badge": "Top badge",
  "gallery.main": "Heading",
  "news.main": "Heading + descriptive line",
  "certs.heading": "Heading + descriptive line",
  "certs.cert1": "First certificate",
  "certs.cert2": "Second certificate",
  "certs.cert3": "Third certificate",
  "certs.cert4": "Fourth certificate",
};
// تسميات مخصّصة لحقلَي «العنوان/النص» حسب العنصر (لتوضيح ما يمثّله كل حقل)
const FIELD_LABELS: Record<string, { title?: string; text?: string; tagline?: string }> = {
  "join.visual": { title: "العنوان", text: "الوصف", tagline: "نص الزر «انضم إلى فريقنا» (فوق العنوان)" },
  "hero.chrome": { title: "الوسم العلوي", text: "نص زر الإجراء" },
  "hero.heading": { title: "العنوان", text: "الجملة التوضيحية" },
  "hero.map_heading": { title: "العنوان", text: "الجملة التوضيحية" },
  "hero.features_heading": { title: "العنوان", text: "الجملة التوضيحية" },
  "hero.why_heading": { title: "العنوان", text: "الجملة التوضيحية" },
  "hero.steps_heading": { title: "العنوان", text: "الجملة التوضيحية" },
  "hero.wizard_heading": { title: "العنوان", text: "الجملة التوضيحية" },
  "about.badge": { title: "الوسم", text: "نص الزر" },
  "about.intro": { title: "العنوان", text: "الفقرات (كل سطر = فقرة)" },
  "about.accred": { title: "العنوان", text: "السطر الصغير" },
  "smart_search.badge": { title: "الوسم" },
  "smart_search.main": { title: "العنوان", text: "الجملة التوضيحية" },
  "stats.main": { title: "العنوان", text: "الجملة التوضيحية" },
  "why_us.badge": { title: "الوسم" },
  "why_us.main": { title: "العنوان", text: "الجملة التوضيحية" },
  "success.badge": { title: "الوسم" },
  "success.main": { title: "العنوان", text: "الجملة التوضيحية" },
  "gallery.badge": { title: "الوسم" },
  "gallery.main": { title: "العنوان" },
  "news.main": { title: "العنوان", text: "الجملة التوضيحية" },
  "certs.heading": { title: "العنوان", text: "الجملة التوضيحية" },
  "certs.cert1": { title: "اسم/كود الشهادة", text: "التصنيف" },
  "certs.cert2": { title: "اسم/كود الشهادة", text: "التصنيف" },
  "certs.cert3": { title: "اسم/كود الشهادة", text: "التصنيف" },
  "certs.cert4": { title: "اسم/كود الشهادة", text: "التصنيف" },
};
const FIELD_LABELS_EN: Record<string, { title?: string; text?: string; tagline?: string }> = {
  "join.visual": { title: "Heading", text: "Description", tagline: "Button text “Join Our Team” (above title)" },
  "hero.chrome": { title: "Top badge", text: "Action button text" },
  "hero.heading": { title: "Heading", text: "Descriptive line" },
  "hero.map_heading": { title: "Heading", text: "Descriptive line" },
  "hero.features_heading": { title: "Heading", text: "Descriptive line" },
  "hero.why_heading": { title: "Heading", text: "Descriptive line" },
  "hero.steps_heading": { title: "Heading", text: "Descriptive line" },
  "hero.wizard_heading": { title: "Heading", text: "Descriptive line" },
  "about.badge": { title: "Badge", text: "Button text" },
  "about.intro": { title: "Heading", text: "Paragraphs (each line = a paragraph)" },
  "about.accred": { title: "Heading", text: "Small line" },
  "smart_search.badge": { title: "Badge" },
  "smart_search.main": { title: "Heading", text: "Descriptive line" },
  "stats.main": { title: "Heading", text: "Descriptive line" },
  "why_us.badge": { title: "Badge" },
  "why_us.main": { title: "Heading", text: "Descriptive line" },
  "success.badge": { title: "Badge" },
  "success.main": { title: "Heading", text: "Descriptive line" },
  "gallery.badge": { title: "Badge" },
  "gallery.main": { title: "Heading" },
  "news.main": { title: "Heading", text: "Descriptive line" },
  "certs.heading": { title: "Heading", text: "Descriptive line" },
  "certs.cert1": { title: "Certificate name/code", text: "Category" },
  "certs.cert2": { title: "Certificate name/code", text: "Category" },
  "certs.cert3": { title: "Certificate name/code", text: "Category" },
  "certs.cert4": { title: "Certificate name/code", text: "Category" },
};
// ملاحظات توضيحية لبعض العناصر (مثل الرقم التلقائي)
const ITEM_NOTES: Record<string, string> = {
  "hero.stat": "الرقم يُحسب تلقائياً = عدد الوظائف المنشورة (يتحدّث وحده عند الإضافة أو الحذف). أنت تتحكّم فقط في «العنوان» و«النص» حوله.",
  "list.header": "الرقم يُحسب تلقائياً = عدد الوظائف المنشورة. أنت تتحكّم فقط في النصوص حوله.",
  "join.visual": "هذا العنوان والوصف والصورة يظهرون في قسم «انضم إلى الفريق» بصفحة الأخصائيين. البطاقات الأربعة تُدار من قسم «بطاقات الانضمام» بالأسفل. (لتمييز جزء من العنوان بلون مختلف ضعه بين نجمتين **هكذا**).",
};
const ITEM_NOTES_EN: Record<string, string> = {
  "hero.stat": "The number is calculated automatically = the count of published jobs (it updates on its own when you add or delete). You only control the “title” and “text” around it.",
  "list.header": "The number is calculated automatically = the count of published jobs. You only control the text around it.",
  "join.visual": "This heading, description and image appear in the “Join the Team” section on the Specialists page. The four cards are managed in the “Join cards” section below. (Wrap part of the heading in **asterisks** to highlight it).",
};

// ملاحظة تعريفية لكل قسم (المفتاح = «الصفحة.البلوك») — توضّح أين يظهر المحتوى على الموقع
// حتى لا يتوه المستخدم. previewPath = رابط الصفحة التي يظهر فيها فعلاً (لزر معاينة).
const BLOCK_NOTES: Record<string, { ar: string; en: string; previewPath?: string; previewLabel_ar?: string; previewLabel_en?: string }> = {
  "branches.features": {
    ar: "قسم «بيئتنا، أمان وتمكين» أسفل صفحة مراكزنا.",
    en: "The “Our Environment” section at the bottom of the Branches page.",
    previewPath: "/branches", previewLabel_ar: "عاين صفحة مراكزنا", previewLabel_en: "Preview Branches page",
  },
  ...Object.fromEntries((["program-detail", "service-detail", "technique-detail"] as const).map((p) => [`${p}.cta`, {
    ar: "شريط التواصل أسفل كل صفحة تفاصيل. يُستبدل {name} باسم البرنامج/الخدمة/التقنية تلقائيًا، وإن كتبتَ شريطًا خاصًا داخل محرّر العنصر نفسه فهو المعتمد لتلك الصفحة.",
    en: "The contact bar at the bottom of every detail page. {name} is replaced with the program/service/technology name automatically; a bar written inside an item’s own editor takes priority on that page.",
  }])),
  "site.cta_buttons": {
    ar: "أزرار شريط «تواصل معنا» الذي يظهر أسفل معظم صفحات الموقع. بعض الصفحات لها نص زر خاص بها يُعدَّل من صفحتها.",
    en: "Buttons of the “Contact us” bar shown at the bottom of most pages. Some pages have their own button text, edited on that page.",
  },
};

// أقسام يُعرض فيها محتوى يُدار من مكان آخر في اللوحة (القسم هنا يتحكّم في عنوانه ونصوصه فقط).
// يظهر داخل القسم شرح قصير + زر «عدّل من هنا» يفتح مكان التعديل مباشرةً.
type EditLink = { href: string; ar: string; en: string };
const BRANCHES_LINK: EditLink = { href: "/cms/content/branches", ar: "مراكزنا", en: "Our Centers" };
const SITE_CTA_LINK: EditLink = { href: "/cms/settings#block-cta_buttons", ar: "إعدادات الموقع", en: "Site Settings" };
const CTA_SHARED = {
  ar: "أزرار الشريط المشتركة بين الصفحات (مثل «تواصل عبر الواتساب») تُعدَّل من «إعدادات الموقع».",
  en: "The bar buttons shared across pages (such as “Contact via WhatsApp”) are edited in “Site Settings”.",
  links: [SITE_CTA_LINK],
};
const SHARED_FROM: Record<string, { ar: string; en: string; links: EditLink[] }> = {
  "home.hero": { ar: "الصور والعناوين المتحركة أعلى الصفحة تُدار من «شرائح الهيرو».", en: "The rotating images and headings at the top are managed in “Hero Slides”.", links: [{ href: "/cms/content/hero", ar: "شرائح الهيرو", en: "Hero Slides" }] },
  "home.smart_search": { ar: "بطاقات البرامج والخدمات والتقنيات في هذا القسم تُدار من «بطاقات البحث الذكي».", en: "The program, service and technique cards in this section are managed in “Smart Search Cards”.", links: [{ href: "/cms/content/service-cards", ar: "بطاقات البحث الذكي", en: "Smart Search Cards" }] },
  "home.stats": { ar: "الأرقام نفسها تُدار من «الأرقام والإحصائيات».", en: "The numbers themselves are managed in “Numbers & Statistics”.", links: [{ href: "/cms/content/stats", ar: "الأرقام والإحصائيات", en: "Numbers & Statistics" }] },
  "home.why_us": { ar: "بطاقات المميزات تُدار من «لماذا عبور؟ (المميزات)».", en: "The feature cards are managed in “Why Oboor? (Features)”.", links: [{ href: "/cms/content/features", ar: "لماذا عبور؟", en: "Why Oboor?" }] },
  "home.success": { ar: "القصص نفسها تُدار من «أبطال عبور (قصص النجاح)».", en: "The stories themselves are managed in “Oboor’s Champions (Success Stories)”.", links: [{ href: "/cms/content/success", ar: "أبطال عبور", en: "Oboor’s Champions" }] },
  "home.gallery": { ar: "الصور نفسها تُدار من «المعرض».", en: "The images themselves are managed in “Gallery”.", links: [{ href: "/cms/content/gallery", ar: "المعرض", en: "Gallery" }] },
  "home.news": { ar: "الأخبار نفسها تُدار من «إعلامنا».", en: "The news items themselves are managed in “Media”.", links: [{ href: "/cms/content/news", ar: "إعلامنا", en: "Media" }] },
  "about.specialists": { ar: "بطاقات الأخصائيين في هذا القسم هي أول ٣ أخصائيين في «رُوّادنا»، وتُعدَّل من هناك.", en: "The specialist cards in this section are the first 3 specialists in “Our Pioneers”, and are edited there.", links: [{ href: "/cms/content/specialists", ar: "رُوّادنا", en: "Our Pioneers" }] },
  "about.branches": { ar: "الفروع المعروضة في البطاقات تُختار من «مراكزنا».", en: "The branches shown in the cards are chosen in “Our Centers”.", links: [BRANCHES_LINK] },
  "programs.tabs": { ar: "بطاقات كل تبويب (الوصف والمميزات والفئة) تُدار من «بطاقات البحث الذكي».", en: "Each tab’s cards (description, features, category) are managed in “Smart Search Cards”.", links: [{ href: "/cms/content/service-cards", ar: "بطاقات البحث الذكي", en: "Smart Search Cards" }] },
  "contact.info": { ar: "هذه البطاقات تتحكّم في العناوين والوصف فقط. أمّا البريد الإلكتروني وأرقام الهاتف نفسها فتُدار من «إعدادات الموقع».", en: "These cards control only the titles and descriptions. The actual email and phone numbers are managed in “Site Settings”.", links: [{ href: "/cms/settings#field-email", ar: "إعدادات الموقع", en: "Site Settings" }] },
  "contact.map": { ar: "الفروع على الخريطة تُؤخذ من «مراكزنا».", en: "The branches on the map come from “Our Centers”.", links: [BRANCHES_LINK] },
  "contact.social": { ar: "روابط حسابات التواصل الاجتماعي تُدار من «إعدادات الموقع».", en: "The social media links are managed in “Site Settings”.", links: [{ href: "/cms/settings#field-x_url", ar: "إعدادات الموقع", en: "Site Settings" }] },
  ...Object.fromEntries(["branches", "programs", "specialists", "success", "program-detail", "service-detail", "technique-detail"].map((p) => [`${p}.cta`, CTA_SHARED])),
};
// عناصر بعينها (الصفحة.القسم.المفتاح) قائمتها أو بياناتها تُؤخذ من مكان آخر
const ITEM_FROM: Record<string, EditLink[]> = {
  "admission.form_fields.branch": [BRANCHES_LINK],
  "contact.form_fields.branch": [BRANCHES_LINK],
  "careers.form_fields.branch": [BRANCHES_LINK],
  "assessment.wizard_form.region": [BRANCHES_LINK],
  "admission.form_fields.service": [
    { href: "/cms/content/programs", ar: "البرامج", en: "Programs" },
    { href: "/cms/content/services", ar: "الخدمات العيادية", en: "Clinical Services" },
    { href: "/cms/content/techniques", ar: "التقنيات", en: "Techniques" },
  ],
  "assessment.wizard.start": [{ href: "/cms/content/assessment-cards", ar: "بطاقات التقييم", en: "Assessment Cards" }],
};
// تصحيح ملاحظات محفوظة صارت غير دقيقة بعد تبسيط اللوحة
const NOTE_OVERRIDE: Record<string, [string, string]> = {
  "technique-detail.labels.targets": ["هذه العناوين مشتركة لكل صفحات التقنيات.", "These headings are shared by all technology pages."],
};

// زر «عدّل من هنا»: يفتح مكان التعديل في تبويب جديد حتى لا تضيع أي تعديلات غير محفوظة هنا
function EditHere({ links, en }: { links: EditLink[]; en: boolean }) {
  const many = links.length > 1;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      {many && <span className="text-[11px] font-semibold text-ink-soft">{en ? "Edit in:" : "عدّل من:"}</span>}
      {links.map((l) => (
        <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" data-edit-here={l.href}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-brand-dark">
          {many ? (en ? l.en : l.ar) : (en ? "Edit here" : "عدّل من هنا")}
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3" /></svg>
        </a>
      ))}
    </div>
  );
}

const INPUT = "w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/20";

function resolveSrc(s: string): string {
  if (!s) return "";
  if (/^(https?:|data:|blob:|\/)/.test(s)) return s;
  return "/" + s.replace(/^\/+/, "");
}

// كل خانات النص تتمدّد تلقائياً مع الكلام ليظهر المحتوى كاملاً بلا تمرير داخلي
function AutoTextarea({ value, onChange, dir, placeholder }: { value: string; onChange: (v: string) => void; dir?: string; placeholder?: string }) {
  return <AutoGrowTextarea value={value} onChange={onChange} dir={dir} placeholder={placeholder} className={INPUT} />;
}

// عناصر يُعرض نصّها كفقرات منفصلة (حقل لكل فقرة) بدل صندوق واحد
const PARAGRAPH_KEYS = new Set(["about.intro"]);

// محرّر فقرات — كل فقرة في حقل مستقل (عربي/إنجليزي)؛ تُخزَّن مفصولة بأسطر
function ParagraphsField({ ar, en, onChange }: { ar: string; en: string; onChange: (ar: string, en: string) => void }) {
  const { lang } = useCmsLang();
  const isEn = lang === "en";
  const t = (arText: string, e: string) => (isEn ? e : arText);
  const a = ar ? ar.split("\n") : [];
  const e = en ? en.split("\n") : [];
  const n = Math.max(a.length, e.length, 1);
  const norm = (arr: string[]) => { const c = [...arr]; while (c.length < n) c.push(""); return c; };
  const setRow = (i: number, av: string, ev: string) => { const na = norm(a); const ne = norm(e); na[i] = av; ne[i] = ev; onChange(na.join("\n"), ne.join("\n")); };
  const removeRow = (i: number) => onChange(norm(a).filter((_, j) => j !== i).join("\n"), norm(e).filter((_, j) => j !== i).join("\n"));
  const add = () => onChange([...a, ""].join("\n"), [...e, ""].join("\n"));
  return (
    <div className="space-y-2">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex items-start gap-2">
          <span className="mt-2 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface text-[10px] font-bold text-ink-soft">{i + 1}</span>
          <div className="grid flex-1 gap-2 sm:grid-cols-2">
            <AutoTextarea value={a[i] ?? ""} onChange={(v) => setRow(i, v, e[i] ?? "")} placeholder={t("عربي", "Arabic")} />
            <AutoTextarea value={e[i] ?? ""} onChange={(v) => setRow(i, a[i] ?? "", v)} dir="ltr" placeholder="English" />
          </div>
          <button type="button" onClick={() => removeRow(i)} className="mt-1 shrink-0 rounded-lg bg-red-50 px-2 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-600 hover:text-white">{t("حذف", "Delete")}</button>
        </div>
      ))}
      <button type="button" onClick={add} className="inline-flex items-center gap-1 rounded-lg bg-brand/10 px-2.5 py-1 text-[11px] font-semibold text-brand hover:bg-brand hover:text-white">{t("+ إضافة فقرة", "+ Add paragraph")}</button>
    </div>
  );
}

export default function PageChrome({ page, title, subtitle, anchor = "page-content" }: { page: string; title?: [string, string]; subtitle?: [string, string]; anchor?: string }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const t = (ar: string, e: string) => (en ? e : ar);
  const [items, setItems] = useState<CmsItem[]>([]);
  const [edits, setEdits] = useState<Record<number, Record<string, string | string[] | Record<string, string>>>>({});
  const [open, setOpen] = useState(false);
  const [openBlock, setOpenBlock] = useState<Record<string, boolean>>({});
  // روابط مباشرة من الدليل: #page-content يفتح هذه اللوحة، و#block-<القسم> يفتحها ويفتح القسم المطلوب
  useEffect(() => {
    const sync = () => {
      const h = decodeURIComponent(window.location.hash.replace(/^#/, ""));
      if (h === anchor) setOpen(true);
      else if (h.startsWith("block-")) { setOpen(true); setOpenBlock((p) => ({ ...p, [h.slice(6)]: true })); }
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [anchor]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [addingBlock, setAddingBlock] = useState<string | null>(null);
  const [pendingImg, setPendingImg] = useState<{ it: CmsItem; file: File } | null>(null);
  const [err, setErr] = useState("");
  const [zoom, setZoom] = useState(""); // رابط الصورة المعروضة بالحجم الكامل
  // كاسر كاش: التخزين قد يعيد استخدام نفس مسار الملف عند التغيير فيعرض المتصفح
  // النسخة القديمة. بصمة تتغيّر عند الفتح وبعد كل رفع تضمن ظهور الصورة الحالية.
  const [bust, setBust] = useState(() => Date.now());
  const [savingAll, setSavingAll] = useState(false);
  const [savedAll, setSavedAll] = useState(false);

  useEffect(() => {
    listCollection("sections")
      // روابط السوشيال في الفوتر بقت من «إعدادات الموقع» ⇒ صفوفها القديمة مش بتظهر هنا
      .then((d) => setItems(d.items.filter((it) => String(it.page ?? "") === page && !(page === "footer" && String(it.block ?? "") === "social"))))
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [page]);

  if (loading || !items.length) return null;

  const val = (it: CmsItem, k: string) => { const v = edits[it.id]?.[k] ?? it[k]; return typeof v === "object" && v !== null ? "" : String(v ?? ""); };
  const listVal = (it: CmsItem, k: string) => { const v = edits[it.id]?.[k] ?? (it as Record<string, unknown>)[k]; return Array.isArray(v) ? (v as string[]) : []; };
  // الرقم الإنجليزي للإحصائية (يُخزَّن في data_en كـ {value})
  const enValue = (it: CmsItem) => { const v = edits[it.id]?.data_en ?? (it as Record<string, unknown>).data_en; return v && typeof v === "object" && !Array.isArray(v) ? String((v as Record<string, unknown>).value ?? "") : ""; };
  const setVal = (id: number, k: string, v: string | string[] | Record<string, string>) => { setSavedAll(false); setEdits((p) => ({ ...p, [id]: { ...p[id], [k]: v } })); };

  // حفظ موحّد: يجمع تعديلات كل الأقسام ويحفظها دفعة واحدة
  const dirtyIds = () => Object.keys(edits).map(Number).filter((id) => edits[id] && Object.keys(edits[id]).length > 0);
  async function saveAll() {
    const ids = dirtyIds();
    if (!ids.length) return;
    setSavingAll(true); setErr(""); setSavedAll(false);
    try {
      for (const id of ids) {
        const e = edits[id] || {};
        const payload: Record<string, unknown> = {};
        for (const k of SAVE_FIELDS) if (k in e) payload[k] = e[k];
        if (Object.keys(payload).length) {
          const saved = await updateItem("sections", id, payload) as CmsItem;
          setItems((prev) => prev.map((x) => (x.id === id ? saved : x)));
        }
      }
      setEdits({});
      setSavedAll(true);
    } catch (e) { setErr(e instanceof Error ? e.message : t("تعذّر الحفظ.", "Could not save.")); }
    finally { setSavingAll(false); }
  }

  // اختيار صورة → فتح المعاينة قبل الرفع
  function pickImage(it: CmsItem, file: File) {
    if (file.size > 5 * 1024 * 1024) { setErr(t("الحد الأقصى 5 ميجابايت.", "Maximum size is 5 MB.")); return; }
    setErr("");
    setPendingImg({ it, file });
  }

  async function onImage(it: CmsItem, out: Blob | File) {
    setPendingImg(null);
    const file = out instanceof File ? out : new File([out], "image.jpg", { type: out.type || "image/jpeg" });
    setSavingId(it.id); setErr("");
    try {
      const saved = await uploadField("sections", it.id, "image_file", file) as CmsItem;
      setItems((prev) => prev.map((x) => (x.id === it.id ? saved : x)));
      setBust(Date.now()); // اعرض الصورة الجديدة فوراً حتى لو أعاد التخزين نفس المسار
      setSavedAll(true);
    } catch (e) { setErr(e instanceof Error ? e.message : t("تعذّر رفع الصورة.", "Could not upload the image.")); }
    finally { setSavingId(null); }
  }

  // إضافة عنصر جديد لقسم قائمة (بنفس بنية باقي العناصر)
  async function addItem(block: string) {
    setAddingBlock(block); setErr("");
    try {
      const orders = items.filter((i) => String(i.block) === block).map((i) => Number(i.order) || 0);
      const order = (orders.length ? Math.max(...orders) : -1) + 1;
      const base: Record<string, unknown> = { page, block, order, title_ar: "", title_en: "" };
      if (ICON_BLOCK_NAMES[block]) base.icon = ICON_BLOCK_NAMES[block][0];
      const created = await createItem("sections", base) as CmsItem;
      setItems((prev) => [...prev, created]);
    } catch (e) { setErr(e instanceof Error ? e.message : t("تعذّر الإضافة.", "Could not add.")); }
    finally { setAddingBlock(null); }
  }

  async function removeItem(it: CmsItem) {
    if (typeof window !== "undefined" && !window.confirm(t("حذف هذا العنصر نهائياً؟", "Delete this item permanently?"))) return;
    setSavingId(it.id); setErr("");
    try {
      await deleteItem("sections", it.id);
      setItems((prev) => prev.filter((x) => x.id !== it.id));
    } catch (e) { setErr(e instanceof Error ? e.message : t("تعذّر الحذف.", "Could not delete.")); }
    finally { setSavingId(null); }
  }

  // تجميع حسب القسم مع الحفاظ على الترتيب
  const blocks: { block: string; items: CmsItem[] }[] = [];
  for (const it of items) {
    const b = String(it.block ?? "");
    if (isHiddenSectionRow(page, b, String(it.key ?? ""))) continue; // بلوك/عنصر انتقل تحكّمه لمكان آخر أو أُخفي من اللوحة
    let g = blocks.find((x) => x.block === b);
    if (!g) { g = { block: b, items: [] }; blocks.push(g); }
    g.items.push(it);
  }
  blocks.sort((a, b) => blockRank(a.block) - blockRank(b.block));

  return (
    <div id={anchor} className="rounded-2xl bg-white shadow-sm ring-1 ring-line">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-start transition-colors hover:bg-surface/60">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand/10 text-brand">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="7" rx="1.5" /><path d="M3 14h18M3 18h12" /></svg>
          </span>
          <div className="text-start">
            <span className="block font-bold text-ink">{title ? t(title[0], title[1]) : t("محتوى وعناوين الصفحة", "Page content & headings")}</span>
            <span className="block text-[11px] text-ink-soft">{subtitle ? t(subtitle[0], subtitle[1]) : t("العناوين والنصوص والأرقام والصور — مرتّبة حسب ظهورها في الصفحة", "Headings, text, numbers and images — ordered by their appearance on the page")}</span>
          </div>
        </div>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`shrink-0 text-ink-soft transition-transform ${open ? "rotate-180" : ""}`}><path strokeLinecap="round" d="M6 9l6 6 6-6" /></svg>
      </button>

      {open && (
        <div className="space-y-4 border-t border-line p-4">
          {PAGE_URL[page] && (
            <a href={PAGE_URL[page]} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-brand transition-colors hover:bg-brand hover:text-white">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3" /></svg>
              {t("عاين الصفحة", "Preview page")}
            </a>
          )}
          {err && <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-600">{err}</p>}
          {blocks.map((g, gi) => {
            const isOpen = openBlock[g.block] ?? false;
            // الشهادات: الموقع يحذف المكرّرة (نفس الاسم والجهة والمجال) والتي بلا اسم — نفس المنطق هنا
            // حتى تطابق المعاينة الموقع، ونُنبّه على الشهادة اللي مش هتظهر.
            const hiddenCerts = new Set<unknown>();
            if (g.block === "certs") {
              const seen = new Set<string>();
              const pv = (it: CmsItem, b: string) => (en ? (val(it, `${b}_en`) || val(it, `${b}_ar`)) : val(it, `${b}_ar`)).trim();
              for (const it of g.items) {
                if (String(it.key ?? "") === "heading") continue;
                const name = pv(it, "title");
                const k = `${name}|${pv(it, "tagline")}|${pv(it, "text")}`.toLowerCase();
                if (!name || seen.has(k)) hiddenCerts.add(it.id);
                else seen.add(k);
              }
            }
            return (
            <div key={g.block} id={`block-${g.block}`} className="rounded-xl border border-line">
              <button onClick={() => setOpenBlock((p) => ({ ...p, [g.block]: !isOpen }))} className="flex w-full items-center justify-between gap-3 bg-surface/60 px-4 py-3 text-start transition-colors hover:bg-surface">
                <span className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-white">{gi + 1}</span>
                  <span className="text-sm font-bold text-ink">{(en ? BLOCK_LABELS_EN[g.block] : BLOCK_LABELS[g.block]) || BLOCK_LABELS[g.block] || g.block}</span>
                  <span className="text-[11px] text-ink-soft">({g.items.length})</span>
                </span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`shrink-0 text-ink-soft transition-transform ${isOpen ? "rotate-180" : ""}`}><path strokeLinecap="round" d="M6 9l6 6 6-6" /></svg>
              </button>
              {isOpen && (
              <div className="space-y-3 border-t border-line p-3">
                {SHARED_FROM[`${page}.${g.block}`] && (() => {
                  const sf = SHARED_FROM[`${page}.${g.block}`];
                  return (
                    <div data-shared-from={`${page}.${g.block}`} className="rounded-lg border border-brand/30 bg-brand/5 px-3 py-2.5 text-xs leading-5 text-ink">
                      <p className="flex items-start gap-1.5">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0 text-brand"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></svg>
                        <span>{en ? sf.en : sf.ar}</span>
                      </p>
                      <EditHere links={sf.links} en={en} />
                    </div>
                  );
                })()}
                {BLOCK_NOTES[`${page}.${g.block}`] && (() => {
                  const bn = BLOCK_NOTES[`${page}.${g.block}`];
                  return (
                    <div className="rounded-lg border border-brand/20 bg-brand/5 px-3 py-2.5 text-[11px] leading-5 text-ink-soft">
                      ℹ️ {en ? bn.en : bn.ar}
                      {bn.previewPath && (
                        <a href={bn.previewPath} target="_blank" rel="noopener noreferrer" className="ms-1 inline-flex items-center gap-1 font-semibold text-brand hover:underline">
                          {(en ? bn.previewLabel_en : bn.previewLabel_ar) || (en ? "Preview" : "معاينة")}
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3" /></svg>
                        </a>
                      )}
                    </div>
                  );
                })()}
                <div className="lg:grid lg:grid-cols-2 lg:gap-4 lg:items-start">
                <div className="space-y-3">
                {g.items.map((it) => {
                  // أقسام بمحتوى منظّم معقّد — تُحرّر بالمحرّر الكامل
                  if (COMPLEX_BLOCKS.has(g.block)) {
                    return (
                      <div key={it.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface/40 p-3">
                        <div className="text-start">
                          <p className="text-xs font-bold text-ink">{String(it.title_ar || it.key || "")}</p>
                          <p className="mt-0.5 text-[11px] text-ink-soft">{t("محتوى منظّم (عناوين + قائمة) — يُحرّر بالمحرّر الكامل.", "Structured content (headings + list) — edited in the full editor.")}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Link href={`/cms/content/sections/${it.id}`} className="rounded-lg bg-brand/10 px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand hover:text-white">{t("فتح المحرّر ←", "Open editor →")}</Link>
                          {LIST_BLOCKS.has(g.block) && <button type="button" onClick={() => removeItem(it)} className="rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-600 hover:text-white">{t("حذف", "Delete")}</button>}
                        </div>
                      </div>
                    );
                  }
                  const key = `${g.block}.${String(it.key ?? "")}`;
                  // عناصر نصوص الواجهة (لها kind): تُعرض حقولها المحدّدة فقط. العناصر الأخرى: الحقول المحدّدة تُضاف لما هو ظاهر.
                  const adm = adminOf(it);
                  const af = adm.fields ?? [];
                  const strict = Boolean(adm.kind);
                  const want = (f: string, has: boolean) => (strict ? af.includes(f) : has || af.includes(f));
                  const admLabel = (f: "title" | "text" | "tagline" | "data") => (adm[f] ? (en ? adm[f]![1] || adm[f]![0] : adm[f]![0]) : "");
                  const hasText0 = String(it.text_ar ?? "").trim() !== "" || String(it.text_en ?? "").trim() !== "" || ("text_ar" in (edits[it.id] || {}));
                  const hasText = want("text", hasText0);
                  const hasImage = String(it.image ?? "").trim() !== "" || Boolean(it.image_file);
                  const hasTitle = String(it.title_ar ?? "").trim() !== "" || String(it.title_en ?? "").trim() !== "" || ("title_ar" in (edits[it.id] || {}));
                  const showTitle = want("title", hasTitle || !hasImage); // العناصر المخصّصة للصورة فقط لا تعرض حقل العنوان
                  const certItem = isCertItem(g.block, String(it.key ?? ""));
                  const hasTagline = certItem || want("tagline", String(it.tagline_ar ?? "").trim() !== "" || String(it.tagline_en ?? "").trim() !== "" || ("tagline_ar" in (edits[it.id] || {})));
                  const hasBadges = !certItem && ["badge1_label_ar", "badge1_value_ar", "badge2_label_ar", "badge2_value_ar"].some(
                    (k) => String((it as Record<string, unknown>)[k] ?? "").trim() !== "" || (k in (edits[it.id] || {})),
                  );
                  const hasData = want("data", (Array.isArray(it.data_ar) && (it.data_ar as unknown[]).length > 0) || (Array.isArray(it.data_en) && (it.data_en as unknown[]).length > 0) || ("data_ar" in (edits[it.id] || {})));
                  // الرقم بالإنجليزي: لإحصائيات الصفحات التي تقرأه (ما لم تكن data_en قائمة نقاط فعلية)
                  const enValueField = g.block === "stats" && EN_VALUE_PAGES.has(page) && !(Array.isArray(it.data_en) && (it.data_en as unknown[]).length > 0);
                  const imgResolved = resolveSrc(String((it.image_file as string) || it.image || ""));
                  const imgSrc = imgResolved && /^(https?:|\/)/.test(imgResolved) ? `${imgResolved}${imgResolved.includes("?") ? "&" : "?"}v=${bust}` : imgResolved;
                  return (
                    <div key={it.id} className="rounded-xl border border-line bg-surface/40 p-3">
                      <p className="mb-2 text-xs font-bold text-ink">{(adm.label ? (en ? adm.label[1] || adm.label[0] : adm.label[0]) : "") || (en ? ITEM_LABELS_EN[key] : ITEM_LABELS[key]) || ITEM_LABELS[key] || String(it.title_ar || it.key || "")}</p>
                      {ITEM_NOTES[key] && <p className="mb-2 rounded-lg bg-brand/5 px-3 py-2 text-[11px] leading-5 text-ink-soft">ℹ️ {(en ? ITEM_NOTES_EN[key] : ITEM_NOTES[key]) || ITEM_NOTES[key]}</p>}
                      {(() => {
                        const note = NOTE_OVERRIDE[`${page}.${key}`] ?? adm.note;
                        const from = ITEM_FROM[`${page}.${key}`];
                        if (!note && !from) return null;
                        return (
                          <div className="mb-2 rounded-lg bg-brand/5 px-3 py-2 text-[11px] leading-5 text-ink-soft">
                            {note && <p>ℹ️ {en ? note[1] || note[0] : note[0]}</p>}
                            {from && <EditHere links={from} en={en} />}
                          </div>
                        );
                      })()}
                      {hiddenCerts.has(it.id) && <p className="mb-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-800">⚠️ {t("هذه الشهادة مكرّرة أو بدون اسم، لذلك لا تظهر على الموقع. غيّرها لشهادة مختلفة أو احذفها.", "This certificate is a duplicate or has no name, so it isn't shown on the site. Change it to a different certificate or delete it.")}</p>}
                      <div className="space-y-2">
                        {(() => {
                          const iconOpts = iconChoicesFor(g.block, String(it.key ?? ""));
                          return iconOpts ? (
                          <div>
                            <p className="mb-1 text-xs font-semibold text-ink-soft">{t("الأيقونة", "Icon")}</p>
                            <div className="grid grid-cols-7 gap-1.5 rounded-xl border border-line bg-white p-2 sm:grid-cols-10">
                              {iconOpts.map((k) => {
                                const sel = val(it, "icon") === k;
                                return (
                                  <button type="button" key={k} onClick={() => setVal(it.id, "icon", k)} title={ICON_LABELS[k] || k} className={`flex h-9 items-center justify-center rounded-lg border transition-colors ${sel ? "border-brand bg-brand/10 text-brand" : "border-line bg-white text-ink hover:border-brand/40"}`}>{CMS_ICONS[k]}</button>
                                );
                              })}
                            </div>
                          </div>
                          ) : null;
                        })()}
                        {hasTagline && (
                          <div>
                            <p className="mb-1 text-xs font-semibold text-ink-soft">{certItem ? t("الجهة المانحة", "Issuing body") : admLabel("tagline") || (en ? FIELD_LABELS_EN[key]?.tagline : FIELD_LABELS[key]?.tagline) || t("الترويسة الصغيرة (فوق العنوان)", "Eyebrow (above title)")}</p>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <AutoTextarea value={val(it, "tagline_ar")} onChange={(v) => setVal(it.id, "tagline_ar", v)} placeholder={t("عربي", "Arabic")} />
                              <AutoTextarea value={val(it, "tagline_en")} onChange={(v) => setVal(it.id, "tagline_en", v)} dir="ltr" placeholder="English" />
                            </div>
                          </div>
                        )}
                        {showTitle && (
                          <div>
                            <p className="mb-1 text-xs font-semibold text-ink-soft">{certItem ? t("اسم الشهادة", "Certificate name") : admLabel("title") || (en ? FIELD_LABELS_EN[key]?.title : FIELD_LABELS[key]?.title) || t("العنوان", "Title")}</p>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <AutoTextarea value={val(it, "title_ar")} onChange={(v) => setVal(it.id, "title_ar", v)} placeholder={t("عربي", "Arabic")} />
                              <AutoTextarea value={val(it, "title_en")} onChange={(v) => setVal(it.id, "title_en", v)} dir="ltr" placeholder="English" />
                            </div>
                          </div>
                        )}
                        {(hasText || certItem) && (
                          <div>
                            <p className="mb-1 text-xs font-semibold text-ink-soft">{certItem ? t("المجال / التصنيف", "Field / category") : admLabel("text") || (en ? FIELD_LABELS_EN[key]?.text : FIELD_LABELS[key]?.text) || t("النص", "Text")}</p>
                            {PARAGRAPH_KEYS.has(key) ? (
                              <ParagraphsField ar={val(it, "text_ar")} en={val(it, "text_en")} onChange={(a, e) => { setVal(it.id, "text_ar", a); setVal(it.id, "text_en", e); }} />
                            ) : (
                              <div className="grid gap-2 sm:grid-cols-2">
                                <AutoTextarea value={val(it, "text_ar")} onChange={(v) => setVal(it.id, "text_ar", v)} placeholder={t("عربي", "Arabic")} />
                                <AutoTextarea value={val(it, "text_en")} onChange={(v) => setVal(it.id, "text_en", v)} dir="ltr" placeholder="English" />
                              </div>
                            )}
                          </div>
                        )}
                        {/* «الرقم» يظهر فقط لعناصر تحمل رقماً فعلاً — لا لعنصر العنوان (main)
                            الذي هو عنوان+جملة فقط. أرقام الرئيسية تُدار من «الأرقام والإحصائيات». */}
                        {hasData && (
                          <div>
                            <p className="mb-1 text-xs font-semibold text-ink-soft">{admLabel("data") || t("النقاط / الفقرات (كل عنصر في حقل مستقل)", "Points / paragraphs (each in its own field)")}</p>
                            <ParagraphsField
                              ar={listVal(it, "data_ar").join("\n")}
                              en={listVal(it, "data_en").join("\n")}
                              onChange={(a, e) => { setVal(it.id, "data_ar", a.split("\n")); setVal(it.id, "data_en", e.split("\n")); }}
                            />
                          </div>
                        )}
                        {(String(it.value ?? "").trim() !== "" || (g.block === "stats" && String(it.key ?? "") !== "main")) && (
                          <div>
                            <p className="mb-1 text-xs font-semibold text-ink-soft">{t("الرقم", "Number")}</p>
                            {enValueField ? (
                              <div className="grid gap-2 sm:grid-cols-2">
                                <input value={val(it, "value")} onChange={(e) => setVal(it.id, "value", e.target.value)} dir="ltr" className={INPUT} placeholder={t("عربي، مثال: +٥٠٠", "Arabic, e.g. +٥٠٠")} />
                                <input value={enValue(it)} onChange={(e) => setVal(it.id, "data_en", { value: e.target.value })} dir="ltr" className={INPUT} placeholder={t("إنجليزي، مثال: +500", "English, e.g. +500")} />
                              </div>
                            ) : (
                              <input value={val(it, "value")} onChange={(e) => setVal(it.id, "value", e.target.value)} dir="ltr" className={INPUT} placeholder={t("مثال: 500", "e.g. 500")} />
                            )}
                          </div>
                        )}
                        {(hasImage || certItem) && (
                          <div>
                            <p className="mb-1 text-xs font-semibold text-ink-soft">{certItem ? t("شعار الشهادة (اختياري)", "Certificate logo (optional)") : t("الصورة", "Image")}</p>
                            <div className="flex items-center gap-3">
                              {imgSrc && (
                                <button type="button" onClick={() => setZoom(imgSrc)} title={t("اضغط لعرض الصورة", "Click to view")} className="group relative h-16 w-24 shrink-0 overflow-hidden rounded-lg ring-1 ring-line">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={imgSrc} alt="" className="h-full w-full object-cover" />
                                  <span className="absolute inset-0 flex items-center justify-center text-white opacity-0 transition-all group-hover:bg-black/35 group-hover:opacity-100">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3M11 8v6M8 11h6" /></svg>
                                  </span>
                                </button>
                              )}
                              <label className="cursor-pointer rounded-lg bg-brand/10 px-3 py-2 text-xs font-semibold text-brand hover:bg-brand hover:text-white">
                                {imgSrc ? t("تغيير الصورة", "Change image") : t("رفع صورة", "Upload image")}
                                <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) pickImage(it, f); e.target.value = ""; }} />
                              </label>
                            </div>
                          </div>
                        )}
                        {certItem && (
                          <div className="rounded-lg border border-line bg-white p-2.5">
                            <p className="mb-2 text-xs font-bold text-ink">{t("تواريخ الشهادة", "Certificate dates")}</p>
                            {([["badge1", t("تاريخ الإصدار", "Issue date")], ["badge2", t("تاريخ الانتهاء", "Expiry date")]] as const).map(([b, lbl]) => (
                              <div key={b} className="mb-2 last:mb-0">
                                <p className="mb-1 text-[11px] font-semibold text-ink-soft">{lbl}</p>
                                <div className="grid gap-1.5 sm:grid-cols-2">
                                  <AutoTextarea value={val(it, `${b}_value_ar`)} onChange={(v) => setVal(it.id, `${b}_value_ar`, v)} placeholder={t("مثال: ١٤٤٦هـ أو مارس ٢٠٢٥", "Arabic, e.g. March 2025")} />
                                  <AutoTextarea value={val(it, `${b}_value_en`)} onChange={(v) => setVal(it.id, `${b}_value_en`, v)} dir="ltr" placeholder="English, e.g. March 2025" />
                                </div>
                              </div>
                            ))}
                            <p className="mt-1 text-[10px] text-ink-soft">{t("اترك الحقل فارغًا لإخفائه من الموقع.", "Leave a field empty to hide it on the site.")}</p>
                          </div>
                        )}
                        {hasBadges && (
                          <div className="rounded-lg border border-line bg-white p-2.5">
                            <p className="mb-2 text-xs font-bold text-ink">{t("الشارتان العائمتان (فوق الصورة)", "Floating badges (over the image)")}</p>
                            {[1, 2].map((n) => (
                              <div key={n} className="mb-2 last:mb-0">
                                <p className="mb-1 text-[11px] font-semibold text-ink-soft">{t(n === 1 ? "الشارة الأولى" : "الشارة الثانية", `Badge ${n}`)}</p>
                                <div className="grid gap-1.5 sm:grid-cols-2">
                                  <AutoTextarea value={val(it, `badge${n}_label_ar`)} onChange={(v) => setVal(it.id, `badge${n}_label_ar`, v)} placeholder={t("العنوان الصغير (عربي)", "Label (Arabic)")} />
                                  <AutoTextarea value={val(it, `badge${n}_label_en`)} onChange={(v) => setVal(it.id, `badge${n}_label_en`, v)} dir="ltr" placeholder={t("العنوان الصغير (إنجليزي)", "Label (English)")} />
                                  <AutoTextarea value={val(it, `badge${n}_value_ar`)} onChange={(v) => setVal(it.id, `badge${n}_value_ar`, v)} placeholder={t("النص الكبير (عربي)", "Value (Arabic)")} />
                                  <AutoTextarea value={val(it, `badge${n}_value_en`)} onChange={(v) => setVal(it.id, `badge${n}_value_en`, v)} dir="ltr" placeholder={t("النص الكبير (إنجليزي)", "Value (English)")} />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      {LIST_BLOCKS.has(g.block) && !isFixedHeading(g.block, String(it.key ?? "")) && (
                        <div className="mt-3 flex">
                          <button type="button" onClick={() => removeItem(it)} disabled={savingId === it.id} className="ms-auto rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-600 hover:text-white disabled:opacity-50">{savingId === it.id ? "…" : t("حذف", "Delete")}</button>
                        </div>
                      )}
                    </div>
                  );
                })}
                {LIST_BLOCKS.has(g.block) && (
                  <button type="button" onClick={() => addItem(g.block)} disabled={addingBlock === g.block} className="inline-flex items-center gap-1 rounded-lg bg-brand px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" d="M12 5v14M5 12h14" /></svg>
                    {addingBlock === g.block ? t("جارٍ الإضافة…", "Adding…") : ((en ? BLOCK_ADD_EN[g.block] : BLOCK_ADD[g.block]) || BLOCK_ADD[g.block] || t("إضافة عنصر جديد", "Add new item"))}
                  </button>
                )}
                </div>
                {!COMPLEX_BLOCKS.has(g.block) && (() => {
                  const shown = g.items.filter((it) => !hiddenCerts.has(it.id));
                  const pvItems: PItem[] = shown.map((it) => {
                    const ir = resolveSrc(String((it.image_file as string) || it.image || ""));
                    const image = ir && /^(https?:|\/)/.test(ir) ? `${ir}${ir.includes("?") ? "&" : "?"}v=${bust}` : ir;
                    return {
                      tagline: en ? (val(it, "tagline_en") || val(it, "tagline_ar")) : val(it, "tagline_ar"),
                      title: en ? (val(it, "title_en") || val(it, "title_ar")) : val(it, "title_ar"),
                      text: en ? (val(it, "text_en") || val(it, "text_ar")) : val(it, "text_ar"),
                      value: en && EN_VALUE_PAGES.has(page) && g.block === "stats" && enValue(it) ? enValue(it) : val(it, "value"),
                      icon: val(it, "icon"),
                      kind: adminOf(it).kind,
                      label: (() => { const l = adminOf(it).label; return l ? (en ? l[1] || l[0] : l[0]) : ""; })(),
                      image,
                      bullets: en ? (listVal(it, "data_en").length ? listVal(it, "data_en") : listVal(it, "data_ar")) : listVal(it, "data_ar"),
                      badges: [1, 2].map((n) => ({
                        label: en ? (val(it, `badge${n}_label_en`) || val(it, `badge${n}_label_ar`)) : val(it, `badge${n}_label_ar`),
                        value: en ? (val(it, `badge${n}_value_en`) || val(it, `badge${n}_value_ar`)) : val(it, `badge${n}_value_ar`),
                      })).filter((b) => b.label || b.value),
                    };
                  });
                  // المعاينة تلتصق أسفل شريط اللوحة العلوي (لا تحته) وتبقى كاملة الظهور؛ الأطول من الشاشة يُمرَّر داخليًا
                  return (
                    <div className="mt-3 lg:mt-0 lg:sticky lg:top-[84px] lg:max-h-[calc(100vh-100px)] lg:overflow-y-auto">
                      <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-ink-soft">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>
                        {t("كما يظهر على الموقع", "As shown on the site")}
                      </p>
                      <BlockPreview page={page} block={g.block} items={pvItems} lang={lang} itemKeys={shown.map((it) => String(it.key ?? ""))} />
                    </div>
                  );
                })()}
                </div>
              </div>
              )}
            </div>
            );
          })}
          <p className="px-1 text-[11px] text-ink-soft">{t("تلميح: في العنوان الرئيسي، ضع الجزء الذي تريده باللون المميّز بين نجمتين **هكذا**.", "Tip: in the main heading, wrap the part you want highlighted between two asterisks **like this**.")}</p>

          {/* شريط الحفظ الموحّد — لكل الأقسام دفعة واحدة */}
          <div className="sticky bottom-0 -mx-4 -mb-4 mt-2 flex items-center justify-between gap-3 border-t border-line bg-white/95 px-4 py-3 backdrop-blur">
            <span className="text-xs font-semibold">
              {savingAll ? <span className="text-brand">{t("جارٍ الحفظ…", "Saving…")}</span>
                : dirtyIds().length > 0 ? <span className="text-amber-600">{t(`• ${dirtyIds().length} تغييرات غير محفوظة`, `• ${dirtyIds().length} unsaved change(s)`)}</span>
                : savedAll ? <span className="text-emerald-600">{t("تم حفظ كل التغييرات ✓", "All changes saved ✓")}</span>
                : <span className="text-ink-soft">{t("لا توجد تغييرات", "No changes")}</span>}
            </span>
            <button type="button" onClick={saveAll} disabled={savingAll || dirtyIds().length === 0} className="rounded-xl bg-brand px-5 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-dark disabled:opacity-40">
              {savingAll ? t("جارٍ الحفظ…", "Saving…") : t("حفظ كل التغييرات", "Save all changes")}
            </button>
          </div>
        </div>
      )}
      {pendingImg && <ImageCropModal file={pendingImg.file} onCancel={() => setPendingImg(null)} onConfirm={(out) => onImage(pendingImg.it, out)} />}
      {zoom && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 p-4 sm:p-10" onClick={() => setZoom("")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" className="max-h-[92vh] max-w-[94vw] rounded-xl object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
          <button type="button" onClick={() => setZoom("")} aria-label={t("إغلاق", "Close")} className="absolute end-5 top-5 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition-colors hover:bg-white/30">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>,
        document.body
      )}
    </div>
  );
}
