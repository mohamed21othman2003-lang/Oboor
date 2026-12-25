"use client";

import { useState, useEffect, useRef } from "react";
import { validateName, validatePhone, validateEmail, stripDigits, digitsOnly, phoneInput, PHONE_MAX_LENGTH } from "@/lib/validate";
import CustomSelect, { type SelectOption } from "@/components/ui/Select";
import { getAssessments, getQuestionsFor, getAnswerOptions, type Assessment } from "@/lib/assessmentData";
import { pick, type Locale } from "@/i18n/config";
import { waUrl } from "@/lib/site";
import { sendGAEvent } from "@next/third-parties/google";
import { CMS_ICONS } from "@/lib/cms/icons";
import { labeler, lister, type Labels, type LabelLists } from "@/lib/labels";

// مناطق الفروع (احتياطي لو قائمة الفروع بدون تجميع بالمنطقة)
const REGIONS = ["الرياض", "مكة المكرمة", "المدينة المنورة", "الشرقية", "القصيم", "عسير", "جازان", "الجوف"];
const REGIONS_EN = ["Riyadh", "Makkah", "Madinah", "Eastern Province", "Qassim", "Asir", "Jazan", "Al-Jouf"];

export default function AssessmentWizard({
  locale,
  assessments,
  questions,
  prelimQuestions,
  answerOptions,
  whatsapp,
  branchOptions,
  branchWhatsapp,
  labels,
  lists,
}: {
  locale: Locale;
  assessments?: Assessment[];
  questions?: Record<string, string[]>;
  prelimQuestions?: string[];
  answerOptions?: string[];
  whatsapp?: string;
  branchOptions?: (string | SelectOption)[];
  branchWhatsapp?: Record<string, string>;
  labels?: Labels;
  lists?: LabelLists;
}) {
  // نصوص المعالج والنتيجة من اللوحة (صفحة «التقييم») مع النص الافتراضي
  const W = labeler(labels, locale === "en");
  const WL = lister(lists, locale === "en");
  const whatsappHref = whatsapp || waUrl();
  const STEPS = [
    W("wizard.step_choose", "اختر التقييم المناسب", "Choose the Assessment"),
    W("wizard.step_answer", "اجب الأسئلة", "Answer Questions"),
    W("wizard.step_details", "اضف البيانات", "Add Details"),
    W("wizard.step_result", "النتيجة", "Result"),
  ];
  // نستخدم بيانات الـ CMS الممرّرة كـ props، ونرجع للبيانات الثابتة لو مش متوفّرة
  const ASSESSMENTS = assessments ?? getAssessments(locale);
  const ANSWER_OPTIONS = answerOptions?.length ? answerOptions : getAnswerOptions(locale);

  const [step, setStep] = useState(0);
  // «المنطقة» بجوار «الفرع»: اختيار المنطقة يصفّي قائمة الفروع
  const [region, setRegion] = useState("");
  const [branch, setBranch] = useState("");
  const branchOpts: SelectOption[] = (branchOptions ?? []).map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  const grouped = branchOpts.some((o) => o.group);
  const regionList = grouped ? [...new Set(branchOpts.map((o) => o.group || "").filter(Boolean))] : (locale === "en" ? REGIONS_EN : REGIONS);
  const regionBranches = grouped && region ? branchOpts.filter((o) => o.group === region) : branchOpts;
  const pickRegion = (r: string) => { setRegion(r); if (grouped && branch && !branchOpts.some((o) => o.value === branch && o.group === r)) setBranch(""); };
  const pickBranch = (b: string) => { setBranch(b); const g = branchOpts.find((o) => o.value === b)?.group; if (g && !region) setRegion(g); };
  const rootRef = useRef<HTMLDivElement>(null);
  // عند الانتقال بين خطوات المعالج (خصوصاً عرض النتيجة) مرّر لأعلى المعالج
  useEffect(() => { if (step > 0) rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [step]);
  const [active, setActive] = useState<Assessment | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  // بعد الإرسال: الرقم المرجعي + رمز المشاركة (لتسجيل «تمت المشاركة» في لوحة التحكم)
  const [refNo, setRefNo] = useState("");
  const [shareToken, setShareToken] = useState("");
  const [shared, setShared] = useState(false);
  const [sub, setSub] = useState<{ parentName: string; phone: string; childName: string; age: string } | null>(null);

  // أسئلة التقييم المختار (تختلف حسب نوع التقييم)
  const PRELIM_QUESTIONS = active ? (questions?.[active.slug] ?? (prelimQuestions?.length ? prelimQuestions : getQuestionsFor(active.slug, locale))) : [];

  const start = (a: Assessment) => { setActive(a); setAnswers({}); setStep(1); sendGAEvent("event", "assessment_start", { assessment_type: a.slug }); };
  const reset = () => { setStep(0); setActive(null); setAnswers({}); setRefNo(""); setShareToken(""); setShared(false); setSub(null); setRegion(""); setBranch(""); };

  function submitData(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parentName = String(fd.get("parentName") || "");
    const phone = String(fd.get("phone") || "");
    const email = String(fd.get("email") || "");
    const childName = String(fd.get("childName") || "");
    const age = String(fd.get("age") || "");
    const gender = String(fd.get("gender") || "");
    // كل الحقول إجبارية — نتحقق منها بالترتيب ونعرض أول خطأ
    const nameErr = validateName(parentName, locale);
    if (nameErr) { setError(nameErr); return; }
    const phoneErr = validatePhone(phone, locale);
    if (phoneErr) { setError(phoneErr); return; }
    const emailErr = validateEmail(email, locale);
    if (emailErr) { setError(emailErr); return; }
    if (!childName.trim()) { setError(W("wizard_messages.childName_required", "الرجاء إدخال اسم الطفل.", "Please enter the child's name.")); return; }
    if (!age.trim()) { setError(W("wizard_messages.age_required", "الرجاء إدخال عمر الطفل.", "Please enter the child's age.")); return; }
    if (!gender.trim()) { setError(W("wizard_messages.gender_required", "الرجاء اختيار الجنس.", "Please select the gender.")); return; }
    if (!region.trim()) { setError(W("wizard_messages.region_required", "الرجاء اختيار المنطقة.", "Please select the region.")); return; }
    if (!branch.trim()) { setError(W("wizard_messages.branch_required", "الرجاء اختيار الفرع.", "Please choose a branch.")); return; }
    setError("");
    const payload = {
      assessment: active?.title,
      assessmentSlug: active?.slug,
      level,
      score,
      answers: PRELIM_QUESTIONS.map((q, i) => ({ q, a: answers[i] })),
      parentName,
      phone,
      email,
      childName,
      age,
      gender,
      city: region,
      branch,
    };
    sendGAEvent("event", "assessment_complete", { assessment_type: active?.slug });
    setSub({ parentName, phone, childName, age });
    setStep(3); // النتيجة تظهر فورًا
    fetch("/api/assessment", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      .then((r) => r.json())
      .then((d) => { if (d?.ok) { setRefNo(String(d.ref || "")); setShareToken(String(d.shareToken || "")); } })
      .catch(() => {});
  }
  const answeredAll = PRELIM_QUESTIONS.length > 0 && PRELIM_QUESTIONS.every((_, i) => answers[i]);

  // مستوى الحالة محسوب من الإجابات: نعم=0، أحياناً=1، لا=2 (كلما زادت النقاط زادت الحاجة للمتابعة)
  const score = PRELIM_QUESTIONS.reduce((s, _, i) => s + Math.max(0, ANSWER_OPTIONS.indexOf(answers[i])), 0);
  const level = score >= 6 ? "high" : score >= 3 ? "medium" : "low";
  const levelMeta = {
    high: { label: W("wizard_result.level_high", "مرتفع", "High"), cls: "text-danger", desc: W("wizard_result.level_high.text", "بناءً على إجاباتك، يحتاج طفلك إلى متابعة تخصصية عاجلة. التدخل المبكر في هذه المرحلة له أثرٌ كبيرٌ جداً على مستقبله.", "Based on your answers, your child needs prompt specialized follow-up. Early intervention at this stage has a major impact on their future.") },
    medium: { label: W("wizard_result.level_medium", "متوسط", "Medium"), cls: "text-amber-600", desc: W("wizard_result.level_medium.text", "بناءً على إجاباتك، يُنصح بإجراء تقييمٍ تخصصي للاطمئنان ووضع خطةٍ داعمةٍ مناسبة لطفلك.", "Based on your answers, a specialized assessment is recommended to be sure and to set a suitable support plan for your child.") },
    low: { label: W("wizard_result.level_low", "منخفض", "Low"), cls: "text-brand-dark", desc: W("wizard_result.level_low.text", "نتائج طفلك مطمئنة في معظم المحاور. ننصح بالمتابعة الدورية والتواصل معنا عند ملاحظة أي تغيّر.", "Your child's results are reassuring across most areas. We recommend periodic follow-up and reaching out if you notice any change.") },
  }[level];

  return (
    <div ref={rootRef} className="mx-auto max-w-4xl scroll-mt-24 rounded-3xl border border-line bg-white p-6 shadow-lg sm:p-8">
      {/* Step indicator */}
      <div className="mb-8 flex items-center">
        {STEPS.map((s, i) => (
          <div key={s} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <span className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition-colors ${i <= step ? "bg-brand text-white" : "bg-surface text-ink-soft"}`}>
                {i < step ? <CheckIcon /> : i + 1}
              </span>
              <span className={`hidden text-[11px] font-semibold sm:block ${i <= step ? "text-brand-dark" : "text-ink-soft"}`}>{s}</span>
            </div>
            {i < STEPS.length - 1 && <span className={`mx-2 h-0.5 flex-1 rounded ${i < step ? "bg-brand" : "bg-line"}`} />}
          </div>
        ))}
      </div>

      {/* Step 0: choose */}
      {step === 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ASSESSMENTS.map((a) => (
            <div key={a.slug} className="flex flex-col rounded-2xl border border-line bg-white p-5 text-start transition-shadow hover:shadow-md">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand">{ICONS[a.icon] ?? CMS_ICONS[a.icon] ?? ICONS.chat}</span>
              <h3 className="mt-3 text-base font-bold text-ink">{a.title}</h3>
              <p className="mt-1 flex-1 text-xs leading-6 text-ink-muted">{a.desc}</p>
              <div className="mt-3 grid grid-cols-3 gap-1 border-t border-line pt-3 text-center">
                <Meta icon={<ClockIcon />} label={W("wizard.card_duration", "المدة", "Duration")} value={a.duration} />
                <Meta icon={<QIcon />} label={W("wizard.card_questions", "الأسئلة", "Questions")} value={a.questions} />
                <Meta icon={<AgeIcon />} label={W("wizard.card_age", "الفئة", "Age")} value={a.ageRange} />
              </div>
              <button onClick={() => start(a)} className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark">
                {W("wizard.start", "ابدأ التقييم", "Start Assessment")}
                <ChevL />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Step 1: questions */}
      {step === 1 && active && (
        <div>
          <div className="mb-5 flex items-center justify-between">
            <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand-dark">{active.title}</span>
            <h3 className="text-lg font-extrabold text-ink">{W("wizard.questions_heading", "أسئلة تمهيدية", "Preliminary Questions")}</h3>
          </div>
          <div className="space-y-4">
            {PRELIM_QUESTIONS.map((q, i) => (
              <div key={i} className="rounded-2xl border border-line bg-surface/40 p-4 text-start">
                <p className="mb-3 text-sm font-semibold text-ink">{i + 1}. {q}</p>
                <div className="flex flex-wrap justify-start gap-2">
                  {ANSWER_OPTIONS.map((o) => (
                    <button
                      key={o}
                      onClick={() => setAnswers((p) => ({ ...p, [i]: o }))}
                      className={`rounded-xl border px-5 py-2 text-sm font-medium transition-colors ${answers[i] === o ? "border-brand bg-brand text-white" : "border-line bg-white text-ink-muted hover:border-brand/50"}`}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between gap-3">
            <button onClick={() => setStep(2)} disabled={!answeredAll} className="rounded-xl bg-brand px-8 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-line disabled:text-ink-soft">{W("wizard.next", "التالي", "Next")}</button>
            <button onClick={() => setStep(0)} className="rounded-xl border border-line px-6 py-2.5 text-sm font-semibold text-ink-muted transition-colors hover:bg-surface">{W("wizard.back", "السابق", "Back")}</button>
          </div>
        </div>
      )}

      {/* Step 2: data */}
      {step === 2 && (
        <form onSubmit={submitData} className="mx-auto max-w-2xl">
          <div className="mb-6 text-center">
            <h3 className="text-lg font-extrabold text-ink">{W("wizard_form.intro", "بيانات الطفل وولي الأمر", "Child & Parent Details")}</h3>
            <p className="mt-1 text-sm text-ink-muted">{W("wizard_form.intro.text", "نحتاج بعض المعلومات لعرض النتيجة الأولية والتواصل معكم عند الحاجة.", "We need a few details to show the preliminary result and contact you when needed.")}</p>
          </div>
          <div className="space-y-6">
            {/* 1) بيانات ولي الأمر */}
            <fieldset>
              <SectionTitle title={W("wizard_form.parent_section", "بيانات ولي الأمر", "Parent Details")} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field name="parentName" label={W("wizard_form.parentName", "اسم ولي الأمر", "Parent's Name")} required placeholder={W("wizard_form.parentName.text", "الاسم الكامل", "Full name")} filter="name" />
                <Field name="phone" label={W("wizard_form.phone", "رقم الجوال", "Mobile Number")} required type="tel" placeholder="05XXXXXXXX" filter="phone" />
                <div className="sm:col-span-2">
                  <Field name="email" label={W("wizard_form.email", "البريد الإلكتروني", "Email")} required type="email" placeholder="name@example.com" />
                </div>
              </div>
            </fieldset>

            {/* 2) بيانات الطفل */}
            <fieldset>
              <SectionTitle title={W("wizard_form.child_section", "بيانات الطفل", "Child Details")} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Field name="childName" label={W("wizard_form.childName", "اسم الطفل", "Child's Name")} required placeholder={W("wizard_form.childName.text", "اسم الطفل", "Child's name")} filter="name" />
                <Field name="age" label={W("wizard_form.age", "العمر (بالسنوات)", "Age (years)")} required placeholder={W("wizard_form.age.text", "مثال: 6", "Example: 6")} filter="digits" />
                <Select name="gender" label={W("wizard_form.gender", "الجنس", "Gender")} required placeholder={W("wizard_form.gender.text", "اختر الجنس", "Select gender")} options={WL("wizard_form.gender", ["ذكر", "أنثى"], ["Male", "Female"])} />
              </div>
            </fieldset>

            {/* 3) الفرع الأقرب: المنطقة ثم الفرع (القائمة تُصفّى حسب المنطقة) */}
            <fieldset>
              <SectionTitle title={W("wizard_form.branch_section", "الفرع الأقرب لك", "Your Nearest Branch")} note={W("wizard_form.branch_section.text", "لحجز موعد التقييم المتخصص", "to book your specialized assessment")} />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-start text-sm font-semibold text-ink">{W("wizard_form.region", "المنطقة", "Region")} <span className="text-danger">*</span></label>
                  <div className="mt-1.5">
                    <CustomSelect
                      value={region}
                      onChange={pickRegion}
                      placeholder={W("wizard_form.region.text", "اختر المنطقة", "Select region")}
                      options={regionList.map((r) => ({ value: r, label: r }))}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-start text-sm font-semibold text-ink">{W("wizard_form.branch", "الفرع", "Branch")} <span className="text-danger">*</span></label>
                  <div className="mt-1.5">
                    <CustomSelect
                      value={branch}
                      onChange={pickBranch}
                      placeholder={W("wizard_form.branch.text", "اختر الفرع…", "Select branch…")}
                      options={regionBranches}
                      searchable={regionBranches.length > 8}
                      searchPlaceholder={pick(locale, "ابحث عن فرع…", "Search branches…")}
                    />
                  </div>
                  {grouped && region && <p className="mt-1.5 text-start text-xs text-brand-dark">{W("wizard_form.region_hint", "تظهر فروع منطقة {region} فقط", "Showing {region} branches only", { region })}</p>}
                </div>
              </div>
            </fieldset>
          </div>
          {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-center text-sm font-medium text-red-600">{error}</p>}
          <div className="mt-6 flex items-center justify-between gap-3">
            <button type="submit" className="rounded-xl bg-brand px-8 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark">{W("wizard_form.submit", "عرض النتيجة", "View Result")}</button>
            <button type="button" onClick={() => setStep(1)} className="rounded-xl border border-line px-6 py-2.5 text-sm font-semibold text-ink-muted transition-colors hover:bg-surface">{W("wizard.back", "السابق", "Back")}</button>
          </div>
        </form>
      )}

      {/* Step 3: result */}
      {step === 3 && (
        <div className="mx-auto max-w-2xl py-2">
          <div className="text-center">
            <h3 className="text-xl font-extrabold text-ink sm:text-2xl">{W("wizard_result.heading", "تم إعداد تقييمك الأولي", "Your preliminary assessment is ready")}</h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">{W("wizard_result.heading.text", "شكراً لثقتك بنا، إليك نتيجة التقييم الأولي.", "Thank you for your trust — here is your preliminary result.")}</p>
          </div>

          {/* Result summary */}
          <div className="mt-6 grid grid-cols-2 gap-4 rounded-2xl border border-line bg-surface/50 p-5 text-center">
            <div>
              <p className="text-xs text-ink-soft">{W("wizard_result.area_label", "المجالات المُقيّمة", "Assessed Area")}</p>
              <p className="mt-1 text-base font-extrabold text-brand-dark">{active?.title}</p>
            </div>
            <div className="border-s border-line">
              <p className="text-xs text-ink-soft">{W("wizard_result.level_label", "مستوى الحالة", "Severity Level")}</p>
              <p className={`mt-1 flex items-center justify-center gap-1.5 text-base font-extrabold ${levelMeta.cls}`}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 3 14h7l-1 8 10-12h-7z" /></svg>
                {levelMeta.label}
              </p>
            </div>
          </div>

          <p className="mt-5 text-center text-sm leading-7 text-ink-muted">{levelMeta.desc}</p>

          {/* Disclaimer */}
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-brand/20 bg-brand/5 p-4 text-start">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 shrink-0 text-brand"><circle cx="12" cy="12" r="10" /><path d="M12 8h.01M11 12h1v4h1" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <p className="text-xs leading-6 text-ink-muted">
              <span className="font-bold text-ink">{W("wizard_result.notice", "تنبيه مهم:", "Important:")}</span>{" "}
              {W("wizard_result.notice.text", "هذه النتيجة أولية ولا تُعدّ تشخيصاً نهائياً، ويُنصح بالتقييم المتخصص عند الحاجة. بياناتك محمية وسرية تماماً.", "This is a preliminary result and not a final diagnosis; a specialized assessment is recommended when needed. Your data is fully protected and confidential.")}
            </p>
          </div>

          {/* مشاركة النتيجة مع الفرع المختار لحجز موعد التقييم (طلب خدمة العملاء) */}
          {(() => {
            const branchNum = branchWhatsapp?.[branch] || "";
            const fallbackNum = whatsappHref.replace(/\D/g, "").replace(/^0+/, "") || "966920003452";
            const num = branchNum || fallbackNum;
            const lines = locale === "en"
              ? [
                  W("wizard_whatsapp.greeting", "", "Hello, I would like to book a specialized assessment appointment."),
                  refNo && `Result reference: ${refNo}`,
                  `Assessment: ${active?.title ?? ""}`,
                  `Level: ${levelMeta.label}`,
                  sub?.childName && `Child: ${sub.childName}${sub.age ? ` (${sub.age} years)` : ""}`,
                  sub?.parentName && `Parent: ${sub.parentName}${sub.phone ? ` — ${sub.phone}` : ""}`,
                  branch && `Branch: ${branch}`,
                ]
              : [
                  W("wizard_whatsapp.greeting", "السلام عليكم، أرغب في حجز موعد تقييم متخصص.", ""),
                  refNo && `الرقم المرجعي للنتيجة: ${refNo}`,
                  `نوع التقييم: ${active?.title ?? ""}`,
                  `مستوى الحالة: ${levelMeta.label}`,
                  sub?.childName && `اسم الطفل: ${sub.childName}${sub.age ? ` (${sub.age} سنوات)` : ""}`,
                  sub?.parentName && `ولي الأمر: ${sub.parentName}${sub.phone ? ` — ${sub.phone}` : ""}`,
                  branch && `الفرع: ${branch}`,
                ];
            const href = `https://wa.me/${num}?text=${encodeURIComponent(lines.filter(Boolean).join("\n"))}`;
            const markShared = () => {
              setShared(true);
              sendGAEvent("event", "assessment_share", { target: branchNum ? "branch" : "unified" });
              if (shareToken) {
                fetch("/api/assessment/shared", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: shareToken, target: branchNum ? "branch" : "unified" }) }).catch(() => {});
              }
            };
            return (
              <div className="mt-6 rounded-2xl border border-[#25D366]/30 bg-[#25D366]/5 p-5 text-center">
                <p className="text-base font-extrabold text-ink">{W("wizard_result.book", "احجز موعد التقييم المتخصص", "Book your specialized assessment")}</p>
                <p className="mx-auto mt-1.5 max-w-md text-sm leading-7 text-ink-muted">
                  {branchNum
                    ? W("wizard_result.share_branch", "شارك هذه النتيجة مع {branch} عبر واتساب، وسيتواصل معك الفرع لتأكيد موعد التقييم.", "Share this result with {branch} on WhatsApp, and the branch will contact you to confirm your assessment appointment.", { branch })
                    : W("wizard_result.share_unified", "شارك هذه النتيجة مع فريق خدمة العملاء عبر واتساب، وسيتواصلون معك لتأكيد موعد التقييم.", "Share this result with our customer service team on WhatsApp, and they will contact you to confirm your assessment appointment.")}
                </p>
                {refNo && <p className="mt-2 text-xs text-ink-soft">{W("wizard_result.ref_label", "الرقم المرجعي للنتيجة:", "Result reference:")} <span dir="ltr" className="font-mono font-bold text-brand-dark">{refNo}</span></p>}
                <a href={href} target="_blank" rel="noopener noreferrer" onClick={markShared} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-6 py-3 text-sm font-bold text-white transition-opacity hover:opacity-90">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.5 15.3L2 22l4.8-1.5A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-1.7-.1-.4-.1-.9-.3-1.6-.6-2.7-1.2-4.5-4-4.6-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 .9-2.2c.2-.2.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.1.1.3 0 .5l-.4.5-.3.3c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.6-.1l.7-.9c.2-.2.4-.2.6-.1l1.8.9c.2.1.4.2.5.3.1.2.1.7-.1 1.1z" /></svg>
                  {shared ? W("wizard_result.shared_btn", "تمت المشاركة — مشاركة مرة أخرى", "Shared — share again") : W("wizard_result.share_btn", "شارك النتيجة عبر واتساب", "Share the result on WhatsApp")}
                </a>
              </div>
            );
          })()}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <a href="/admission" className="rounded-xl border border-brand px-6 py-3 text-sm font-semibold text-brand transition-colors hover:bg-brand hover:text-white">{W("wizard_result.apply_btn", "طلب التحاق", "Apply Now")}</a>
            <button onClick={reset} className="rounded-xl border border-line px-6 py-3 text-sm font-semibold text-ink-muted transition-colors hover:bg-surface">{W("wizard_result.new_btn", "تقييم جديد", "New Assessment")}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Meta({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="text-brand">{icon}</span>
      <span className="text-[10px] text-ink-soft">{label}</span>
      <span className="text-[10px] font-bold text-ink">{value}</span>
    </div>
  );
}

function SectionTitle({ title, note }: { title: string; note?: string }) {
  return (
    <legend className="mb-3 flex w-full items-center gap-3 text-start">
      <span className="text-sm font-extrabold text-ink">{title}</span>
      {note && <span className="text-xs text-ink-soft">— {note}</span>}
      <span className="h-px flex-1 bg-line" aria-hidden="true" />
    </legend>
  );
}

function Field({ label, name, required, type = "text", placeholder, filter }: { label: string; name: string; required?: boolean; type?: string; placeholder?: string; filter?: "name" | "phone" | "digits" }) {
  return (
    <div>
      <label className="block text-start text-sm font-semibold text-ink">{label} {required && <span className="text-danger">*</span>}</label>
      <input name={name} type={type} required={required} placeholder={placeholder} inputMode={filter === "phone" || filter === "digits" ? "numeric" : undefined} maxLength={filter === "phone" ? PHONE_MAX_LENGTH : undefined} onInput={filter ? (e) => { e.currentTarget.value = filter === "name" ? stripDigits(e.currentTarget.value) : filter === "phone" ? phoneInput(e.currentTarget.value) : digitsOnly(e.currentTarget.value); } : undefined} className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-start text-sm text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-brand/30" />
    </div>
  );
}

function Select({ label, name, placeholder, options, required }: { label: string; name: string; placeholder: string; options: string[]; required?: boolean }) {
  return (
    <div>
      <label className="block text-start text-sm font-semibold text-ink">{label} {required && <span className="text-danger">*</span>}</label>
      <div className="mt-1.5">
        <CustomSelect name={name} placeholder={placeholder} options={options} />
      </div>
    </div>
  );
}

/* Icons */
const ICONS: Record<string, React.ReactNode> = {
  chat: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>,
  bolt: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2 3 14h7l-1 8 10-12h-7z" /></svg>,
  puzzle: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 11h-2a2 2 0 1 0-4 0H9a2 2 0 1 0 0 4v2a2 2 0 1 1 0 4h6a2 2 0 0 0 2-2 2 2 0 1 1 0-4z" /></svg>,
  book: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></svg>,
  users: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>,
  sensory: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></svg>,
};
function CheckIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>; }
function ChevL() { return <svg className="dir-flip" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M15 18l-6-6 6-6" /></svg>; }
function ClockIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" strokeLinecap="round" /></svg>; }
function QIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" /><path d="M12 17h.01" /></svg>; }
function AgeIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="7" r="4" /><path d="M5 21v-1a7 7 0 0 1 14 0v1" /></svg>; }
