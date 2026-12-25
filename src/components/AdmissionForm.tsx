"use client";

import { useState, useEffect, useRef } from "react";
import { pick, type Locale } from "@/i18n/config";
import { validateName, validatePhone, validateRequired, validateEmail, stripDigits, digitsOnly, phoneInput, PHONE_MAX_LENGTH } from "@/lib/validate";
import CustomSelect, { type SelectOption } from "@/components/ui/Select";
import LimitedTextarea from "@/components/ui/LimitedTextarea";
import { caseOptions } from "@/lib/caseTypes";
import { sendGAEvent } from "@next/third-parties/google";
import RefNumber from "@/components/ui/RefNumber";
import { labeler, lister, type Labels, type LabelLists } from "@/lib/labels";

const CITIES = ["الرياض", "مكة المكرمة", "المدينة المنورة", "الشرقية", "القصيم", "عسير", "جازان", "الجوف"];
const CITIES_EN = ["Riyadh", "Makkah", "Madinah", "Eastern Province", "Qassim", "Asir", "Jazan", "Al-Jouf"];
const BRANCHES = ["فرع النرجس", "فرع العليا", "فرع الروضة", "فرع جدة", "فرع الشرقية", "فرع مكة"];
const BRANCHES_EN = ["Al-Narjis Branch", "Al-Olaya Branch", "Al-Rawdah Branch", "Jeddah Branch", "Eastern Branch", "Makkah Branch"];
// «كيف تعرّفت على عبور؟» — قائمة اختيارات (طلب خدمة العملاء)
const HEARD_FROM: [string, string][] = [
  ["سناب شات", "Snapchat"],
  ["إنستغرام", "Instagram"],
  ["إكس (تويتر)", "X (Twitter)"],
  ["تيك توك", "TikTok"],
  ["البحث في جوجل", "Google search"],
  ["صديق أو أحد الأقارب", "A friend or relative"],
  ["توصية طبيب أو مستشفى", "Doctor or hospital referral"],
  ["مستفيد حالي في عبور", "A current Oboor beneficiary"],
  ["لوحات إعلانية", "Billboards"],
  ["أخرى", "Other"],
];
// رقم الهوية/الإقامة: 10 أرقام تبدأ بـ 1 أو 2
const validNationalId = (v: string) => /^[12]\d{9}$/.test(v);

export default function AdmissionForm({ locale, branchOptions, serviceOptions, labels, lists }: { locale: Locale; branchOptions?: (string | SelectOption)[]; serviceOptions?: SelectOption[]; labels?: Labels; lists?: LabelLists }) {
  // نصوص وقوائم النموذج من اللوحة (صفحة «طلب التحاق» ← أقسام/حقول/رسائل النموذج) مع النص الافتراضي
  const en = locale === "en";
  const L = labeler(labels, en);
  const LL = lister(lists, en);
  const F = (k: string, ar: string, eng: string) => L(`form_fields.${k}`, ar, eng);
  const P = (k: string, ar: string, eng: string) => L(`form_fields.${k}.text`, ar, eng);
  const M = (k: string, ar: string, eng: string) => L(`form_messages.${k}`, ar, eng);
  const S = (k: string, ar: string, eng: string) => L(`form_sections.${k}`, ar, eng);
  const [sent, setSent] = useState(false);
  const [refNo, setRefNo] = useState("");
  const [loading, setLoading] = useState(false);
  // أخطاء لكل حقل (تظهر فوق الحقل نفسه) + خطأ عام للإرسال (شبكة)
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [caseType, setCaseType] = useState(""); // لإظهار حقل «حدّد» عند اختيار «أخرى»
  const [city, setCity] = useState(""); // لإظهار حقل كتابة المدينة عند اختيار «أخرى»
  const successRef = useRef<HTMLDivElement>(null);
  // بعد الإرسال بنجاح: مرّر الصفحة لرسالة التأكيد (النماذج طويلة والمستخدم يكون في الأسفل)
  useEffect(() => { if (sent) successRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [sent]);
  const cities = LL("form_fields.city", CITIES, CITIES_EN);
  const branches = locale === "en" ? BRANCHES_EN : BRANCHES;
  // الفروع من الـCMS (تُمرَّر من الصفحة) مع fallback للقائمة الثابتة
  const branchList = branchOptions?.length ? branchOptions : branches;
  const cases = [...LL("form_fields.caseType", caseOptions(false).slice(0, -1), caseOptions(true).slice(0, -1)), pick(locale, "أخرى", "Other")];
  const otherCase = pick(locale, "أخرى", "Other");
  const otherCity = pick(locale, "أخرى", "Other");
  const cityOptions = [...cities, otherCity];
  const hasServices = !!serviceOptions?.length;
  const heardOptions = LL("form_fields.heardFrom", HEARD_FROM.map(([ar]) => ar), HEARD_FROM.map(([, e]) => e));
  const genderOptions = LL("form_fields.gender", ["ذكر", "أنثى"], ["Male", "Female"]);
  const yesNo = LL("form_fields.prevSessions", ["نعم", "لا"], ["Yes", "No"]);

  // مسح خطأ حقل بمجرّد أن يبدأ المستخدم تعديله
  const clearError = (name: string) =>
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const g = (k: string) => String(fd.get(k) || "");

    // التحقق بالترتيب البصري للحقول حتى يكون «أول خطأ» هو الأعلى في الصفحة
    const checks: [string, string][] = [
      ["childName", validateName(g("childName"), locale)],
      ["childAge", validateRequired(g("childAge"), locale)],
      ["gender", validateRequired(g("gender"), locale)],
      ["nationalId", !g("nationalId") ? validateRequired("", locale) : validNationalId(g("nationalId")) ? "" : M("nationalId_invalid", "رقم الهوية يتكون من 10 أرقام ويبدأ بـ 1 أو 2.", "The ID number is 10 digits starting with 1 or 2.")],
      ["city", validateRequired(g("city"), locale)],
      ["service", hasServices ? validateRequired(g("service"), locale) : ""],
      ["branch", validateRequired(g("branch"), locale)],
      ["heardFrom", validateRequired(g("heardFrom"), locale)],
      ["parentName", validateName(g("parentName"), locale)],
      ["phone", validatePhone(g("phone"), locale)],
      ["email", validateEmail(g("email"), locale)],
    ];

    const nextErrors: Record<string, string> = {};
    for (const [field, msg] of checks) if (msg) nextErrors[field] = msg;

    // عند اختيار «أخرى» يجب تحديد نوع الحالة، ونرسلها بدل كلمة «أخرى»
    if (g("caseType") === otherCase) {
      const other = g("caseTypeOther").trim();
      if (!other) nextErrors.caseTypeOther = M("caseOther_required", "الرجاء تحديد نوع الحالة أو الصعوبة.", "Please specify the condition or difficulty.");
      else fd.set("caseType", other);
    }

    // عند اختيار «أخرى» للمدينة يجب كتابتها، ونرسلها بدل كلمة «أخرى»
    if (g("city") === otherCity) {
      const other = g("cityOther").trim();
      if (!other) nextErrors.cityOther = M("cityOther_required", "الرجاء كتابة اسم المدينة.", "Please type your city.");
      else fd.set("city", other);
    }

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      setFormError("");
      // سكرول + تركيز على أول حقل فيه خطأ ليلاحظه المستخدم
      const order = [...checks.map(([f]) => f), "cityOther", "caseTypeOther"];
      const first = order.find((f) => nextErrors[f]);
      if (first) {
        const el = document.getElementById(first);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => el?.focus({ preventScroll: true }), 350);
      }
      return;
    }

    setErrors({});
    setLoading(true);
    setFormError("");
    try {
      const res = await fetch("/api/admission", { method: "POST", body: fd });
      const data = await res.json();
      if (data?.duplicate) { setFormError(M("duplicate", "تم إرسال هذا الطلب مسبقاً بالفعل.", "This request has already been submitted.")); return; }
      if (res.status === 400 && data?.error) { setFormError(String(data.error)); return; }
      if (!res.ok || !data.ok) throw new Error(data.error || "");
      sendGAEvent("event", "generate_lead", { form_type: "admission" });
      setRefNo(String(data.ref || ""));
      setSent(true);
    } catch {
      setFormError(M("error", "حدث خطأ، حاول مرة أخرى.", "Something went wrong, please try again."));
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div ref={successRef} className="mx-auto max-w-2xl scroll-mt-28 rounded-3xl border border-brand/20 bg-white p-10 text-center shadow-sm">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand/10 text-brand">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
        </span>
        <h3 className="mt-4 text-xl font-extrabold text-ink">{M("success", "تم استلام طلب الالتحاق بنجاح", "Your application has been received successfully")}</h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-ink-muted">{L("form_messages.success.text", "شكراً لك. سيتواصل معك أحد ممثلينا في أقرب وقت ممكن لاستكمال إجراءات تسجيل طفلك.", "Thank you. One of our representatives will contact you as soon as possible to complete your child's registration.")}</p>
        <RefNumber value={refNo} locale={locale} />
        <br />
        <button onClick={() => setSent(false)} className="mt-6 rounded-xl border border-line px-6 py-2.5 text-sm font-semibold text-ink-muted transition-colors hover:bg-surface">{M("again", "طلب جديد", "New Request")}</button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mx-auto max-w-4xl rounded-3xl border border-line bg-white p-6 shadow-lg sm:p-8">
      <div className="mb-8 text-center">
        <h2 className="text-2xl font-extrabold text-ink">{S("intro", "ابدأ التسجيل", "Start Registration")}</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-ink-muted">{L("form_sections.intro.text", "املأ النموذج أدناه لطلب التحاق طفلك بأحد مراكزنا وسيتواصل معك أحد ممثلينا في أقرب وقت ممكن.", "Fill out the form below to apply for your child's enrollment at one of our branches, and one of our representatives will contact you as soon as possible.")}</p>
      </div>

      {/* بيانات الطفل */}
      <Section title={S("child", "بيانات الطفل", "Child's Information")}>
        <Field name="childName" label={F("childName", "اسم الطفل", "Child's Name")} required placeholder={P("childName", "أدخل اسم طفلك", "Enter your child's name")} error={errors.childName} onClear={clearError} filter="name" />
        <Field name="childAge" label={F("childAge", "العمر (بالسنوات)", "Age (years)")} required placeholder={P("childAge", "مثال: 4", "Example: 4")} error={errors.childAge} onClear={clearError} filter="digits" />
        <Select name="gender" label={F("gender", "الجنس", "Gender")} required options={genderOptions} locale={locale} error={errors.gender} onClear={clearError} />
        <Field name="nationalId" label={F("nationalId", "رقم الهوية / الإقامة (للطفل)", "Child's ID / Iqama Number")} required placeholder={P("nationalId", "10 أرقام", "10 digits")} error={errors.nationalId} onClear={clearError} filter="digits" maxLength={10} />
        <Field name="beneficiaryNo" label={F("beneficiaryNo", "رقم المستفيد (إن وُجد)", "Beneficiary Number (if any)")} placeholder={P("beneficiaryNo", "للمستفيدين الحاليين في عبور", "For current Oboor beneficiaries")} error={errors.beneficiaryNo} onClear={clearError} />
        <div>
          <Label>{F("city", "المدينة", "City")} <span className="text-danger">*</span></Label>
          <div className="mt-1.5">
            <CustomSelect
              name="city"
              options={cityOptions}
              placeholder={pick(locale, "اختر", "Select")}
              onChange={(v) => { setCity(v); clearError("city"); if (v !== otherCity) clearError("cityOther"); }}
            />
          </div>
          {city === otherCity && (
            <div className="mt-2">
              <input
                id="cityOther"
                name="cityOther"
                placeholder={P("city", "اكتب اسم مدينتك…", "Type your city…")}
                aria-invalid={!!errors.cityOther}
                onInput={() => clearError("cityOther")}
                className={`w-full rounded-xl border bg-white px-3 py-2.5 text-start text-sm text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 ${errors.cityOther ? "border-red-400 ring-2 ring-red-100 focus:ring-red-200" : "border-line focus:ring-brand/30"}`}
              />
              <FieldError name="cityOther" error={errors.cityOther} />
            </div>
          )}
          <FieldError name="city" error={errors.city} />
        </div>
      </Section>

      {/* الخدمة والفرع — لتسهيل فرز الطلبات وتحويلها للفرع */}
      <Section title={S("service", "الخدمة المطلوبة والفرع", "Requested Service & Branch")}>
        {hasServices && <Select name="service" label={F("service", "الخدمة المطلوبة", "Requested Service")} required options={serviceOptions!} locale={locale} error={errors.service} onClear={clearError} />}
        <Select name="branch" label={F("branch", "الفرع المطلوب", "Preferred Branch")} required options={branchList} locale={locale} error={errors.branch} onClear={clearError} />
        <Select name="heardFrom" label={F("heardFrom", "كيف تعرّفت على عبور؟", "How did you hear about Oboor?")} required options={heardOptions} locale={locale} error={errors.heardFrom} onClear={clearError} />
      </Section>

      {/* بيانات ولي الأمر */}
      <Section title={S("parent", "بيانات ولي الأمر", "Parent's Information")}>
        <Field name="parentName" label={F("parentName", "اسم ولي الأمر", "Parent's Name")} required placeholder={P("parentName", "الاسم الكامل", "Full name")} error={errors.parentName} onClear={clearError} filter="name" />
        <Field name="phone" label={F("phone", "رقم الجوال", "Mobile Number")} required type="tel" placeholder={P("phone", "ادخل رقم جوالك", "Enter your mobile number")} error={errors.phone} onClear={clearError} filter="phone" />
        <Field name="email" label={F("email", "البريد الإلكتروني", "Email")} required type="email" placeholder="example@gmail.com" error={errors.email} onClear={clearError} />
      </Section>

      {/* معلومات إضافية */}
      <Section title={S("extra", "معلومات إضافية", "Additional Information")}>
        <div>
          <Label>{F("caseType", "نوع الحالة أو الصعوبة", "Type of Condition or Difficulty")}</Label>
          <div className="mt-1.5">
            <CustomSelect
              name="caseType"
              options={cases}
              placeholder={pick(locale, "اختر", "Select")}
              onChange={(v) => { setCaseType(v); if (v !== otherCase) clearError("caseTypeOther"); }}
            />
          </div>
          {caseType === otherCase && (
            <div className="mt-2">
              <input
                id="caseTypeOther"
                name="caseTypeOther"
                placeholder={P("caseType", "حدّد نوع الحالة أو الصعوبة…", "Specify the condition or difficulty…")}
                aria-invalid={!!errors.caseTypeOther}
                onInput={() => clearError("caseTypeOther")}
                className={`w-full rounded-xl border bg-white px-3 py-2.5 text-start text-sm text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 ${errors.caseTypeOther ? "border-red-400 ring-2 ring-red-100 focus:ring-red-200" : "border-line focus:ring-brand/30"}`}
              />
              <FieldError name="caseTypeOther" error={errors.caseTypeOther} />
            </div>
          )}
        </div>
        <div className="sm:col-span-2 lg:col-span-1">
          <Label>{F("prevSessions", "هل سبق الحصول على جلسات تأهيل؟", "Has your child received rehabilitation sessions before?")}</Label>
          <div className="mt-1.5 flex gap-3">
            {yesNo.map((o) => (
              <label key={o} className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line py-2.5 text-sm font-medium text-ink-muted transition-colors has-[:checked]:border-brand has-[:checked]:bg-brand/5 has-[:checked]:text-brand-dark">
                <input type="radio" name="prev-sessions" value={o} className="accent-brand" />
                {o}
              </label>
            ))}
          </div>
        </div>
      </Section>

      <div className="mt-5">
        <Label>{F("notes", "ملاحظات إضافية", "Additional Notes")}</Label>
        <LimitedTextarea name="notes" rows={4} maxLength={500} placeholder={P("notes", "اكتب رسالتك هنا...", "Write your message here...")} className="mt-1.5 w-full resize-none rounded-xl border border-line bg-white px-3 py-2.5 text-start text-sm text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-brand/30" />
      </div>

      <button type="submit" disabled={loading} className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3.5 text-base font-bold text-white transition-colors hover:bg-brand-dark disabled:opacity-60">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" /></svg>
        {loading ? M("sending", "جارٍ الإرسال...", "Sending...") : F("submit", "أرسل طلب الالتحاق الآن", "Submit Enrollment Application Now")}
      </button>
      {formError && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-center text-sm font-medium text-red-600">{formError}</p>}
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h3 className="mb-4 flex items-center justify-start gap-2 text-start text-base font-bold text-ink">
        <span className="h-5 w-1 rounded-full bg-brand" />
        {title}
      </h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="block text-start text-sm font-semibold text-ink">{children}</label>;
}

// رسالة خطأ تظهر فوق الحقل (لا تحته)
function FieldError({ name, error }: { name: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={`${name}-error`} role="alert" className="mt-1 text-start text-xs font-medium text-red-600">
      {error}
    </p>
  );
}

function Field({ label, name, required, type = "text", placeholder, error, onClear, filter, maxLength }: { label: string; name: string; required?: boolean; type?: string; placeholder?: string; error?: string; onClear?: (name: string) => void; filter?: "name" | "phone" | "digits"; maxLength?: number }) {
  return (
    <div>
      <Label>{label} {required && <span className="text-danger">*</span>}</Label>
      <input
        id={name}
        name={name}
        type={type}
        required={required}
        placeholder={placeholder}
        maxLength={filter === "phone" ? PHONE_MAX_LENGTH : maxLength}
        dir={filter === "digits" && maxLength ? "ltr" : undefined}
        inputMode={filter === "phone" || filter === "digits" ? "numeric" : undefined}
        aria-invalid={!!error}
        aria-describedby={error ? `${name}-error` : undefined}
        onInput={(e) => {
          if (filter === "name") e.currentTarget.value = stripDigits(e.currentTarget.value);
          else if (filter === "phone") e.currentTarget.value = phoneInput(e.currentTarget.value);
          else if (filter === "digits") e.currentTarget.value = digitsOnly(e.currentTarget.value);
          onClear?.(name);
        }}
        className={`mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5 text-start text-sm text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 ${error ? "border-red-400 ring-2 ring-red-100 focus:ring-red-200" : "border-line focus:ring-brand/30"}`}
      />
      <FieldError name={name} error={error} />
    </div>
  );
}

function Select({ label, name, required, options, locale, error, onClear }: { label: string; name: string; required?: boolean; options: (string | SelectOption)[]; locale: Locale; error?: string; onClear?: (name: string) => void }) {
  return (
    <div>
      <Label>{label} {required && <span className="text-danger">*</span>}</Label>
      <div className="mt-1.5">
        <CustomSelect
          id={name}
          name={name}
          required={required}
          options={options}
          placeholder={pick(locale, "اختر", "Select")}
          invalid={!!error}
          onChange={() => onClear?.(name)}
        />
      </div>
      <FieldError name={name} error={error} />
    </div>
  );
}
