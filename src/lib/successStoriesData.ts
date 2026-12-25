// محتوى صفحة قصص النجاح — مطابق لديزاين Figma (node 64:7181)

import type { Locale } from "@/i18n/config";

export type SuccessStory = {
  slug: string;
  name: string;
  age: string; // مثال: "3 سنوات"
  image: string;
  category: string; // شارة الفئة أعلى الصورة
  durationLabel: string; // شارة المدة أسفل الصورة
  before: string; // قبل الالتحاق
  after: string; // بعد البرنامج
  quote: string;
  metaDuration: string; // مدة العلاج (أيقونة الساعة)
  metaAge: string; // أيقونة المجموعة
  author: string; // راوي القصة (أيقونة الشخص)
  // تفاصيل نافذة «عرض التفاصيل» — خاصة بكل قصة (اختيارية، fallback للقيم العامة)
  badge?: string; // الوسم أعلى النافذة
  program?: string; // اسم البرنامج
  journey?: string; // سرد رحلة العلاج
  results?: string[]; // أبرز النتائج
  rating?: number; // عدد النجوم في اقتباس ولي الأمر (0 = بدون نجوم) — من اللوحة
};

export const SUCCESS_STATS = [
  { value: "+1300", label: "جلسة تأهيل شهريًا" },
  { value: "96%", label: "نسبة التحسن المُسجّلة" },
  { value: "+500", label: "قصة نجاح موثّقة" },
];

export const SUCCESS_STATS_EN = [
  { value: "+1300", label: "rehabilitation sessions per month" },
  { value: "96%", label: "recorded improvement rate" },
  { value: "+500", label: "documented success stories" },
];

// تفاصيل إضافية تظهر في نافذة "عرض التفاصيل" (موحّدة لأن جميع القصص ضمن علاج النطق واللغة)
export const STORY_HIGHLIGHTS = {
  ar: {
    badge: "حياة جديدة وثقة",
    durationLabel: "المدة",
    ageLabel: "العمر",
    programLabel: "البرنامج",
    program: "علاج النطق واللغة",
    specialistTitle: "من الأخصائي",
    journeyTitle: "رحلة العلاج",
    journeyTemplate: (name: string) =>
      `التحق ${name} ببرنامج مكثّف لعلاج النطق واللغة، ركّزت جلساته على تحفيز النطق وبناء المفردات وتمارين التواصل، مع إشراك الأسرة في التطبيق المنزلي.`,
    resultsTitle: "أبرز النتائج",
    results: [
      "نطق واضح للحروف والكلمات",
      "تكوين جُمل كاملة ومترابطة",
      "تواصل اجتماعي بثقة في المواقف اليومية",
      "تحسّن ملحوظ في التفاعل داخل الفصل",
    ],
    storyTitle: "كلمة ولي الأمر",
  },
  en: {
    badge: "A new life & confidence",
    durationLabel: "Duration",
    ageLabel: "Age",
    programLabel: "Program",
    program: "Speech & Language Therapy",
    specialistTitle: "From the specialist",
    journeyTitle: "Treatment Journey",
    journeyTemplate: (name: string) =>
      `${name} joined an intensive Speech & Language Therapy program focused on stimulating speech, building vocabulary, and communication exercises, with the family involved in home practice.`,
    resultsTitle: "Key Results",
    results: [
      "Clear pronunciation of letters and words",
      "Building complete, coherent sentences",
      "Confident social communication in everyday situations",
      "Noticeable improvement in classroom interaction",
    ],
    storyTitle: "Parent's Words",
  },
} as const;

// الشكل الموحّد الذي تتوقعه واجهة عرض القصة (journeyTemplate دالة دائماً)
export type StoryHighlights = {
  badge: string;
  durationLabel: string;
  ageLabel: string;
  programLabel: string;
  program: string;
  specialistTitle: string;
  journeyTitle: string;
  journeyTemplate: (name: string) => string;
  resultsTitle: string;
  results: readonly string[];
  storyTitle: string;
};

export function getStoryHighlights(locale: Locale = "ar"): StoryHighlights {
  return locale === "en" ? STORY_HIGHLIGHTS.en : STORY_HIGHLIGHTS.ar;
}

// نسخة قابلة للتسلسل (journeyTemplate نص يحوي {name}) — تُمرَّر من السيرفر لمكوّن العميل.
export type StoryHighlightsData = Omit<StoryHighlights, "journeyTemplate"> & { journeyTemplate: string };

export function getStoryHighlightsData(locale: Locale = "ar"): StoryHighlightsData {
  const h = getStoryHighlights(locale);
  return { ...h, journeyTemplate: h.journeyTemplate("{name}") };
}

export function getSuccessStats(locale: Locale = "ar") {
  return locale === "en" ? SUCCESS_STATS_EN : SUCCESS_STATS;
}
