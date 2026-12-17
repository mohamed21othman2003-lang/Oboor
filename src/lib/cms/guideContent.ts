// محتوى دليل استخدام لوحة التحكّم (ثنائي اللغة). صفحة العرض: src/app/cms/guide/page.tsx
// كل خطوة قد تحمل لقطة شاشة تُحلّ حسب اللغة إلى /guide/<lang>/<area>/<name>.png

export type GuideShot = { area: "cms" | "site"; name: string; caption_ar?: string; caption_en?: string };
// النصّ يدعم روابط بصيغة ماركداون: [النص الظاهر](الرابط) — تُحوّل إلى روابط قابلة للنقر.
// points: نقاط فرعية (bullets) تظهر أسفل نصّ الخطوة لتفكيك الشرح الطويل.
export type GuidePoint = { ar: string; en: string };
// الفرق (نفس أدوار backend/content/cms_roles.py). roles على أي عنصر = يظهر لهذه الفرق فقط؛ بدونها = يظهر للجميع.
export type GuideRole = "it" | "marketing" | "customer_service" | "branch";
type Scoped = { roles?: GuideRole[] };
// video: فيديو تعليمي يُحلّ إلى /guide/<lang>/videos/<name>.mp4 (والغلاف <name>.jpg)
// id: رابط مباشر لهذه الخطوة (/cms/guide#<id>) — تستخدمه روابط المساعدة داخل اللوحة
export type GuideStep = Scoped & { id?: string; ar: string; en: string; shot?: GuideShot; points?: GuidePoint[]; video?: { name: string } };
export type FaqItem = Scoped & { q_ar: string; q_en: string; a_ar: string; a_en: string };
export type GlossaryItem = Scoped & { term_ar: string; term_en: string; def_ar: string; def_en: string };
export type GuideSection = Scoped & {
  id: string;
  title_ar: string; title_en: string;
  intro_ar?: string; intro_en?: string;
  steps?: GuideStep[];
  faq?: FaqItem[];
  glossary?: GlossaryItem[];
  // قائمة تحقّق شخصية (تُحفظ في متصفح المستخدم) — للبداية السريعة
  checklist?: { ar: string; en: string }[];
};
export type GuidePart = Scoped & { id: string; title_ar: string; title_en: string; sections: GuideSection[] };

// مجموعات الفرق الشائعة
const CONTENT: GuideRole[] = ["it", "marketing"]; // محتوى الموقع
const REQUESTS: GuideRole[] = ["it", "customer_service"]; // الطلبات والرسائل
const IT: GuideRole[] = ["it"]; // الإعدادات والتحليلات والحذف
const MKT: GuideRole[] = ["marketing"];
const CS: GuideRole[] = ["customer_service"];
const BR: GuideRole[] = ["branch"]; // حساب فرع: طلبات الالتحاق الخاصة بفرعه فقط
const ADM: GuideRole[] = ["it", "customer_service", "branch"]; // طلبات الالتحاق (يتابعها الفرع أيضًا)
// تقييد أي عنصر (خطوة/سؤال/مصطلح) بفرق معيّنة
const only = <T extends object>(roles: GuideRole[], x: T): T & Scoped => ({ ...x, roles });

// دليل مخصّص لكل فريق: يحذف كل ما لا يخصّ الفريق (role = null ⇒ الدليل كاملًا)
export function guideForRole(guide: GuidePart[], role: GuideRole | null): GuidePart[] {
  if (!role) return guide;
  const ok = (x: Scoped) => !x.roles || x.roles.includes(role);
  return guide
    .filter(ok)
    .map((part) => ({
      ...part,
      sections: part.sections
        .filter(ok)
        .map((s) => ({
          ...s,
          steps: s.steps?.filter(ok),
          faq: s.faq?.filter(ok),
          glossary: s.glossary?.filter(ok),
        }))
        .filter((s) => (s.steps?.length || 0) + (s.faq?.length || 0) + (s.glossary?.length || 0) + (s.checklist?.length || 0) > 0),
    }))
    .filter((part) => part.sections.length > 0);
}

const faq = (q_ar: string, q_en: string, a_ar: string, a_en: string, roles?: GuideRole[]): FaqItem => ({ q_ar, q_en, a_ar, a_en, ...(roles ? { roles } : {}) });
const term = (term_ar: string, term_en: string, def_ar: string, def_en: string, roles?: GuideRole[]): GlossaryItem => ({ term_ar, term_en, def_ar, def_en, ...(roles ? { roles } : {}) });

// اختصار لإنشاء خطوة بلقطة CMS (مع نقاط فرعية اختيارية)
const cms = (name: string, ar: string, en: string, cap_ar?: string, cap_en?: string, points?: [string, string][]): GuideStep =>
  ({ ar, en, shot: { area: "cms", name, caption_ar: cap_ar, caption_en: cap_en }, ...(points ? { points: points.map(([a, e]) => ({ ar: a, en: e })) } : {}) });
const site = (name: string, ar: string, en: string): GuideStep =>
  ({ ar, en, shot: { area: "site", name } });
const p = (ar: string, en: string): GuideStep => ({ ar, en });
// خطوة بفيديو تعليمي حقيقي (مسجّل من اللوحة) بدل لقطة ثابتة
const vid = (name: string, ar: string, en: string): GuideStep => ({ ar, en, video: { name } });
// يعطي الخطوة رابطًا مباشرًا (#id) حتى تفتحها روابط المساعدة في اللوحة مباشرة
const at = (id: string, step: GuideStep): GuideStep => ({ ...step, id });
// خطوة بنقاط فرعية (bullets). كل نقطة زوج [عربي، إنجليزي]، ويمكن أن تحوي روابط [نص](رابط).
const pl = (ar: string, en: string, points: [string, string][]): GuideStep =>
  ({ ar, en, points: points.map(([a, e]) => ({ ar: a, en: e })) });

export const GUIDE: GuidePart[] = [
  // ============================ الجزء 1: الأساسيات ============================
  {
    id: "basics",
    title_ar: "أساسيات لوحة التحكّم",
    title_en: "Control Panel Basics",
    sections: [
      // ---- بطاقة «دليلك» — تظهر لكل فريق نسخته فقط ----
      {
        id: "team-marketing",
        roles: MKT,
        title_ar: "دليلك: فريق التسويق",
        title_en: "Your Guide: Marketing Team",
        intro_ar: "هذا الدليل مخصّص لفريق التسويق — يعرض فقط ما تستخدمه أنت. فريقك مسؤول عن كل محتوى الموقع الظاهر للزوّار.",
        intro_en: "This guide is tailored to the Marketing team — it shows only what you use. Your team owns all the content visitors see on the site.",
        steps: [
          pl("ما الذي تستطيع عمله:", "What you can do:", [
            ["تعديل نصوص وعناوين وصور كل صفحات الموقع (الرئيسية، عن عبور، البرامج، التواصل…).", "Edit the texts, headings and images of every site page (Home, About, Programs, Contact…)."],
            ["إضافة وتعديل وإخفاء وحذف: الأخبار، الفروع، الأخصائيين، البرامج، قصص النجاح، الوظائف، صور المعرض وشرائح الهيرو.", "Add, edit, hide and delete: news, branches, specialists, programs, success stories, jobs, gallery photos and hero slides."],
            ["رفع الصور وتعديلها (قصّ وإضاءة) من «محرّر الصور».", "Upload and edit images (crop and brightness) with the “Image Editor”."],
          ]),
          pl("ما ليس من صلاحيات فريقك:", "What's outside your team's access:", [
            ["الرسائل والطلبات الواردة من الزوّار ← فريق خدمة العملاء.", "Messages and requests from visitors ← the Customer Service team."],
            ["إعدادات الموقع العامة (الأرقام والروابط والفوتر) والتحليلات ← فريق تقنية المعلومات.", "Site-wide settings (numbers, links, footer) and analytics ← the IT team."],
          ]),
          p("لو ظهرت لك رسالة «ليس لديك صلاحية» أو احتجت شيئًا خارج صلاحياتك، تواصل مع فريق تقنية المعلومات.", "If you see “You don't have permission” or need something outside your access, contact the IT team."),
        ],
      },
      {
        id: "team-cs",
        roles: CS,
        title_ar: "دليلك: فريق خدمة العملاء",
        title_en: "Your Guide: Customer Service Team",
        intro_ar: "هذا الدليل مخصّص لفريق خدمة العملاء — يعرض فقط ما تستخدمه أنت. فريقك يستقبل ويتابع كل ما يرسله الزوّار من الموقع.",
        intro_en: "This guide is tailored to the Customer Service team — it shows only what you use. Your team receives and follows up everything visitors send from the site.",
        steps: [
          pl("أقسامك في لوحة التحكّم:", "Your sections in the control panel:", [
            ["[رسائل التواصل](/cms/submissions/contact) — الاستفسارات والمقترحات.", "[Contact Messages](/cms/submissions/contact) — enquiries and suggestions."],
            ["[الشكاوى](/cms/submissions/complaint) — قسم مستقل لرسائل «حماية المستفيد».", "[Complaints](/cms/submissions/complaint) — a separate section for “Beneficiary Protection” messages."],
            ["[طلبات الالتحاق](/cms/submissions/admission).", "[Admission Requests](/cms/submissions/admission)."],
            ["[نتائج التقييم](/cms/submissions/assessment) — ومعها مؤشّر «تمت المشاركة».", "[Assessment Results](/cms/submissions/assessment) — with the “Shared” indicator."],
          ]),
          pl("ما الذي تستطيع عمله:", "What you can do:", [
            ["متابعة كل طلب حتى إغلاقه: إسناده لموظف، وتغيير حالته (جديد ← قيد المعالجة ← مغلق).", "Follow every request until it's closed: assign it to an employee and change its status (New → In progress → Closed)."],
            ["الرد على العميل عبر واتساب أو الاتصال أو البريد، وتسجيل الرد في سجل المتابعة.", "Reply to the customer by WhatsApp, phone or email, and log the reply in the activity log."],
            ["كتابة ملاحظات داخلية للفريق لا يراها العميل.", "Write internal notes for the team that the customer never sees."],
            ["تصنيف الشكاوى، ومتابعة حجز المواعيد لمن شارك نتيجة التقييم.", "Categorize complaints, and follow up appointment booking for parents who shared their assessment result."],
            ["البحث والفلترة و«تصدير» الطلبات إلى ملف Excel للتقارير.", "Search, filter and “Export” requests to an Excel file for reports."],
          ]),
          p("كل إجراء تقوم به يُسجَّل باسمك ووقته في «سجل المتابعة»، لذلك يدخل كل موظف بحسابه الخاص. لا يمكنك حذف الطلبات أو تعديل محتوى الموقع؛ ولأي طلب حذف تواصل مع فريق تقنية المعلومات.", "Every action you take is logged with your name and time in the “Activity log”, so each employee signs in with their own account. You can't delete requests or edit site content; for any deletion, contact the IT team."),
        ],
      },
      {
        id: "team-it",
        roles: IT,
        title_ar: "دليلك: فريق تقنية المعلومات",
        title_en: "Your Guide: IT Team",
        intro_ar: "فريقك لديه كل الصلاحيات، لذلك يعرض لك هذا الدليل كل الأقسام — بالإضافة لما يخصّك وحدك: الإعدادات والتحليلات وطلبات التوظيف والحذف.",
        intro_en: "Your team has full access, so this guide shows every section — plus what's yours alone: settings, analytics, job applications and deleting.",
        steps: [
          pl("الأدوار الأربعة وصلاحياتها:", "The four roles and their access:", [
            ["تقنية المعلومات (IT): كل شيء — المحتوى والطلبات والتحليلات وإعدادات الموقع وطلبات التوظيف والحذف.", "IT: everything — content, requests, analytics, site settings, job applications and deleting."],
            ["التسويق: محتوى الموقع كله (نصوص، صور، أخبار، فروع، أخصائيون، برامج، قصص نجاح، وظائف) — بدون الطلبات والإعدادات والتحليلات.", "Marketing: all site content (texts, images, news, branches, specialists, programs, success stories, jobs) — no requests, settings or analytics."],
            ["خدمة العملاء: رسائل التواصل والشكاوى وطلبات الالتحاق ونتائج التقييم — مع المتابعة الكاملة (الإسناد والحالة والرد والملاحظات) بدون حذف.", "Customer Service: contact messages, complaints, admission requests and assessment results — with full follow-up (assignment, status, replies, notes), no deleting."],
            ["حساب فرع: طلبات الالتحاق الخاصة بفرعه فقط، ومتابعتها.", "Branch account: only its own branch's admission requests, and following them up."],
          ]),
          p("كل فريق يرى في القائمة الجانبية أقسامه فقط، ودليل الاستخدام يتغيّر تلقائيًا حسب فريق المستخدم.", "Each team sees only its own sections in the sidebar, and this user guide adapts automatically to the user's team."),
          p("أنت من يضيف المستخدمين ويحدّد أدوارهم من صفحة [«المستخدمون والصلاحيات»](/cms/users): حساب خاص لكل موظف، وحساب لكل فرع. (التفاصيل في قسم «المستخدمون والصلاحيات».)", "You add users and set their roles from the [“Users & Permissions”](/cms/users) page: a personal account for each employee, and one for each branch. (Details in the “Users & Permissions” section.)"),
          p("كل حساب مربوط ببريد إلكتروني رسمي، فيستطيع صاحبه استعادة كلمة المرور بنفسه عبر «نسيت كلمة المرور؟» دون الرجوع إليك.", "Every account is linked to an official email, so its owner can recover the password themselves via “Forgot password?” without coming back to you."),
        ],
      },
      {
        id: "team-branch",
        roles: BR,
        title_ar: "دليلك: حساب الفرع",
        title_en: "Your Guide: Branch Account",
        intro_ar: "هذا الدليل مخصّص لحسابات الفروع. حسابك مربوط بفرع واحد، ويصلك فيه كل طلب التحاق يختار فيه وليّ الأمر فرعك.",
        intro_en: "This guide is for branch accounts. Your account is linked to one branch, and every admission request where a parent picks your branch arrives here.",
        steps: [
          pl("ما الذي تراه:", "What you see:", [
            ["قسم واحد فقط في القائمة: [طلبات الالتحاق](/cms/submissions/admission).", "A single section in the menu: [Admission Requests](/cms/submissions/admission)."],
            ["طلبات فرعك أنت فقط — لا تظهر لك طلبات الفروع الأخرى.", "Only your own branch's requests — other branches' requests don't appear."],
          ]),
          pl("ما الذي تستطيع عمله:", "What you can do:", [
            ["قراءة الطلب كاملًا (بيانات الطفل ووليّ الأمر والخدمة المطلوبة).", "Read the full request (child and parent details, and the requested service)."],
            ["إسناد الطلب لنفسك، وتغيير حالته، وكتابة ملاحظات المتابعة.", "Assign the request to yourself, change its status, and write follow-up notes."],
            ["التواصل مع وليّ الأمر بزرّي واتساب والاتصال.", "Contact the parent with the WhatsApp and call buttons."],
          ]),
          p("كل ما تكتبه يظهر لفريق خدمة العملاء في «سجل المتابعة» باسمك، فيعرف الجميع أين وصل الطلب. لا يمكنك حذف الطلبات أو رؤية أي أقسام أخرى.", "Everything you write appears to the Customer Service team in the “Activity log” under your name, so everyone knows where the request stands. You can't delete requests or see any other sections."),
        ],
      },
      {
        id: "login",
        title_ar: "تسجيل الدخول والخروج",
        title_en: "Signing In & Out",
        intro_ar: "لوحة التحكّم محميّة باسم مستخدم وكلمة مرور، ولكل فريق حسابه الخاص.",
        intro_en: "The control panel is protected by a username and password, and each team has its own account.",
        steps: [
          vid("login", "شاهد الطريقة في أقل من دقيقة: اسم المستخدم ← كلمة المرور ← «تسجيل الدخول» ← لوحة التحكّم بأقسام فريقك.", "Watch it in under a minute: username → password → “Sign in” → the dashboard with your team's sections."),
          cms("login", "افتح [صفحة لوحة التحكّم](/cms) (الرابط المنتهي بـ /cms). إن لم تكن مسجّلاً ستظهر شاشة الدخول.", "Open the [control-panel page](/cms) (the link ending with /cms). If you're not signed in, the sign-in screen appears."),
          p("اكتب اسم المستخدم وكلمة المرور ثم اضغط «تسجيل الدخول».", "Enter your username and password, then click “Sign in”."),
          pl("شاشة الدخول تساعدك على تجنّب الأخطاء الشائعة:", "The sign-in screen helps you avoid common mistakes:", [
            ["إذا كانت لوحة المفاتيح على اللغة العربية يظهر تنبيه فورًا — حوّلها إلى الإنجليزية بـ Alt + Shift.", "If the keyboard is set to Arabic a warning appears right away — switch to English with Alt + Shift."],
            ["وإذا كان مفتاح Caps Lock مفعّلًا يظهر تنبيه كذلك.", "A warning also appears if Caps Lock is on."],
            ["المسافات الزائدة والأرقام العربية (٠١٢…) تُصحَّح تلقائيًا، وحالة الأحرف في اسم المستخدم لا تهم.", "Extra spaces and Arabic digits (٠١٢…) are fixed automatically, and letter case in the username doesn't matter."],
            ["زر العين يُظهر كلمة المرور لتتأكّد منها قبل الدخول.", "The eye button shows the password so you can check it before signing in."],
          ]),
          vid("forgot-password", "نسيت كلمة المرور؟ شاهد كيف تستعيدها بنفسك: «نسيت كلمة المرور؟» ← بريدك الرسمي ← رابط إعادة التعيين.", "Forgot your password? Watch how to recover it yourself: “Forgot password?” → your official email → the reset link."),
          pl("لاستعادة كلمة المرور بنفسك:", "To recover your password yourself:", [
            ["اضغط «نسيت كلمة المرور؟» أسفل خانة كلمة المرور في شاشة الدخول.", "Click “Forgot password?” under the password box on the sign-in screen."],
            ["اكتب البريد الإلكتروني الرسمي المرتبط بحسابك، ثم «إرسال رابط إعادة التعيين».", "Enter the official email linked to your account, then “Send reset link”."],
            ["افتح الرسالة التي تصلك واضغط الرابط، ثم اكتب كلمة المرور الجديدة مرتين واحفظها.", "Open the message you receive and click the link, then type the new password twice and save it."],
            ["لم تصلك الرسالة؟ تحقّق من مجلد الرسائل غير المرغوبة، أو اطلب من فريق تقنية المعلومات التأكّد من أن بريدك مسجّل في حسابك.", "No message? Check your spam folder, or ask the IT team to confirm your email is saved on your account."],
          ]),
          p("زر الكرة الأرضية أعلى الشاشة يبدّل لغة اللوحة نفسها بين العربية والإنجليزية في أي وقت.", "The globe button at the top switches the panel's own language between Arabic and English at any time."),
          p("عند الانتهاء اضغط زر الخروج (السهم) أعلى الشريط لتسجيل الخروج بأمان — خاصة على جهاز مشترك.", "When done, click the log-out (arrow) button in the top bar to sign out safely — especially on a shared device."),
        ],
      },
      {
        id: "dashboard",
        title_ar: "لوحة التحكّم الرئيسية",
        title_en: "The Dashboard",
        intro_ar: "أول شاشة بعد الدخول؛ تعطيك نظرة سريعة وتوصلك لأقسام فريقك.",
        intro_en: "The first screen after signing in; it gives a quick overview and links to your team's sections.",
        steps: [
          p("اللوحة والقائمة الجانبية تعرضان أقسام فريقك فقط — فلو لم تجد قسمًا فهو غالبًا من صلاحيات فريق آخر.", "The dashboard and sidebar show only your team's sections — if you can't find an area, it most likely belongs to another team."),
          only(IT, cms("dashboard", "في الأعلى ترحيب وملخّص: إجمالي عناصر المحتوى، إجمالي الطلبات، و«حالة إعدادات الموقع» — وهي مؤشّر يخبرك إن كانت البيانات الأساسية (الواتساب/الهاتف/البريد) مكتملة، حتى تنتبه لو ينقص شيء مهم.", "At the top: a welcome and summary — total content items, total requests, and “site-settings status” — an indicator telling you whether the essential data (WhatsApp/phone/email) is complete, so you notice if something core is missing.")),
          only(REQUESTS, p("بطاقات «الطلبات» تعرض أعداد الطلبات الواردة — اضغط أيّها للانتقال إليه.", "The “Requests” cards show counts of incoming requests — click any to open it.")),
          only(BR, p("حساب الفرع يرى بطاقة «طلبات الالتحاق» فقط، وأرقامها خاصة بفرعه.", "A branch account sees only the “Admission Requests” card, with numbers for its own branch.")),
          only(CONTENT, p("«إجراءات سريعة» اختصارات لإضافة خبر أو أخصائي أو برنامج أو صورة بضغطة.", "“Quick Actions” are one-click shortcuts to add a news item, specialist, program, or image.")),
          only(CONTENT, p("أسفل الصفحة كل أقسام المحتوى مجمّعة — اضغط أي قسم لإدارته.", "Lower down, all content areas are grouped — click any to manage it.")),
        ],
      },
      {
        id: "navigation",
        title_ar: "التنقّل والبحث وتبديل اللغة",
        title_en: "Navigating, Searching & Switching Language",
        steps: [
          p("القائمة الجانبية مقسّمة إلى مجموعات: الطلبات والرسائل، صفحات الموقع، والإعدادات — ويظهر لكل فريق منها ما يخصّه فقط. اضغط أي عنصر للانتقال إليه.", "The sidebar is split into groups: Requests & Messages, Site Pages, and Settings — each team sees only the ones that concern it. Click any item to go to it."),
          p("خانة البحث أعلى القائمة تصفّي الأقسام بالاسم — اكتب جزءاً من الاسم لتصل بسرعة.", "The search box at the top of the sidebar filters areas by name — type part of a name to jump quickly."),
          p("زر الكرة الأرضية أعلى الشريط يبدّل لغة اللوحة. هذا يغيّر لغة الأزرار والقوائم فقط — لا يؤثّر على محتوى الموقع.", "The globe button in the top bar switches the panel language. This changes only buttons and menus — it does not affect the site's content."),
          p("زر «رجوع» يعيدك للصفحة السابقة، وشعار «عبور» يعيدك للوحة الرئيسية.", "The “Back” button returns to the previous page, and the Oboor logo returns to the main dashboard."),
        ],
      },
      {
        id: "account",
        title_ar: "حسابي: تغيير البريد وكلمة المرور",
        title_en: "My Account: Email & Password",
        intro_ar: "من صفحة «حسابي» تدير بيانات دخولك بنفسك — تغيّر بريدك الإلكتروني أو كلمة مرورك في أي وقت وأنت مسجّل الدخول.",
        intro_en: "From the “My Account” page you manage your own sign-in details — change your email or password anytime while signed in.",
        steps: [
          vid("account", "شاهد خطوات تغيير كلمة المرور من «حسابي».", "Watch how to change your password from “My Account”."),
          cms("account", "افتح [صفحة «حسابي»](/cms/account) من أسفل القائمة الجانبية، أو اضغط على اسمك/صورتك أعلى الشريط.", "Open [the “My Account” page](/cms/account) from the bottom of the sidebar, or click your name/avatar in the top bar."),
          p("اسم المستخدم للعرض فقط ولا يمكن تعديله (لأسباب أمنية). أمّا البريد الإلكتروني فقابل للتعديل — بعد تغييره اضغط «حفظ البريد الإلكتروني».", "The username is read-only (for security). The email, however, is editable — after changing it, click “Save email”."),
          pl("لتغيير كلمة المرور، بالترتيب:", "To change your password, in order:", [
            ["اكتب كلمة المرور الحالية.", "Enter your current password."],
            ["اكتب كلمة المرور الجديدة (٨ أحرف على الأقل).", "Enter the new password (at least 8 characters)."],
            ["أكّد كلمة المرور الجديدة بكتابتها مرّة ثانية.", "Confirm the new password by typing it again."],
            ["اضغط «تحديث كلمة المرور».", "Click “Update password”."],
          ]),
          p("زر العين بجانب كل حقل يُظهر/يُخفي كلمة المرور للتأكّد منها قبل الحفظ.", "The eye button next to each field shows/hides the password so you can verify it before saving."),
          only(IT, p("أسفل نفس الصفحة يوجد قسم «إعدادات البريد (SMTP)» — يظهر لفريق تقنية المعلومات فقط، وله شرح كامل مفصّل في قسم «إعدادات البريد».", "At the bottom of the same page is the “Email Settings (SMTP)” section — shown to the IT team only, with its own full walkthrough in the “Email Settings” section.")),
        ],
        faq: [
          faq("نسيت كلمة المرور تمامًا وأُقفلت خارج اللوحة؟", "Forgot your password entirely and locked out?",
              "اضغط «نسيت كلمة المرور؟» في شاشة الدخول واكتب بريدك الرسمي، وسيصلك رابط لتعيين كلمة مرور جديدة. إن لم يكن لحسابك بريد مسجّل، فاطلب من فريق تقنية المعلومات تعيين كلمة مرور جديدة لك من صفحة «المستخدمون والصلاحيات».",
              "Click “Forgot password?” on the sign-in screen and enter your official email; you'll receive a link to set a new password. If your account has no email saved, ask the IT team to set a new password for you from the “Users & Permissions” page."),
          only(IT, faq("كيف أُفعّل إرسال رسائل إعادة تعيين كلمة المرور؟", "How do I enable password-reset emails?",
              "من «حسابي» → قسم «إعدادات البريد (SMTP)»: أدخل بيانات إيميل الشركة (الخادم والمنفذ واسم المستخدم وكلمة مرور التطبيق)، فعّل المفتاح، احفظ، ثم أرسل رسالة تجريبية للتأكّد. بعدها تعمل إعادة التعيين تلقائيًا برسائل من إيميل الشركة نفسه.",
              "From “My Account” → the “Email Settings (SMTP)” section: enter the company email details (host, port, username, app password), turn on the toggle, save, then send a test email to confirm. Password reset then works automatically, sending from the company's own email.")),
          faq("هل تغيير كلمة المرور يسجّل خروجي؟", "Does changing my password sign me out?",
              "لا، تبقى جلستك الحالية مفتوحة. لكن أي جهاز آخر مسجّل بنفس الحساب سيحتاج تسجيل دخول جديد بكلمة المرور الجديدة.",
              "No, your current session stays open. But any other device signed in with the same account will need to sign in again with the new password."),
        ],
      },
    ],
  },

  // ==================== الجزء 2: التحكّم في المحتوى والعناصر ====================
  {
    id: "content",
    roles: CONTENT,
    title_ar: "التحكّم في المحتوى والعناصر",
    title_en: "Managing Content & Elements",
    sections: [
      {
        id: "page-text",
        title_ar: "تعديل نصوص وعناوين الصفحات",
        title_en: "Editing Page Texts & Headings",
        intro_ar: "لكل صفحة نصوص وعناوين ثابتة (عنوان الصفحة، الفقرات، نصوص الأزرار). تُعدَّل من لوحة «محتوى وعناوين الصفحة» أعلى صفحة القسم.",
        intro_en: "Each page has fixed texts and headings (page title, paragraphs, button labels). Edit them from the “Page content & headings” panel at the top of the section page.",
        steps: [
          vid("page-text", "شاهد مثالًا كاملًا: تعديل نص زر في الصفحة الرئيسية ← المعاينة تتغيّر أثناء الكتابة ← «حفظ كل التغييرات».", "Watch a full example: editing a button label on the Home page → the preview changes as you type → “Save all changes”."),
          cms("page-content-home", "افتح الصفحة من القائمة (مثل «الصفحة الرئيسية»). في الأعلى تجد لوحة «محتوى وعناوين الصفحة» مقسّمة إلى أقسام الصفحة مرقّمة بنفس ترتيب ظهورها على الموقع.", "Open the page from the sidebar (e.g. “Home Page”). At the top is the “Page content & headings” panel, split into the page's numbered sections in the same order they appear on the site."),
          p("اضغط رأس القسم المرقّم الذي تريده (مثل «٢ قسم «عن عبور»») ليُفتح: الخانات على جهة، والمعاينة «كما يظهر على الموقع» على الجهة المقابلة وتتغيّر أثناء الكتابة.", "Click the numbered section header you want (e.g. “2 About Oboor”) to open it: the fields on one side, and the “As shown on the site” preview on the other, updating as you type."),
          p("عدّل ما تريد في قسم أو أكثر، ثم اضغط زرًا واحدًا: «حفظ كل التغييرات» في الشريط الثابت أسفل الشاشة — يحفظ كل تعديلاتك دفعة واحدة. وعندما لا يوجد ما يُحفظ يظهر بجانبه «لا توجد تغييرات»، وبعد الحفظ «تم حفظ كل التغييرات ✓».", "Edit what you need in one or more sections, then click a single button: “Save all changes” in the fixed bar at the bottom — it saves all your edits at once. When there's nothing to save it shows “No changes”, and after saving “All changes saved ✓”."),
          p("لإضافة فقرة جديدة داخل قسم اضغط «+ إضافة فقرة»، ولحذف فقرة اضغط «حذف» بجانبها.", "To add a new paragraph inside a section click “+ Add paragraph”, and to remove one click “Delete” beside it."),
          p("العناصر ذات الصور تُعدَّل من نفس المكان بزر «تغيير الصورة»، والأرقام والإحصاءات تُكتب مباشرة في خانتها.", "Items with images are edited right there via a “Change image” button, and numbers/stats are typed straight into their box."),
        ],
      },
      {
        id: "collections",
        title_ar: "إدارة القوائم: إضافة وتعديل وحذف وترتيب",
        title_en: "Managing Lists: Add, Edit, Delete, Reorder",
        intro_ar: "الأقسام المتكرّرة (الفروع، الأخبار، الأخصائيون، البرامج…) تُدار كقوائم من عناصر.",
        intro_en: "Repeating areas (branches, news, specialists, programs…) are managed as lists of items.",
        steps: [
          vid("hide-reorder", "شاهد: تغيير ترتيب عنصر بالأسهم ← إخفاؤه من الموقع بدون حذف ← ظهور شارة «مخفي» في القائمة.", "Watch: reordering an item with the arrows → hiding it from the site without deleting → the “Hidden” badge in the list."),
          cms("list-branches", "افتح القسم من القائمة. تظهر كل العناصر مع حالتها (منشور/مخفي). القوائم الكبيرة مقسّمة لمجموعات قابلة للطيّ.", "Open the area from the sidebar. All items show with their status (Published/Hidden). Large lists are split into collapsible groups."),
          cms("detail-list-rows", "اضغط رأس مجموعة لفتحها. بجانب كل عنصر تجد ثلاث أدوات:", "Click a group header to open it. Next to each item are three controls:", undefined, undefined, [
            ["سهمَا الترتيب (لأعلى/أسفل) — لتغيير موضع العنصر في القائمة (وهو نفسه ترتيب ظهوره على الموقع).", "The reorder arrows (up/down) — to change the item's position in the list (which is also its order on the site)."],
            ["زر «تعديل» — يفتح المحرّر لتغيير محتوى العنصر.", "The “Edit” button — opens the editor to change the item's content."],
            ["زر «حذف» — يزيل العنصر نهائيًا (بعد تأكيد).", "The “Delete” button — removes the item permanently (after confirmation)."],
          ]),
          p("للإضافة في قائمة عادية: اضغط زر الإضافة (مثل «إضافة خبر») أسفل القائمة مباشرة، فتفتح شاشة المحرّر بحقول فارغة.", "To add in a normal list: click the add button (e.g. “Add News”) directly below the list, and the editor opens with empty fields."),
          p("مهم — للإضافة في قائمة مقسّمة لمجموعات (مثل الفروع المقسّمة حسب المنطقة): لا يوجد زر إضافة واحد أعلى القائمة. افتح أولًا مجموعة المنطقة التي تريد الإضافة إليها، ثم اضغط زرها الخاص «إضافة فرع — <اسم المنطقة>»، والعنصر الجديد يرث تلك المنطقة تلقائيًا.", "Important — to add in a list split into groups (like branches grouped by region): there is no single Add button at the top. First open the region group you want to add to, then click its own “Add Branch — <region>” button, and the new item inherits that region automatically."),
          p("للحذف: اضغط «حذف» ثم أكّد. الحذف نهائي، فتأكّد قبل التأكيد.", "To delete: click “Delete” then confirm. Deletion is permanent, so be sure before confirming."),
          p("ملاحظة: الأخبار والوظائف تُرتَّب تلقائياً بالأحدث أولاً، لذلك لا تظهر لها أسهم ترتيب.", "Note: news and jobs are auto-ordered (newest first), so they don't show reorder arrows."),
        ],
      },
      {
        id: "editor",
        title_ar: "محرّر العنصر: نظرة عامة",
        title_en: "The Item Editor: Overview",
        intro_ar: "عند الإضافة أو التعديل تفتح شاشة المحرّر — أهم شاشة في اللوحة. الأقسام التالية تشرح كل نوع من الحقول بالتفصيل.",
        intro_en: "Adding or editing opens the editor — the most important screen in the panel. The next sections explain each field type in detail.",
        steps: [
          cms("editor", "أعلى المحرّر شريط «نسبة الاكتمال» يقيس الحقول الأساسية المطلوبة ويكتب تحته «الحقول الناقصة». الحقول تظهر في عمودين: عربي وإنجليزي.", "At the top is a “Completion” bar measuring the essential required fields, listing any “Missing” below. Fields appear in two columns: Arabic and English."),
          p("الحقول مجمّعة في أقسام واضحة بعناوين بارزة (مثل «بيانات الفرع الأساسية»، «نافذة عرض التفاصيل») حتى تعرف كل مجموعة تتحكّم في أي جزء من الصفحة.", "Fields are grouped into clearly labelled sections with bold headers (e.g. “Branch basic info”, “View Details popup”) so you know which group controls which part of the page."),
          p("تحت بعض الأقسام ملاحظة زرقاء صغيرة (ℹ️) تشرح أين يظهر محتواها على الموقع، وبجانبها زر «عاين على الموقع» يفتح تلك الصفحة مباشرة.", "Under some sections is a small blue note (ℹ️) explaining where its content appears on the site, with a “Preview on site” link that opens that page directly."),
          p("الحقول الاختيارية الفارغة تُطوى إلى زر صغير «+ إضافة …» لتقليل الزحام — اضغطه فقط عند الحاجة لإظهار الحقل وملئه.", "Empty optional fields collapse into a small “+ Add …” button to reduce clutter — click it only when you need to reveal and fill the field."),
          pl("أسفل الشاشة دائمًا ثلاثة أزرار — وكل تعديل يحتاج ضغط «حفظ» ليُطبّق:", "The bottom of the screen always has three buttons — and every edit needs a “Save” click to apply:", [
            ["«حفظ التعديلات» — يطبّق تغييراتك ويظهرها على الموقع.", "“Save Changes” — applies your changes and shows them on the site."],
            ["«تجاهل التعديلات» — يرجّع الحقول لآخر نسخة محفوظة.", "“Discard changes” — reverts the fields to the last saved version."],
            ["«معاينة التعديلات» — يفتح الصفحة الحقيقية بتغييراتك قبل الحفظ.", "“Preview changes” — opens the real page with your changes before saving."],
          ]),
          p("ملاحظة: زر «معاينة التعديلات» يظهر فقط للعناصر المحفوظة سابقًا (لا يظهر أثناء إنشاء عنصر جديد قبل حفظه). وزر «استرجاع النسخة الافتراضية» يظهر فقط للعناصر الأصلية الجاهزة مع الموقع، لا للعناصر التي أضفتها أنت — فلا تقلق إن لم تجد أحد الزرّين في بعض الحالات.", "Note: the “Preview changes” button appears only for already-saved items (not while creating a brand-new item before saving). And “Restore default” appears only for the original items that shipped with the site, not for ones you added yourself — so don't worry if a button is missing in some cases."),
          p("تنبيه مهم: هذه الشاشة (بشريط الاكتمال وأزرار الأسفل) تخصّ عناصر القوائم. أمّا نصوص وعناوين الصفحات الثابتة فتُحرَّر من لوحة «محتوى وعناوين الصفحة» بزرّ واحد «حفظ كل التغييرات» أسفل الشاشة، بدون شريط اكتمال (مشروح في قسم «تعديل نصوص وعناوين الصفحات»).", "Important heads-up: this screen (with the completion bar and bottom buttons) is for list items. Fixed page texts and headings are edited from the “Page content & headings” panel with a single “Save all changes” button at the bottom, without a completion bar (explained in “Editing page texts & headings”)."),
        ],
      },
      {
        id: "section-view",
        title_ar: "المعاينة الحيّة بجانب الحقول (Section View)",
        title_en: "Live Preview Beside the Fields (Section View)",
        intro_ar: "أغلب المحرّرات صار لها «معاينة حيّة»: الشاشة مقسومة عمودين — الحقول على جهة، وصورة طبق الأصل من القسم كما سيظهر على الموقع على الجهة المقابلة — وتتحدّث فورًا مع كل حرف تكتبه.",
        intro_en: "Most editors now have a “live preview”: the screen is split into two columns — the fields on one side, and a faithful preview of the section exactly as it will look on the site on the other — updating instantly as you type.",
        steps: [
          cms("section-view", "افتح أي عنصر للتعديل (فرع، برنامج، خدمة، أخصائي، خبر، قصة نجاح، وظيفة، بطاقة تقييم…). سترى الحقول على جهة والمعاينة الحيّة على الجهة المقابلة.", "Open any item to edit (a branch, program, service, specialist, news item, success story, job, assessment card…). You'll see the fields on one side and the live preview on the opposite side."),
          p("تراها عمليًا في فيديو قسم «نشر خبر أو فعالية»: تكتب العنوان فتتغيّر بطاقة الخبر بجانبك لحظيًا.", "See it in action in the “Publish a News Item or Event” video: you type the title and the news card beside you updates instantly."),
          p("اكتب في أي حقل ولاحظ المعاينة تتغيّر لحظيًا — العنوان، النص، الأيقونة، الصورة، الكروت، الألوان… كلّها تظهر بنفس شكلها النهائي على الموقع دون الحاجة لفتح صفحة أخرى.", "Type in any field and watch the preview change live — title, text, icon, image, cards, colours… all shown in their exact final look on the site, without opening another page."),
          p("المعاينة مقسّمة حسب أقسام الصفحة، فكل مجموعة حقول لها معاينتها المقابلة. والصور فيها تظهر كاملة (غير مقصوصة) لتراها كما هي.", "The preview is split by the page's sections, so each group of fields has its matching preview. Images in it are shown in full (not cropped) so you see them as they are."),
          p("المعاينة للعرض فقط ولا يُكتب فيها — تظل تكتب في الحقول. وكالعادة اضغط «حفظ» ليُطبَّق كل شيء على الموقع دفعة واحدة.", "The preview is view-only — you still type in the fields. As always, click “Save” to apply everything to the site at once."),
          p("على شاشة الموبايل الصغيرة يظهر العمودان فوق بعضهما بدل جنبٍ إلى جنب — الحقول أولًا ثم المعاينة تحتها.", "On a small mobile screen the two columns stack instead of sitting side by side — the fields first, then the preview below."),
        ],
      },
      {
        id: "titles",
        title_ar: "العناوين والعناوين الفرعية",
        title_en: "Titles & Subtitles",
        intro_ar: "العنوان هو النص الكبير الأبرز في العنصر، والعنوان الفرعي نص أصغر أعلاه أو تحته.",
        intro_en: "The title is the item's most prominent large text; the subtitle is a smaller text above or below it.",
        steps: [
          cms("editor", "الحقل المعنون «الاسم» أو «العنوان» هو العنوان الرئيسي. لاحظ الشارة الصغيرة «Main Heading» التي تدل على أنه العنوان البارز.", "The field labeled “Name” or “Title” is the main heading. Notice the small “Main Heading” badge indicating it's the prominent title."),
          p("اكتب العنوان في الخانة العربية (يمين) والإنجليزية (يسار) معاً — كلٌّ يظهر في نسخة الموقع بلغته.", "Type the title in both the Arabic box (right) and the English box (left) — each shows in the matching site version."),
          p("العناوين الفرعية أو الشارات (Badge/Pill) لها حقول منفصلة مثل «العنوان الفرعي» أو «الوسم» — عدّلها بنفس الطريقة.", "Subtitles or badges/pills have separate fields like “Subtitle” or “Tag” — edit them the same way."),
          p("اجعل العناوين قصيرة وواضحة؛ العنوان الطويل جداً قد يبدو غير متناسق في التصميم.", "Keep titles short and clear; a very long title may look inconsistent in the design."),
          p("تلوين جزء من العنوان: في بعض العناوين البارزة (مثل عنوان الهيرو) يمكنك إبراز كلمة أو أكثر بلون التصميم التركوازي بوضعها بين نجمتين مزدوجتين، هكذا: **الكلمة**. يظهر تحت الحقل تلميح صغير يذكّرك بذلك. اكتب باقي العنوان عاديًا، وضع النجمتين حول الجزء الذي تريد تمييزه فقط.", "Highlighting part of a title: in some prominent headings (like the hero title) you can emphasize one or more words in the brand teal by wrapping them in double asterisks, like this: **the word**. A small tip under the field reminds you of this. Write the rest normally, and put the asterisks only around the part you want to stand out."),
        ],
      },
      {
        id: "text",
        title_ar: "النصوص والفقرات والأوصاف",
        title_en: "Text, Paragraphs & Descriptions",
        intro_ar: "الحقول الطويلة (الوصف، الفقرة، النبذة) تُكتب في مربّع نص أكبر ويظهر تحته عدّاد للأحرف.",
        intro_en: "Longer fields (description, paragraph, intro) are typed in a larger text box with a character counter below.",
        steps: [
          cms("editor", "الحقل المعنون «الوصف» أو «العنوان» بشارة «Paragraph Text» هو نص طويل — اكتب فيه الفقرة كاملة.", "The field labeled “Description”, or a field with a “Paragraph Text” badge, is a long text — type the full paragraph there."),
          p("بعض المربّعات لها حد أقصى (مثل 500 حرف) ويظهر عدّاد يخبرك بالمتبقّي — اكتب ضمن الحد.", "Some boxes have a maximum (e.g. 500 characters) with a counter showing what's left — stay within the limit."),
          p("اكتب النص في اللغتين. إن تركت الإنجليزية فارغة، سيظهر النص العربي في النسخة الإنجليزية كبديل — لكن يُفضّل تعبئة الاثنين.", "Write the text in both languages. If you leave English empty, the Arabic shows in the English version as a fallback — but filling both is preferred."),
        ],
      },
      {
        id: "icons",
        title_ar: "الأيقونات",
        title_en: "Icons",
        intro_ar: "كثير من العناصر (المميزات، بطاقات الخدمات، الخطوات…) لها أيقونة صغيرة تظهر بجانب العنوان. تُختار من مكتبة جاهزة — لا حاجة لرفع صور.",
        intro_en: "Many items (features, service cards, steps…) have a small icon shown next to the title. It's picked from a ready library — no image upload needed.",
        steps: [
          cms("detail-icon", "في محرّر العنصر انزل إلى حقل «الأيقونة». ستجد شبكة أيقونات جاهزة.", "In the item editor scroll to the “Icon” field. You'll find a grid of ready-made icons."),
          p("اضغط أي أيقونة لاختيارها — تُظلَّل باللون التركوازي لتأكيد الاختيار. لإزالة الأيقونة اضغط «بدون».", "Click any icon to select it — it highlights teal to confirm. To remove the icon, click “None”."),
          p("الأيقونة تظهر مباشرة على الموقع في مكان العنصر، وتتبع ألوان التصميم تلقائياً.", "The icon appears directly on the site at the item's place and follows the design colors automatically."),
          p("لا تنسَ الضغط على «حفظ» بعد تغيير الأيقونة.", "Don't forget to click “Save” after changing the icon."),
        ],
      },
      {
        id: "images",
        title_ar: "الصور",
        title_en: "Images",
        intro_ar: "الصور (صورة الفرع، الأخصائي، الخبر، شريحة الهيرو، صور المعرض) تُرفع من جهازك مباشرة.",
        intro_en: "Images (a branch, specialist, news, hero slide, gallery photos) are uploaded straight from your device.",
        steps: [
          cms("detail-image", "في المحرّر اضغط منطقة الصورة أو زر «رفع صورة»، ثم اختر الملف من جهازك. ولتعديل صورة موجودة اضغط «تعديل الصورة».", "In the editor click the image area or the “Upload image” button, then choose the file from your device. To edit an existing image, click “Edit Image”."),
          p("بعد اختيار الملف تظهر نافذة «قصّ الصورة» لتحديد الجزء الظاهر منها بالأبعاد المناسبة للمكان — حرّك الإطار وكبّره/صغّره ثم اضغط «تأكيد». هذا يضمن ظهور الصورة متناسقة دون تشويه. (تظهر النافذة للصور ذات الشكل/النسبة الثابتة؛ أما الأماكن الحرّة الحجم فقد تُرفَع مباشرةً دون قصّ.)", "After you pick a file, a “Crop image” window appears to choose the visible part at the right proportions for its place — move and resize the frame, then click “Confirm”. This keeps the image consistent without distortion. (The window appears for images with a fixed shape/ratio; free-size spots may upload directly without cropping.)"),
          cms("image-editor", "محرّر الصور: بجانب كل صورة زر «تعديل الصورة» يفتح محرّرًا كاملًا فيه معاينة حيّة للصورة تتغيّر مع كل تعديل. يمكنك:", "Image editor: next to each image a “Edit Image” button opens a full editor with a live preview of the image that updates as you tweak. You can:", undefined, undefined, [
            ["قصّ الصورة وتحديد الجزء الظاهر، مع أبعاد جاهزة (الأصلية / 16:9 / 4:3 / مربّع / 3:4).", "Crop it and pick the visible part, with ready ratios (original / 16:9 / 4:3 / square / 3:4)."],
            ["التكبير (Zoom) والتدوير (Rotation) لضبط الميلان أو الاتجاه.", "Zoom and rotate to fix tilt or orientation."],
            ["ضبط السطوع والتباين والتشبّع — والتأثير يظهر على الصورة لحظيًا.", "Adjust brightness, contrast, and saturation — the effect shows on the image live."],
            ["تحديد عرض الإخراج (تصغير أبعاد الصورة النهائية عند الحاجة).", "Set the output width (shrink the final image's dimensions when needed)."],
            ["ثم «اعتماد» ليُحفظ التعديل ويُرفع تلقائيًا. المحرّر متاح لكل صور اللوحة، وفي المعارض لكل صورة زر «تعديل ✏️» خاص بها.", "Then “Apply” to save the edit and upload it automatically. The editor is available for every image in the panel, and in galleries each photo has its own “Edit ✏️” button."],
          ]),
          vid("add-news", "شاهد رفع صورة وتعديلها داخل مثال كامل (من منتصف الفيديو تقريبًا): «رفع صورة» ← يفتح المحرّر تلقائيًا ← اختيار مقاس القص وضبط الإضاءة ← «اعتماد» ← «حفظ التعديلات».", "Watch an image being uploaded and edited inside a full example (from about the middle of the video): “Upload image” → the editor opens automatically → pick a crop shape and adjust brightness → “Apply” → “Save Changes”."),
          p("ملاحظة على اسم الزر: داخل محرّر عنصر القائمة يكون الزر «رفع صورة»، أمّا في لوحة «محتوى وعناوين الصفحة» فيكون «تغيير الصورة» — وكلاهما يفعل الشيء نفسه.", "A note on the button label: inside a list item's editor the button reads “Upload image”, while in the “Page content & headings” panel it reads “Change image” — both do the same thing."),
          p("تظهر معاينة فور الرفع. لتغيير الصورة ارفع صورة جديدة فوق القديمة. لو تجاوز الملف الحد المسموح تظهر رسالة خطأ توضّح ذلك.", "A preview appears right after upload. To change it, upload a new image over the old one. If the file exceeds the allowed size, an error message says so."),
          p("اضغط على أي صورة (في المحرّر أو في القائمة أو في المعرض) لعرضها بالحجم الكامل في نافذة، ثم أغلقها بزر الإغلاق أو مفتاح Esc.", "Click any image (in the editor, the list, or a gallery) to view it full-screen in an overlay, then close it with the close button or the Esc key."),
          p("الحد الأقصى لحجم الصورة 50 ميجابايت — ارفع صورك عالية الجودة بلا قلق. النظام يولّد تلقائيًا نسخة ويب سريعة ومحسّنة (بلا فرق تراه بعينك) ويحتفظ بالأصل الكامل، فلا حاجة لضغط الصور بنفسك قبل الرفع.", "Maximum image size is 50 MB — upload your high-quality images without worry. The system automatically generates a fast, optimized web version (with no visible quality difference) and keeps the full original, so there's no need to compress images yourself before uploading."),
          cms("branch-gallery", "المعرض (Gallery) يقبل عدة صور لنفس العنصر — أضف أو احذف أو رتّب صوره بنفس الطريقة. ومعرض صور الفرع يقبل أيضًا مقاطع فيديو مع الصور (حتى 50 ميجا للفيديو) — ارفعها بنفس زر الإضافة.", "A gallery accepts multiple images for one item — add, remove, or reorder its photos the same way. The branch photo gallery also accepts videos alongside images (up to 50 MB per video) — upload them with the same Add button."),
        ],
      },
      {
        id: "cards-lists",
        title_ar: "الكروت والقوائم",
        title_en: "Cards & Lists",
        intro_ar: "بعض الحقول عبارة عن قائمة عناصر متكرّرة (مثل قائمة الخدمات، النقاط، الخطوات، أو بطاقات داخل قسم). تُحرَّر بأزرار إضافة وحذف — دون كتابة أي أكواد.",
        intro_en: "Some fields are a list of repeating items (like a services list, bullet points, steps, or cards inside a section). They're edited with add/remove buttons — no code at all.",
        steps: [
          cms("detail-list", "انزل إلى الحقل الذي يظهر كقائمة (مثل «الخدمات»). كل سطر عنصر مستقل بخانته.", "Scroll to the field shown as a list (e.g. “Services”). Each row is a separate item with its own box."),
          p("لإضافة عنصر: اضغط زر «إضافة». لحذف عنصر: اضغط زر الحذف بجانب سطره. الأسطر الفارغة تُحذف تلقائياً عند الحفظ.", "To add an item: click the “Add” button. To delete: click the delete button beside its row. Empty rows are dropped automatically on save."),
          p("البطاقات المركّبة (لها عنوان + وصف + أيقونة معاً) تُحرَّر كمجموعة حقول لكل بطاقة، بالعربية والإنجليزية.", "Composite cards (with a title + description + icon together) are edited as a group of fields per card, in Arabic and English."),
          p("شكل البطاقة وتصميمها ثابتان للحفاظ على مظهر الموقع — أنت تتحكّم في المحتوى فقط، لا التصميم.", "A card's shape and design are fixed to keep the site consistent — you control the content only, not the design."),
        ],
      },
      {
        id: "buttons-links",
        title_ar: "الأزرار والروابط",
        title_en: "Buttons & Links",
        intro_ar: "بعض العناصر لها نص زر ووجهة (الرابط الذي يفتح عند الضغط).",
        intro_en: "Some items have a button label and a destination (the link that opens on click).",
        steps: [
          cms("detail-button", "في محرّر العنصر: حقل «نص الزر» أو «العنوان» هو الكلمات الظاهرة على الزر — اكتبها بالعربية والإنجليزية.", "In the item editor: the “Button label” or “Title” field is the words shown on the button — write them in Arabic and English."),
          p("حقل «الرابط» أو «القيمة» يحدّد الوجهة: رابط داخلي في الموقع يبدأ بـ / مثل ‎/about، أو رابط خارجي كامل يبدأ بـ https://‎.", "The “Link” or “Value” field sets the destination: an internal link starting with / like /about, or a full external link starting with https://."),
          p("لروابط التواصل الاجتماعي والقائمة العلوية والفوتر، حقل «القيمة» هو عنوان الرابط.", "For social links and the top/footer menus, the “Value” field is the link address."),
        ],
      },
      {
        id: "numbers",
        title_ar: "الأرقام والإحصائيات",
        title_en: "Numbers & Statistics",
        steps: [
          cms("detail-number", "أرقام الإنجاز (مثل «+30 أخصائي») تُدار من قسم «أرقام الإنجاز». كل رقم عنصر له «القيمة» (الرقم) و«التسمية» (وصفه).", "Achievement numbers (like “+30 specialists”) are managed from the “Achievement Numbers” area. Each is an item with a “Value” (the number) and a “Label” (its description)."),
          p("اكتب الرقم في حقل «القيمة» (يمكن أن يتضمّن + أو نصاً)، والوصف في حقل «التسمية» بالعربية والإنجليزية.", "Type the number in the “Value” field (it may include + or text), and the description in the “Label” field in Arabic and English."),
          p("لإضافة رقم جديد اضغط «إضافة رقم إنجاز». ولإخفاء رقم بدل حذفه (إن أردت إرجاعه لاحقًا) اجعله «مخفي» — والحالة تُضبط من داخل المحرّر في مجموعة «الإعدادات»، كما هو مشروح في قسم «الترتيب والنشر والإخفاء».", "To add a new number click “Add Achievement Number”. To hide one instead of deleting it (if you may restore it later) set it to “Hidden” — the status is set inside the editor in the “Settings” group, as explained in “Ordering, Publishing & Hiding”."),
        ],
      },
      {
        id: "order-publish",
        title_ar: "الترتيب والنشر والإخفاء",
        title_en: "Ordering, Publishing & Hiding",
        steps: [
          cms("detail-list-rows", "الترتيب: استخدم سهمَي الأعلى/الأسفل بجانب العنصر في القائمة. الترتيب هنا هو نفسه ترتيب الظهور على الموقع.", "Order: use the up/down arrows next to an item in the list. The order here is the same order shown on the site."),
          p("النشر/الإخفاء: كل عنصر له حالة «منشور» (يظهر للزوّار) أو «مخفي» (لا يظهر). لتغييرها: افتح العنصر بزر «تعديل»، وفي المحرّر انزل إلى مجموعة «الإعدادات» بالأسفل، وستجد خانة/مفتاح «منشور» — فعّله أو أطفئه ثم احفظ.", "Publish/Hide: each item has a “Published” status (visible to visitors) or “Hidden” (not shown). To change it: open the item with “Edit”, and in the editor scroll to the “Settings” group at the bottom — you'll find a “Published” checkbox/toggle; turn it on or off, then save."),
          p("مهم: الشارة الملوّنة بجانب العنصر في القائمة (خضراء «منشور» / برتقالية «مخفي») هي للعرض فقط لتعرف حالته بنظرة — لا يمكنك الضغط عليها لتغيير الحالة، بل تُغيَّر من داخل المحرّر كما في الخطوة السابقة.", "Important: the coloured badge beside an item in the list (green “Published” / amber “Hidden”) is display-only so you can see its state at a glance — you can't click it to change the state; you change it inside the editor as in the previous step."),
          p("الإخفاء أفضل من الحذف عندما تريد إيقاف عنصر مؤقتاً مع إمكانية إرجاعه لاحقاً.", "Hiding is better than deleting when you want to pause an item temporarily but keep the option to restore it."),
        ],
      },
      {
        id: "bilingual",
        title_ar: "الكتابة بلغتين (عربي وإنجليزي)",
        title_en: "Writing in Two Languages (Arabic & English)",
        intro_ar: "الموقع بنسختين: عربية وإنجليزية. أغلب الحقول لها خانتان جنباً إلى جنب.",
        intro_en: "The site has two versions: Arabic and English. Most fields have two boxes side by side.",
        steps: [
          cms("editor", "الخانة العربية والخانة الإنجليزية تظهران بشارة «Arabic» و«English». املأ الاثنتين حتى يظهر المحتوى صحيحاً في نسختَي الموقع.", "The Arabic and English boxes are marked with “Arabic” and “English” badges. Fill both so the content shows correctly in both site versions."),
          p("الأسماء العلمية (أسماء أشخاص أو أماكن) يمكن تركها كما هي إن لم يكن لها مقابل، لكن العناوين والنصوص العامة يُفضّل ترجمتها.", "Proper names (people or places) can stay as they are if they have no equivalent, but general titles and texts are best translated."),
          p("لمعاينة النسخة الإنجليزية من الموقع، بدّل لغة الموقع من زر اللغة في الموقع نفسه (منفصل عن لغة اللوحة).", "To preview the English site, switch the site language from the language button on the site itself (separate from the panel language)."),
        ],
      },
      {
        id: "save-preview",
        title_ar: "الاكتمال والحفظ والمعاينة والاسترجاع",
        title_en: "Completion, Saving, Preview & Restore",
        steps: [
          p("شريط «نسبة الاكتمال» أعلى المحرّر يوضّح كم حقلاً أساسياً تبقّى، ويكتب أسماء «الحقول الناقصة». حاول ملء الحقول الأساسية المذكورة — ولا يلزم الوصول إلى 100% لكي يعمل العنصر.", "The “Completion” bar at the top shows how many essential fields remain and lists the “Missing” fields. Try to fill the listed essential fields — you don't have to reach 100% for the item to work."),
          p("«حفظ التعديلات» يعمل فقط عند وجود تغيير فعلي. بعد الحفظ تظهر رسالة «تم الحفظ بنجاح ✓» ويظهر التعديل على الموقع خلال لحظات.", "“Save Changes” is active only when there's a real change. After saving, a “Saved successfully ✓” message appears and the change shows on the site within moments."),
          p("زر «معاينة التعديلات» يفتح الصفحة الحقيقية بتعديلاتك الحالية قبل الحفظ — لتتأكّد من الشكل النهائي. (يظهر فقط للعناصر المحفوظة مسبقًا، لا أثناء إنشاء عنصر جديد.)", "The “Preview changes” button opens the real page with your current unsaved changes — to check the final look before saving. (It appears only for already-saved items, not while creating a new one.)"),
          p("«تجاهل التعديلات» يرجّع الحقول لآخر نسخة محفوظة. «استرجاع النسخة الافتراضية» يعيد العنصر لمحتواه الأصلي بالكامل، ويظهر فقط للعناصر الأصلية الجاهزة مع الموقع لا لما أضفته أنت (استخدمه بحذر).", "“Discard changes” reverts to the last saved version. “Restore Default” resets the item to its original content entirely, and appears only for the original items shipped with the site, not ones you added (use with care)."),
          p("الحقول التقنية النادرة (مثل المعرّف الداخلي) تُملأ تلقائياً وتبقى مخفيّة ما دامت فارغة — لا تحتاج للتعامل معها عادةً.", "Rare technical fields (like the internal identifier) are filled automatically and stay hidden while empty — you normally don't deal with them."),
        ],
      },
    ],
  },

  // ==================== الجزء 3: الإعدادات والطلبات ====================
  {
    id: "admin",
    title_ar: "إعدادات الموقع والطلبات",
    title_en: "Site Settings & Requests",
    sections: [
      {
        id: "settings",
        roles: IT,
        title_ar: "إعدادات الموقع",
        title_en: "Site Settings",
        steps: [
          vid("site-settings", "شاهد جولة في «إعدادات الموقع»: بيانات التواصل ← رقم الواتساب ← روابط التواصل الاجتماعي ← «معاينة التعديلات» ← «حفظ التعديلات».", "Watch a tour of “Site Settings”: contact details → the WhatsApp number → social links → “Preview changes” → “Save changes”."),
          cms("settings", "[صفحة «إعدادات الموقع»](/cms/settings) تجمع البيانات العامة الظاهرة في أعلى وأسفل كل صفحات الموقع في مكان واحد. تحتوي على:", "[The “Site Settings” page](/cms/settings) gathers in one place the global data shown at the top and bottom of every site page. It holds:", undefined, undefined, [
            ["اللوجو ووصف المركز في الفوتر.", "The logo and the center description in the footer."],
            ["البريد الإلكتروني والرقم الموحّد ورقم خدمة العملاء ورقم الواتساب.", "The email, unified number, customer-service number and WhatsApp number."],
            ["الفرع الرئيسي.", "The main branch."],
            ["روابط التواصل الاجتماعي (X، إنستغرام، تيك توك).", "Social links (X, Instagram, TikTok)."],
            ["نصوص زرّي الالتحاق والتواصل، وعناوين أعمدة الفوتر، ونص حقوق النشر.", "The admission and contact button labels, the footer column headings, and the copyright text."],
          ]),
          p("مثال مهم: حقل رقم الواتساب يتحكّم في كل أزرار الواتساب على مستوى الموقع كله — غيّره من هنا مرة واحدة فيتغيّر في كل مكان.", "Key example: the WhatsApp field controls every WhatsApp button across the whole site — change it here once and it changes everywhere."),
          p("عناوين بطاقات التواصل الثلاث في صفحة التواصل تُحرَّر من [صفحة «التواصل»](/cms/contact#block-info) نفسها، أمّا الأرقام والبريد بداخلها فمن هنا.", "The three contact-card titles on the contact page are edited from [the “Contact” page](/cms/contact#block-info) itself; the numbers and email inside them come from here."),
          p("اضغط «حفظ التعديلات» بعد التعديل ليسري التغيير على كل الصفحات فوراً. و«استرجاع النسخة الافتراضية» يعيد القيم الأصلية.", "Click “Save changes” after editing so the change applies to all pages immediately. “Restore default” brings back the original values."),
        ],
      },
      {
        id: "users",
        roles: IT,
        title_ar: "المستخدمون والصلاحيات",
        title_en: "Users & Permissions",
        intro_ar: "من هنا تنشئ حسابًا خاصًا لكل موظف ولكل فرع، وتحدّد ما يستطيع كل حساب رؤيته. وجود حساب لكل موظف هو ما يجعل اسمه يظهر على كل إجراء في «سجل المتابعة».",
        intro_en: "Here you create a personal account for every employee and every branch, and decide what each account can see. Having one account per employee is what makes their name appear on every action in the “Activity log”.",
        steps: [
          vid("users", "شاهد إضافة مستخدم: «إضافة مستخدم» ← البيانات والبريد الرسمي ← اختيار الدور ← حساب فرع واختيار الفرع بالبحث ← الحفظ وبيانات الدخول.", "Watch adding a user: “Add user” → details and official email → choose the role → a branch account and picking the branch by search → save and the sign-in details."),
          p("افتح [صفحة «المستخدمون والصلاحيات»](/cms/users) من أسفل القائمة الجانبية — تظهر لفريق تقنية المعلومات فقط. أعلى الصفحة شرح مختصر لكل دور، وتحته جدول كل الحسابات مع البحث.", "Open [the “Users & Permissions” page](/cms/users) from the bottom of the sidebar — it's visible to the IT team only. At the top is a short explanation of each role, and below it a table of every account, with search."),
          pl("لإضافة مستخدم اضغط «إضافة مستخدم» واملأ:", "To add a user, click “Add user” and fill in:", [
            ["اسم الموظف — هذا الاسم يظهر في سجل المتابعة على كل إجراء يقوم به.", "Employee name — this is the name shown in the activity log on every action they take."],
            ["اسم المستخدم — للدخول، بالأحرف الإنجليزية الصغيرة (مثل cs.mona)، ولا يمكن تغييره لاحقًا.", "Username — for signing in, in lowercase English letters (e.g. cs.mona), and it can't be changed later."],
            ["البريد الإلكتروني الرسمي — إلزامي، وعليه يصل رابط «نسيت كلمة المرور». ولا يتكرر بين حسابين.", "Official email — required; the “Forgot password” link is sent to it. It can't be shared by two accounts."],
          ]),
          pl("ثم اختر الدور من البطاقات الأربع — وكل بطاقة مكتوب فيها ما يستطيعه هذا الدور:", "Then choose the role from the four cards — each card says what that role can do:", [
            ["فريق تقنية المعلومات (IT) — صلاحية كاملة، وإدارة المستخدمين والإعدادات.", "IT team — full access, plus users and settings."],
            ["فريق خدمة العملاء — متابعة الرسائل والشكاوى وطلبات الالتحاق ونتائج التقييم، بدون حذف.", "Customer Service — follow up messages, complaints, admission requests and assessment results, no deleting."],
            ["فريق التسويق — محتوى الموقع فقط، بدون بيانات العملاء.", "Marketing — site content only, no customer data."],
            ["حساب فرع — طلبات الالتحاق الخاصة بفرع واحد. عند اختياره تظهر خانة «الفرع»: ابحث فيها باسم الفرع أو المدينة، والفروع مقسّمة حسب المنطقة.", "Branch account — admission requests of one branch only. When chosen, a “Branch” box appears: search it by branch or city name; branches are grouped by region."],
          ]),
          p("كلمة المرور المبدئية تُولَّد تلقائيًا (وزر «توليد» ينشئ غيرها). بعد الحفظ تظهر بيانات الدخول أعلى الصفحة مرة واحدة فقط — أبلغها للموظف بطريقة خاصة، ثم يستطيع تغييرها من «حسابي».", "The initial password is generated automatically (the “Generate” button creates another). After saving, the sign-in details appear at the top of the page once only — share them with the employee privately; they can then change it from “My Account”."),
          pl("زر «تعديل» بجانب أي حساب يتيح لك:", "The “Edit” button beside any account lets you:", [
            ["تغيير الاسم أو البريد أو الدور أو الفرع.", "Change the name, email, role or branch."],
            ["تعيين كلمة مرور جديدة لمن نسيها ولا يملك بريدًا مسجّلًا.", "Set a new password for someone who forgot theirs and has no email saved."],
            ["إيقاف الحساب: ألغِ تحديد «الحساب فعّال» فيُمنع من الدخول فورًا. استخدم الإيقاف بدل الحذف عند مغادرة موظف، فيبقى اسمه محفوظًا على ما قام به سابقًا.", "Disable the account: untick “Account active” and sign-in is blocked immediately. Disable rather than delete when an employee leaves, so their name stays on what they did before."],
          ]),
          p("الحساب الذي يظهر بجانبه «بدون إيميل» لا يستطيع صاحبه استعادة كلمة المرور بنفسه — أضف له بريدًا رسميًا من «تعديل».", "An account marked “No email” can't recover its password on its own — add an official email to it from “Edit”."),
          p("حماية لك: لا يمكنك إيقاف حسابك أنت أو تغيير دورك بنفسك — يتمّ ذلك من حساب آخر في فريق تقنية المعلومات.", "For your protection: you can't disable your own account or change your own role — another IT account has to do it."),
        ],
        faq: [
          faq("موظف غادر العمل، هل أحذف حسابه؟", "An employee left — should I delete their account?",
              "لا، أوقفه بإلغاء تحديد «الحساب فعّال». يُمنع من الدخول فورًا، ويبقى اسمه ظاهرًا على الإجراءات التي قام بها في سجل المتابعة.",
              "No — disable it by unticking “Account active”. Sign-in is blocked immediately, and their name stays on the actions they took in the activity log.", IT),
          faq("لماذا البريد الإلكتروني إلزامي؟", "Why is the email required?",
              "لأن رابط «نسيت كلمة المرور» يُرسل إليه، فيستعيد الموظف حسابه بنفسه دون الرجوع إليك. استخدم البريد الرسمي للمركز، لا البريد الشخصي.",
              "Because the “Forgot password” link is sent to it, so the employee can recover their account without coming back to you. Use the center's official email, not a personal one.", IT),
          faq("كيف أعطي فرعًا حسابًا؟", "How do I give a branch an account?",
              "«إضافة مستخدم» ← اختر بطاقة «حساب فرع» ← اختر الفرع من القائمة (يمكنك البحث باسمه أو مدينته) ← احفظ. سيرى هذا الحساب طلبات الالتحاق الخاصة بذلك الفرع فقط.",
              "“Add user” → choose the “Branch account” card → pick the branch from the list (you can search by name or city) → save. That account will see only that branch's admission requests.", IT),
        ],
      },
      {
        id: "smtp",
        roles: IT,
        title_ar: "إعدادات البريد (SMTP): شرح كل حقل بالتفصيل",
        title_en: "Email Settings (SMTP): every field explained",
        intro_ar: "هذا القسم يشرح — بالتفصيل ومن غير أي خلفية تقنية — كيف تربط بريد شركتك بالنظام حتى يستطيع إرسال رسائله تلقائيًا (أهمّها رابط إعادة تعيين كلمة المرور). تجد هذه الإعدادات أسفل صفحة «حسابي». اضبطها مرة واحدة فقط.",
        intro_en: "This section explains — in plain, non-technical language — how to connect your company email to the system so it can send its messages automatically (chiefly the password-reset link). You'll find these settings at the bottom of the “My Account” page. You set them up just once.",
        steps: [
          at("smtp-video", vid("smtp", "شاهد الفيديو أولًا: يعرض ضبط إعدادات البريد كاملة خطوة بخطوة — اختيار المزوّد، وإدخال البريد وكلمة مرور التطبيق، وإيميلات التنبيه، ثم الحفظ وإرسال رسالة تجريبية. بعده تجد شرح كل حقل بالتفصيل. افتح الإعدادات من هنا: [«حسابي» ← إعدادات البريد](/cms/account#email-settings).", "Watch the video first: it shows the full email setup step by step — choosing the provider, entering the email and App Password, the alert emails, then saving and sending a test email. After it you'll find every field explained in detail. Open the settings here: [“My Account” → Email Settings](/cms/account#email-settings).")),
          p("ما معنى SMTP أصلًا؟ ببساطة هو «مكتب البريد» الذي يرسل رسائل النظام نيابةً عنك. الموقع لا يملك بريدًا خاصًا به، فنعطيه بيانات صندوق بريد شركتكم الرسمي ليرسل منه — تمامًا كأنك تعطي موظفًا مفتاح صندوق البريد ليضع رسائلك فيه.", "What is SMTP anyway? Simply, it's the “post office” that sends the system's emails on your behalf. The website has no mailbox of its own, so we give it your company's official mailbox details to send from — just like handing an employee the key to your mailbox so they can post your letters."),
          p("لماذا نحتاجه؟ لأن النظام يرسل رسائل مهمة تلقائيًا: أهمّها رابط «نسيت كلمة المرور» الذي يصلك على بريدك لتستعيد الدخول. بدون هذه الإعدادات، لن تصلك تلك الرسائل — لذا يُفضَّل ضبطها من اليوم الأول.", "Why do we need it? Because the system sends important emails automatically — chiefly the “Forgot password” reset link that lands in your inbox to get you back in. Without these settings, those emails won't be sent — so it's best to set it up from day one."),
          cms("smtp", "١) مفتاح التفعيل (Enable): أعلى القسم مفتاح تشغيل/إيقاف. شغّله ليعمل الإرسال. لو أطفأته، يتوقّف النظام عن إرسال أي بريد (مفيد مؤقتًا لو أردت تعطيله). في الصورة تجد القسم كاملًا كما سنشرحه حقلًا حقلًا.", "1) Enable toggle: at the top of the section is an on/off switch. Turn it on to allow sending. If you turn it off, the system stops sending any email (handy if you want to pause it temporarily). The image shows the whole section, which we'll explain field by field."),
          p("٢) مزوّد البريد (Provider): قائمة تختار منها نوع بريدك — Gmail، أو Outlook/Office365، أو cPanel/بريد الاستضافة، أو «مخصّص». بمجرد اختيارك، يضبط النظام الخادم والمنفذ والتشفير تلقائيًا نيابةً عنك، فلا تقلق بشأن الأرقام التقنية.", "2) Provider: a dropdown where you pick your email type — Gmail, Outlook/Office365, cPanel/hosting mail, or “Custom”. Once you choose, the system sets the host, port, and encryption automatically for you, so you don't need to worry about the technical numbers."),
          at("smtp-host", p("٣) خادم SMTP (Host): هو عنوان «مكتب البريد» الذي يرسل منه بريدك. عند اختيار Gmail أو Outlook يُملأ تلقائيًا ويظهر مقفلًا (لا تعدّله). في وضع cPanel أو «مخصّص» تكتب أنت اسم خادم بريدك (يوفّره لك مزوّد الاستضافة، مثل: hs38.name.tools).", "3) SMTP host: the address of the “post office” your email sends from. For Gmail or Outlook it's filled in automatically and shown locked (don't edit it). In cPanel or “Custom” mode you type your mail server's name (your hosting provider gives it to you, e.g. hs38.name.tools).")),
          p("٤) المنفذ (Port) والتشفير (Security): المنفذ رقم يشبه «رقم الباب» الذي تدخل منه الرسالة لمكتب البريد، والتشفير هو ما يحمي الرسالة أثناء إرسالها. في وضع Gmail/Outlook/cPanel يُضبطان تلقائيًا (تراهما مكتوبين تحت الحقل، مثل: المنفذ 587 · تشفير TLS). لا تظهر خانتا المنفذ والتشفير للتعديل إلا في الوضع «المخصّص» فقط، وحينها يعطيك مزوّد بريدك القيم الصحيحة.", "4) Port and Security: the port is like the “door number” the message enters the post office through, and security is what protects the message in transit. In Gmail/Outlook/cPanel mode they're set automatically (shown under the field, e.g. port 587 · TLS). The port and security boxes only appear for editing in “Custom” mode — and there your mail provider gives you the correct values."),
          p("لماذا يظهر المنفذ أحيانًا كرقم مختلف (587 أو 465)؟ كل نوع تشفير له «باب» مختلف: 587 يُستخدم مع تشفير TLS، و465 مع تشفير SSL. النظام يختار الصحيح تلقائيًا حسب المزوّد، فلا داعي لحفظ هذه الأرقام.", "Why does the port sometimes show a different number (587 or 465)? Each encryption type uses a different “door”: 587 goes with TLS, and 465 with SSL. The system picks the right one automatically per provider, so there's no need to memorize these numbers."),
          p("٥) اسم المستخدم (الإيميل): هو عنوان بريد شركتكم الكامل الذي ستُرسَل منه الرسائل، مثل: info@company.com. اكتبه كاملًا وبشكل صحيح.", "5) Username (email): your company's full email address that messages will be sent from, e.g. info@company.com. Type it in full and correctly."),
          at("smtp-app-password", p("٦) كلمة مرور التطبيق (App Password): وهنا أهم نقطة — في Gmail و Outlook لا تضع كلمة مرور بريدك العادية، بل «كلمة مرور تطبيق» خاصة تُنشئها لهذا الغرض. الخطوات التالية تشرح كيف تحصل عليها. (في cPanel/بريد الاستضافة تضع كلمة مرور البريد العادية.)", "6) App Password: this is the most important point — for Gmail and Outlook you do NOT use your normal email password, but a special “app password” you generate for this purpose. The next steps explain how to get it. (For cPanel/hosting mail you use the normal mailbox password.)")),
          p("لماذا كلمة مرور تطبيق وليست كلمتك العادية؟ لأن Google و Microsoft يمنعان البرامج الخارجية من استخدام كلمة مرورك الأساسية (لحمايتها). فتُنشئ كلمة بديلة مخصّصة لهذا النظام فقط — ولو ألغيتها يومًا لا تتأثر كلمة مرور بريدك الأصلية.", "Why an app password and not your normal one? Because Google and Microsoft block outside programs from using your main password (to protect it). So you generate a substitute dedicated to this system only — and if you ever revoke it, your real email password is unaffected."),
          at("smtp-gmail", pl("كيف تحصل على كلمة مرور التطبيق من Gmail؟ اتبع هذه الخطوات بالترتيب:", "How to get an App Password from Gmail? Follow these steps in order:", [
            ["فعّل «التحقّق بخطوتين» على حسابك في Google أولًا — وهو إجباري. تجده في [إعدادات أمان Google](https://myaccount.google.com/security).", "First turn on “2-Step Verification” on your Google account — it's required. You'll find it in [Google security settings](https://myaccount.google.com/security)."],
            ["افتح صفحة [كلمات مرور التطبيقات في Google](https://myaccount.google.com/apppasswords).", "Open the [Google App Passwords page](https://myaccount.google.com/apppasswords)."],
            ["اكتب اسمًا يميّز هذا الاستخدام (مثل: موقع عبور) ثم اضغط «إنشاء».", "Type a name to identify this use (e.g. Oboor site), then click “Create”."],
            ["ستظهر كلمة من ٤ مجموعات × ٤ أحرف. انسخها والصقها في خانة «كلمة مرور التطبيق» في [صفحة «حسابي»](/cms/account#email-settings) (المسافات لا تؤثّر، يحذفها النظام تلقائيًا).", "A password of 4 groups × 4 characters appears. Copy it and paste it into the “App Password” box on [the “My Account” page](/cms/account#email-settings) (spaces don't matter — the system removes them automatically)."],
            ["تنبيه: تظهر كلمة مرور التطبيق مرة واحدة فقط. لو أُغلقت النافذة قبل نسخها، احذفها وأنشئ واحدة جديدة.", "Note: the App Password is shown only once. If the window closes before you copy it, delete it and create a new one."],
            ["لو غيّرت كلمة مرور حساب Google نفسه، تُلغى كل كلمات مرور التطبيقات تلقائيًا — وعندها أنشئ واحدة جديدة وضعها في اللوحة.", "If you change the Google account's own password, all App Passwords are revoked automatically — then create a new one and enter it in the panel."],
          ])),
          at("smtp-outlook", pl("كيف تحصل عليها من Outlook / Office365؟ اتبع هذه الخطوات:", "How to get it from Outlook / Office365? Follow these steps:", [
            ["افتح صفحة [أمان حساب Microsoft](https://account.microsoft.com/security).", "Open the [Microsoft account security page](https://account.microsoft.com/security)."],
            ["ادخل إلى «خيارات الأمان المتقدّمة» وفعّل «التحقّق بخطوتين».", "Go into “Advanced security options” and turn on “Two-step verification”."],
            ["افتح «كلمات مرور التطبيقات» ثم اضغط «إنشاء كلمة مرور تطبيق جديدة».", "Open “App passwords”, then click “Create a new app password”."],
            ["انسخ الكلمة الظاهرة والصقها في خانة «كلمة مرور التطبيق» في اللوحة.", "Copy the shown password and paste it into the “App Password” box in the panel."],
            ["ملاحظة: بعض حسابات Office365 المؤسسية تديرها إدارة تقنية شركتكم — لو لم تجد الخيار فاطلب منهم تفعيله.", "Note: some corporate Office365 accounts are managed by your company's IT — if you don't see the option, ask them to enable it."],
          ])),
          p("ملاحظة أمان مهمة: كلمة مرور التطبيق تُحفظ ولا تظهر مرة أخرى بعد الحفظ (تراها كنقاط ••••••). هذا مقصود لحمايتها. لو احتجت تغييرها لاحقًا، اكتب الجديدة فوقها واحفظ.", "Important security note: the app password is stored and never shown again after saving (you'll see it as dots ••••••). That's intentional, to protect it. If you need to change it later, type the new one over it and save."),
          p("٧) اسم المُرسِل الظاهر (Sender name): الاسم الذي يظهر للمستقبِل كمُرسِل للرسالة، مثل: «مركز عبور للرعاية والتأهيل». اختياري لكنه يعطي انطباعًا احترافيًا.", "7) Sender display name: the name recipients see as the sender, e.g. “Oboor Center”. Optional, but it looks professional."),
          p("٨) عنوان المُرسِل (From) — اختياري: لو أردت أن تظهر الرسائل كأنها من عنوان مختلف عن اسم المستخدم، اكتبه هنا. لو تركته فارغًا، يستخدم النظام نفس اسم المستخدم تلقائيًا — وهذا هو الأنسب في معظم الحالات.", "8) From address — optional: if you want messages to appear from a different address than the username, type it here. Left blank, the system uses the username automatically — which is best in most cases."),
          at("smtp-notify", pl("٩) إيميلات التنبيه بالطلبات الجديدة — اختياري: اكتب هنا البريد الرسمي لفريق خدمة العملاء أو فريق التقنية (ولأكثر من بريد افصل بينها بفاصلة). عند وصول أي رسالة أو شكوى أو طلب التحاق جديد تصل إلى هذه العناوين رسالة تنبيه فيها الرقم المرجعي واسم صاحب الطلب والفرع ورابط فتحه في اللوحة — دون رقم الجوال أو نص الرسالة، حفاظًا على خصوصية البيانات.", "9) New-request alert emails — optional: enter the official email of the Customer Service or IT team (separate several emails with commas). Whenever a new message, complaint or admission request arrives, these addresses get an alert with the reference number, the sender's name, the branch and a link to open it in the panel — without the phone number or message text, to protect personal data.", [
            ["يصل التنبيه مع كل: رسالة تواصل، وشكوى، وطلب التحاق جديد.", "An alert is sent for every new: contact message, complaint and admission request."],
            ["لا يُرسل تنبيه لنتائج التقييم أو طلبات التوظيف — تجدها في صفحاتها داخل اللوحة.", "No alert is sent for assessment results or job applications — you'll find them on their own pages in the panel."],
            ["شرط وصول التنبيه: أن يكون «تفعيل إرسال البريد» مشغّلًا وأن تنجح الرسالة التجريبية. لو فشل الاختبار فلن يصل أي تنبيه.", "For alerts to arrive, “Enable email sending” must be on and the test email must succeed. If the test fails, no alert will arrive."],
          ])),
          at("smtp-test", pl("١٠) احفظ ثم اختبر: خطوتان أخيرتان للتأكّد أن كل شيء يعمل. يمكنك فتح الإعدادات مباشرةً من هنا: [«حسابي» ← إعدادات البريد](/cms/account#email-settings).", "10) Save then test: two final steps to confirm everything works. You can open the settings directly here: [“My Account” → Email Settings](/cms/account#email-settings).", [
            ["بعد تعبئة الحقول اضغط «حفظ إعدادات البريد».", "After filling the fields, click “Save email settings”."],
            ["في مربّع «إرسال رسالة تجريبية» اكتب بريدك واضغط «إرسال اختبار».", "In the “Send a test email” box, type your email and click “Send test”."],
            ["إن وصلتك الرسالة خلال دقيقة فكل شيء يعمل (تحقّق من مجلد الرسائل غير المرغوبة أيضًا). وإن ظهر خطأ فراجع [حلول الأخطاء الشائعة](#smtp-errors) أدناه.", "If it arrives within a minute, everything works (check the spam folder too). If an error shows, see [common errors and fixes](#smtp-errors) below."],
          ])),
          at("smtp-errors", pl("حلول الأخطاء الشائعة عند الإرسال التجريبي:", "Common errors when sending the test email, and how to fix them:", [
            ["«رفض خادم البريد تسجيل الدخول» (وقد تظهر في الأنظمة القديمة بالإنجليزية: Connection unexpectedly closed أو Authentication failed): كلمة مرور التطبيق غير صحيحة أو أُلغيت. أنشئ كلمة مرور تطبيق جديدة من [صفحة كلمات مرور التطبيقات في Google](https://myaccount.google.com/apppasswords)، والصقها في الخانة، واحفظ، ثم أعد الاختبار.", "“The mail server refused the login” (older versions may show it in English: Connection unexpectedly closed or Authentication failed): the App Password is wrong or revoked. Create a new App Password from [the Google App Passwords page](https://myaccount.google.com/apppasswords), paste it in, save, and test again."],
            ["تأكّد أن «اسم المستخدم» هو نفس البريد الذي أنشأت منه كلمة مرور التطبيق — كلمة المرور تعمل مع حسابها فقط.", "Make sure the “Username” is the same email you created the App Password from — the password only works with its own account."],
            ["لو لم تجد صفحة كلمات مرور التطبيقات في Google: «التحقّق بخطوتين» غير مفعّل، أو أن الحساب تابع لمؤسسة منعت هذا الخيار — اطلب تفعيله من مسؤول Google Workspace في شركتكم.", "If you can't find the App Passwords page in Google: 2-Step Verification is off, or the account belongs to an organization that blocked this option — ask your Google Workspace admin to enable it."],
            ["«تعذّر الاتصال بخادم البريد»: عنوان الخادم أو المنفذ غير صحيح (في الوضع المخصّص أو cPanel). راجع البيانات مع مزوّد الاستضافة.", "“Could not connect to the mail server”: the host or port is wrong (in Custom or cPanel mode). Check the details with your hosting provider."],
            ["«رفض الخادم عنوان المستلم»: البريد المكتوب في خانة الاختبار غير صحيح — راجعه وأعد المحاولة.", "“The server refused the recipient address”: the email typed in the test box is invalid — check it and try again."],
          ])),
        ],
        faq: [
          faq("جرّبت الإرسال وظهر خطأ «رفض خادم البريد تسجيل الدخول»، ماذا أفعل؟", "I tried sending and got “The mail server refused the login” — what now?",
              "غالبًا كلمة مرور التطبيق غير صحيحة أو أُلغيت (تُلغى تلقائيًا لو تغيّرت كلمة مرور حساب Google). أنشئ كلمة مرور تطبيق جديدة ([الخطوات هنا](#smtp-gmail))، الصقها في الخانة، احفظ، ثم جرّب الاختبار مرة أخرى. تأكّد أيضًا أن اسم المستخدم هو نفس البريد الذي أنشأت منه كلمة المرور.",
              "Usually the App Password is wrong or revoked (it's revoked automatically if the Google account password changes). Create a new App Password ([steps here](#smtp-gmail)), paste it in, save, then run the test again. Also make sure the username is the same email you created the password from."),
          faq("هل تصلني رسالة تنبيه بكل شكوى جديدة؟", "Do I get an alert email for every new complaint?",
              "نعم — كل شكوى أو رسالة تواصل أو طلب التحاق جديد يُرسَل عنه تنبيه إلى «إيميلات التنبيه»، بشرط أن يكون إرسال البريد مفعّلًا وأن تنجح الرسالة التجريبية. نتائج التقييم وطلبات التوظيف لا يُرسل عنها تنبيه. ([التفاصيل](#smtp-notify))",
              "Yes — every new complaint, contact message or admission request sends an alert to the “alert emails”, provided email sending is enabled and the test email succeeds. Assessment results and job applications don't send alerts. ([Details](#smtp-notify))"),
          faq("هل أستخدم بريدي الشخصي أم بريد الشركة؟", "Should I use my personal email or the company's?",
              "استخدم بريد الشركة الرسمي دائمًا (مثل info@company.com). فرسائل النظام — كإعادة تعيين كلمة المرور — يجب أن تصل من جهة الشركة لا من شخص، وهذا أكثر احترافية وأمانًا وثباتًا على المدى الطويل.",
              "Always use the company's official email (e.g. info@company.com). System emails — like password reset — should come from the organization, not an individual; it's more professional, secure, and stable long-term."),
          faq("اخترت المزوّد لكن لا أرى خانتي المنفذ والتشفير؟", "I picked a provider but I don't see the port and security boxes?",
              "هذا طبيعي ومقصود. في أوضاع Gmail و Outlook و cPanel يضبط النظام المنفذ والتشفير تلقائيًا (تراهما مكتوبين كنصّ تحت خانة الخادم). تظهر الخانتان للتعديل في الوضع «المخصّص» فقط.",
              "That's normal and intended. In Gmail, Outlook, and cPanel modes the system sets port and security automatically (shown as text under the host box). The editable boxes only appear in “Custom” mode."),
          faq("هل يجب أن أضبط هذا الإعداد أكثر من مرة؟", "Do I have to set this up more than once?",
              "لا. تضبطه مرة واحدة ويبقى محفوظًا. تحتاج العودة إليه فقط لو غيّرت بريد الشركة أو ألغيت كلمة مرور التطبيق القديمة.",
              "No. You set it up once and it stays saved. You only return to it if you change the company email or revoke the old app password."),
        ],
      },
      {
        id: "submissions",
        roles: REQUESTS,
        title_ar: "الطلبات والرسائل: العرض والفلترة والتصدير",
        title_en: "Requests & Messages: View, Filter, Export",
        intro_ar: "كل ما يرسله الزوّار من نماذج الموقع يصلك هنا للقراءة والمتابعة. هذا القسم يشرح القوائم والبحث والتصدير، وطريقة المتابعة نفسها في القسم التالي «متابعة الطلبات حتى الإغلاق».",
        intro_en: "Everything visitors send through the site's forms arrives here for reading and follow-up. This section covers the lists, search and export; the follow-up itself is in the next section, “Following Requests Through to Closing”.",
        steps: [
          only(CS, cms("submissions-admission", "افتح النوع الذي تريده من مجموعة «الطلبات والرسائل»: [رسائل التواصل](/cms/submissions/contact) · [الشكاوى](/cms/submissions/complaint) · [طلبات الالتحاق](/cms/submissions/admission) · [نتائج التقييم](/cms/submissions/assessment). يظهر كل شيء الأحدث أولاً، مع بحث وفلاتر (الفترة، الفرع، النوع، الحالة).", "Open the type you want from the “Requests & Messages” group: [Contact Messages](/cms/submissions/contact) · [Complaints](/cms/submissions/complaint) · [Admission Requests](/cms/submissions/admission) · [Assessment Results](/cms/submissions/assessment). Everything shows newest-first, with search and filters (period, branch, type, status).")),
          only(IT, cms("submissions-admission", "افتح النوع الذي تريده من مجموعة «الطلبات والرسائل»: [رسائل التواصل](/cms/submissions/contact) · [الشكاوى](/cms/submissions/complaint) · [طلبات الالتحاق](/cms/submissions/admission) · [طلبات التوظيف](/cms/submissions/career) · [نتائج التقييم](/cms/submissions/assessment). يظهر كل شيء الأحدث أولاً، مع بحث وفلاتر (الفترة، الفرع، النوع، الحالة).", "Open the type you want from the “Requests & Messages” group: [Contact Messages](/cms/submissions/contact) · [Complaints](/cms/submissions/complaint) · [Admission Requests](/cms/submissions/admission) · [Job Applications](/cms/submissions/career) · [Assessment Results](/cms/submissions/assessment). Everything shows newest-first, with search and filters (period, branch, type, status).")),
          p("يمكنك البحث بالرقم المرجعي (مثل MSG-00012) الذي يذكره لك العميل في اتصاله، فيظهر طلبه مباشرة.", "You can search by the reference number (e.g. MSG-00012) the customer quotes on the phone, and their request shows up directly."),
          p("الأرقام أعلى كل صفحة تعرض: الإجمالي · آخر ٧ أيام · اليوم — اضغط أيّها لفلترة القائمة بنفس الفترة.", "The numbers at the top of each page show: total · last 7 days · today — click one to filter the list to that period."),
          pl("في «رسائل التواصل» القائمة على جهة وتفاصيل الرسالة المختارة على الجهة الأخرى. نوع الرسالة يحدّده الزائر:", "In “Contact Messages” the list is on one side and the selected message's details on the other. The visitor picks the message type:", [
            ["«خدمة» — استفسار أو طلب خدمة.", "“Service” (خدمة) — an enquiry or service request."],
            ["«مقترح» — اقتراح لتحسين الخدمة.", "“Suggestion” (مقترح) — an idea to improve the service."],
            ["«حماية المستفيد» — البلاغات والشكاوى. هذه لا تظهر هنا، بل تنتقل تلقائيًا إلى قسم [«الشكاوى»](/cms/submissions/complaint) المستقل برقم يبدأ بـ CMP.", "“Beneficiary Protection” (حماية المستفيد) — reports and complaints. These don't show here; they move automatically to the separate [“Complaints”](/cms/submissions/complaint) section with a number starting CMP."],
          ]),
          cms("detail-submission", "في الطلبات اضغط زر «عرض التفاصيل» (العين) لأي طلب لفتح كل بياناته. وتجد أزرار مراسلة سريعة: إيميل وواتساب و«نسخ الرقم».", "In requests, click the “View details” (eye) button on any request to open all its data. There are also quick contact buttons: email, WhatsApp and “Copy number”."),
          only(IT, p("في طلبات التوظيف يظهر زر لفتح ملف السيرة الذاتية المرفق.", "Job applications also show a button to open the attached CV file.")),
          p("زر «تصدير» ينزّل الطلبات كملف تفتحه بـ Excel — مناسب للتقارير والأرشفة.", "The “Export” button downloads the requests as a file you can open in Excel — handy for reports and archiving."),
          p("بيانات الطلبات هي ما كتبه الزائر، لذلك تظهر بلغته كما أرسلها.", "Request data is what the visitor typed, so it appears in their language as sent."),
          only(IT, p("يمكنك حذف طلب من زر «حذف» بعد التأكيد — الحذف نهائي.", "You can delete a request via “Delete” after confirming — deletion is permanent.")),
          only(CS, p("لا يمكن حذف الطلبات من حساب خدمة العملاء — لو احتجت حذف طلب (مثلًا مكرّر أو تجريبي) اطلبه من فريق تقنية المعلومات.", "Requests can't be deleted from the Customer Service account — if one needs deleting (e.g. a duplicate or test), ask the IT team.")),
        ],
      },
      {
        id: "tickets",
        roles: REQUESTS,
        title_ar: "متابعة الطلبات حتى الإغلاق (نظام التذاكر)",
        title_en: "Following Requests Through to Closing (Tickets)",
        intro_ar: "كل رسالة أو شكوى أو طلب التحاق أو نتيجة تقييم أصبحت «تذكرة»: لها رقم مرجعي، وحالة، وموظف مسؤول، وسجلّ يحفظ كل ما تمّ عليها باسم من قام به.",
        intro_en: "Every message, complaint, admission request and assessment result is now a “ticket”: it has a reference number, a status, an assigned employee, and a log that keeps everything done on it under the name of whoever did it.",
        steps: [
          vid("tickets", "شاهد متابعة رسالة كاملة: فتح الرسالة ← إسنادها ← «قيد المعالجة» ← الرد عبر واتساب ← ملاحظة داخلية ← سجل المتابعة ← الإغلاق ومدة الإغلاق.", "Watch a full follow-up: open the message → assign it → “In progress” → reply via WhatsApp → internal note → activity log → close it, with the time to close."),
          pl("الرقم المرجعي يخبرك بنوع الطلب من أول حروفه، ويظهر للعميل بعد الإرسال ليتابع به معكم:", "The reference number tells you the request type from its first letters, and the customer sees it after sending so they can follow up with you:", [
            ["MSG — رسالة تواصل (استفسار أو مقترح).", "MSG — a contact message (enquiry or suggestion)."],
            ["CMP — شكوى («حماية المستفيد»).", "CMP — a complaint (“Beneficiary Protection”)."],
            ["REG — طلب التحاق (تسجيل).", "REG — an admission (registration) request."],
            ["ASM — نتيجة تقييم.", "ASM — an assessment result."],
          ]),
          pl("حالات الطلب:", "Request statuses:", [
            ["«جديد» — وصل ولم يبدأ أحد العمل عليه.", "“New” — arrived and nobody has started on it yet."],
            ["«قيد المعالجة» — هناك موظف يتابعه الآن.", "“In progress” — an employee is working on it now."],
            ["«مغلق» — انتهى الطلب، ويُحسب «مدة الإغلاق» تلقائيًا من وقت وصوله.", "“Closed” — the request is done, and the “Time to close” is calculated automatically from when it arrived."],
          ]),
          p("افتح أي طلب، وستجد تحت تفاصيله خانة «المتابعة» — فيها يتمّ كل العمل على الطلب.", "Open any request and you'll find the “Follow-up” box under its details — that's where all the work on the request happens."),
          pl("خطوات المتابعة المعتادة:", "The usual follow-up steps:", [
            ["«الموظف المسؤول»: أسند الطلب لنفسك أو لزميل، ليعرف الجميع من يتابعه.", "“Assigned to”: assign the request to yourself or a colleague, so everyone knows who's on it."],
            ["«الحالة»: غيّرها إلى «قيد المعالجة» عند البدء.", "“Status”: change it to “In progress” when you start."],
            ["«رد على العميل»: اكتب الرد واختر طريقته، ثم «تسجيل الرد».", "“Reply to customer”: write the reply and choose how it was sent, then “Log reply”."],
            ["«ملاحظة داخلية»: لما يحتاج زملاؤك معرفته — لا تظهر للعميل أبدًا.", "“Internal note”: for what your colleagues need to know — never shown to the customer."],
            ["عند الانتهاء غيّر الحالة إلى «مغلق».", "When finished, change the status to “Closed”."],
          ]),
          pl("طرق الرد:", "Reply methods:", [
            ["واتساب — تُفتح المحادثة مع العميل والرد مكتوب جاهزًا، فتضغط «إرسال» في واتساب، ويُسجَّل الرد في السجل.", "WhatsApp — the chat with the customer opens with your reply already typed; you press “Send” in WhatsApp, and the reply is logged."],
            ["اتصال هاتفي — بعد المكالمة اكتب ملخّص ما قلته، ليبقى مسجّلًا.", "Phone call — after the call, write a summary of what you said so it's on record."],
            ["البريد الإلكتروني — يُرسَل الرد فعليًا من بريد المركز، إذا كان للعميل بريد وكانت إعدادات البريد مفعّلة.", "Email — the reply is actually sent from the center's email, if the customer gave an email and email settings are enabled."],
          ]),
          p("«سجل المتابعة» أسفل الخانة يعرض كل ما تمّ على الطلب: من أسنده، ومن غيّر حالته، ومن ردّ وبأي طريقة، مع الوقت — مرتّبًا من الأحدث.", "The “Activity log” at the bottom shows everything done on the request: who assigned it, who changed its status, who replied and how, with the time — newest first."),
          p("قد يصلك أيضًا تنبيه بالبريد عند وصول طلب جديد، فيه رقمه المرجعي ورابط فتحه — إذا أضاف فريق تقنية المعلومات بريد فريقك إلى «إيميلات التنبيه».", "You may also get an email alert when a new request arrives, with its reference number and a link to open it — if the IT team added your team's email to the “alert emails”."),
        ],
        faq: [
          faq("هل يرى العميل الملاحظات الداخلية؟", "Can the customer see internal notes?",
              "لا. الملاحظات الداخلية تظهر لفريق العمل فقط داخل لوحة التحكّم. ما يصل للعميل هو الرد الذي ترسله أنت عبر واتساب أو البريد أو الاتصال.",
              "No. Internal notes are visible only to the team inside the panel. What reaches the customer is the reply you send by WhatsApp, email or phone.", REQUESTS),
          faq("ضغطت «تسجيل الرد» بطريقة واتساب، هل أُرسلت الرسالة؟", "I clicked “Log reply” with WhatsApp — was the message sent?",
              "تُفتح محادثة واتساب والرد مكتوب فيها، لكن الإرسال يتمّ عندما تضغط «إرسال» داخل واتساب نفسه. أمّا السجل فيحفظ أنك رددت ونصّ الرد.",
              "The WhatsApp chat opens with the reply typed in, but it's sent only when you press “Send” inside WhatsApp itself. The log records that you replied and the reply text.", REQUESTS),
          faq("ما فائدة «مدة الإغلاق»؟", "What's “Time to close” for?",
              "تحسب تلقائيًا الوقت من وصول الطلب حتى إغلاقه، لتعرف الإدارة سرعة الاستجابة. لذلك أغلق الطلب فور الانتهاء منه.",
              "It automatically measures the time from when a request arrived until it was closed, so management can see response speed. So close a request as soon as you're done with it.", REQUESTS),
        ],
      },
      {
        id: "complaints",
        roles: REQUESTS,
        title_ar: "الشكاوى",
        title_en: "Complaints",
        intro_ar: "للشكاوى قسم مستقل في «الطلبات والرسائل»، حتى لا تختلط بالرسائل العادية وتُتابَع بأولوية.",
        intro_en: "Complaints have their own section under “Requests & Messages”, so they don't mix with ordinary messages and get followed up with priority.",
        steps: [
          vid("complaints", "شاهد متابعة شكوى: قسم «الشكاوى» ← فتح الشكوى ← تصنيفها ← إسنادها ← ملاحظة داخلية ← إغلاقها.", "Watch a complaint follow-up: the “Complaints” section → open the complaint → categorize it → assign it → internal note → close it."),
          p("تصل الشكوى عندما يختار الزائر نوع «حماية المستفيد» في نموذج التواصل؛ فتحصل على رقم يبدأ بـ CMP، وتظهر في [قسم «الشكاوى»](/cms/submissions/complaint).", "A complaint arrives when a visitor picks the “Beneficiary Protection” type in the contact form; it gets a number starting CMP and shows in [the “Complaints” section](/cms/submissions/complaint)."),
          p("لكل شكوى (في القائمة وفي تفاصيلها): الرقم المرجعي، والفرع، والتصنيف، والحالة، والموظف المسؤول، ومدة الإغلاق. وتستطيع الفلترة بالحالة والتصنيف والموظف المسؤول والفرع.", "Each complaint has (in the list and its details): the reference number, branch, category, status, assigned employee and time to close. You can filter by status, category, assigned employee and branch."),
          pl("أول خطوة: «تصنيف الشكوى» — اختر الأقرب لموضوعها:", "First step: “Complaint category” — pick the closest to its subject:", [
            ["جودة الخدمة المقدّمة · تعامل الموظفين · المواعيد والانتظار", "Service quality · Staff conduct · Appointments & waiting"],
            ["الرسوم والفواتير · المرافق والنظافة · سلامة وحقوق المستفيد · أخرى", "Fees & billing · Facilities & cleanliness · Beneficiary safety & rights · Other"],
          ]),
          p("بعدها تتابعها بنفس الخطوات: إسناد ← «قيد المعالجة» ← رد وملاحظات ← «مغلق». التصنيف يساعد الإدارة على معرفة أكثر أسباب الشكاوى تكرارًا.", "Then follow it with the same steps: assign → “In progress” → replies and notes → “Closed”. The category helps management see the most frequent reasons for complaints."),
        ],
      },
      {
        id: "assessment-followup",
        roles: REQUESTS,
        title_ar: "نتائج التقييم: المشاركة ومتابعة الحجز",
        title_en: "Assessment Results: Sharing & Booking Follow-up",
        intro_ar: "بعد أن يرى وليّ الأمر نتيجة التقييم، تدعوه الصفحة إلى مشاركتها مع الفرع الذي اختاره عبر واتساب لحجز موعد. مهمة خدمة العملاء: التأكّد من الحجز لمن شارك، والتواصل مع من لم يشارك.",
        intro_en: "After a parent sees the assessment result, the page invites them to share it on WhatsApp with the branch they chose, to book an appointment. Customer Service's job: confirm the booking for those who shared, and reach out to those who didn't.",
        steps: [
          vid("assessment-followup", "شاهد المتابعة: الأرقام بالأعلى ← «تمت المشاركة» بجانب النتيجة ← فتح التفاصيل ← تحديث «حالة المتابعة» حتى «تم حجز موعد».", "Watch the follow-up: the numbers at the top → “Shared” beside the result → open the details → update the “Follow-up status” up to “Booked”."),
          p("وليّ الأمر يختار الفرع في نموذج التقييم، وبعد النتيجة يظهر له زر «شارك النتيجة عبر واتساب»، فتُفتح محادثة مع رقم ذلك الفرع والرسالة جاهزة بالنتيجة والرقم المرجعي. (إذا لم يكن للفرع رقم واتساب تُرسَل للرقم الموحّد.)", "The parent picks the branch in the assessment form, and after the result a “Share the result on WhatsApp” button appears, opening a chat with that branch's number with the message ready, including the result and reference number. (If the branch has no WhatsApp number, it goes to the unified number.)"),
          p("الأرقام أعلى [صفحة «نتائج التقييم»](/cms/submissions/assessment): كم وليّ أمر «شاركوا النتيجة»، وكم «لم يشاركوا بعد — تواصل معهم»، وكم «تم حجز موعد».", "The numbers at the top of [the “Assessment Results” page](/cms/submissions/assessment): how many parents “Shared the result”, how many “Not shared yet — reach out”, and how many “Appointment booked”."),
          p("بجانب كل نتيجة يظهر «تمت المشاركة» أو «لم يشارك». وداخل التفاصيل تجد مع من شاركها (الفرع أو الرقم الموحّد) ومتى.", "Beside each result you'll see “Shared” or “Not shared”. Inside the details you'll find who it was shared with (the branch or the unified number) and when."),
          pl("«حالة المتابعة» للتقييم لها أربع قيم:", "An assessment's “Follow-up status” has four values:", [
            ["«جديد» — لم يتابعه أحد بعد.", "“New” — nobody has followed up yet."],
            ["«تم التواصل» — تواصلتَ مع وليّ الأمر أو الفرع.", "“Contacted” — you contacted the parent or the branch."],
            ["«تم حجز موعد» — تأكّدتَ أن الموعد حُجز.", "“Booked” — you confirmed the appointment was booked."],
            ["«لم يتم الحجز» — تواصلتَ ولم يرغب في الحجز.", "“Not booked” — you made contact and they chose not to book."],
          ]),
          p("الروتين المقترح: لمن «تمت المشاركة» تحقّق من الفرع أن الموعد حُجز. ولمن «لم يشارك» اتصل به لتشجيعه على الحجز. ثم حدّث الحالة.", "Suggested routine: for “Shared”, check with the branch that the appointment was booked. For “Not shared”, call the parent to encourage booking. Then update the status."),
          p("ملاحظة: «تمت المشاركة» تعني أن وليّ الأمر ضغط زر المشاركة وفُتح واتساب، ولا تؤكّد أنه ضغط «إرسال» داخل واتساب — لذلك التأكّد من الفرع خطوة مهمة.", "Note: “Shared” means the parent clicked the share button and WhatsApp opened; it doesn't confirm they pressed “Send” inside WhatsApp — which is why checking with the branch matters."),
        ],
      },
      {
        id: "admission-requests",
        roles: ADM,
        title_ar: "طلبات الالتحاق وحسابات الفروع",
        title_en: "Admission Requests & Branch Accounts",
        intro_ar: "طلب الالتحاق يصل لخدمة العملاء، ويصل أيضًا لحساب الفرع الذي اختاره وليّ الأمر — إذا كان للفرع حساب.",
        intro_en: "An admission request reaches Customer Service, and also the account of the branch the parent chose — if that branch has an account.",
        steps: [
          vid("admission-branch", "شاهد: طلب التحاق بالخانات الجديدة ← متابعته من خدمة العملاء ← ثم ما يراه حساب الفرع: طلبات فرعه فقط.", "Watch: an admission request with the new fields → Customer Service following it up → then what a branch account sees: only its branch's requests."),
          pl("خانات نموذج الالتحاق التي تظهر لك في تفاصيل الطلب:", "Admission-form fields you'll see in the request details:", [
            ["رقم الهوية / الإقامة للطفل (إلزامي، ١٠ أرقام).", "The child's ID / Iqama number (required, 10 digits)."],
            ["رقم المستفيد — للمستفيدين الحاليين في عبور (اختياري).", "Beneficiary number — for current Oboor beneficiaries (optional)."],
            ["الخدمة المطلوبة، والفرع المطلوب.", "The requested service, and the preferred branch."],
            ["«كيف تعرّفت على عبور؟» — يفيد فريق التسويق في معرفة أكثر القنوات فاعلية.", "“How did you hear about Oboor?” — helps the Marketing team see which channels work best."],
          ]),
          only(REQUESTS, p("يحمل كل طلب رقمًا يبدأ بـ REG، ويُتابَع بنفس طريقة باقي الطلبات (إسناد، حالة، رد، ملاحظات). ويمكنك إسناده لحساب الفرع نفسه ليتابعه.", "Each request carries a number starting REG and is followed up the same way as other requests (assign, status, reply, notes). You can also assign it to the branch account itself to follow it.")),
          only(REQUESTS, p("حساب الفرع يرى طلبات فرعه فقط ويستطيع متابعتها، وكل ما يكتبه يظهر لك في «سجل المتابعة» باسمه.", "A branch account sees only its own branch's requests and can follow them up, and everything it writes appears to you in the “Activity log” under its name.")),
          only(BR, p("افتح [طلبات الالتحاق](/cms/submissions/admission): تظهر لك طلبات فرعك فقط، الأحدث أولًا.", "Open [Admission Requests](/cms/submissions/admission): only your branch's requests show, newest first.")),
          only(BR, pl("لكل طلب جديد:", "For each new request:", [
            ["اضغط «عرض التفاصيل» لقراءة الطلب كاملًا.", "Click “View details” to read the full request."],
            ["أسنده لنفسك، وغيّر حالته إلى «قيد المعالجة».", "Assign it to yourself, and change its status to “In progress”."],
            ["تواصل مع وليّ الأمر، ثم اكتب ملاحظة بما تمّ (مثل موعد المقابلة).", "Contact the parent, then write a note on what happened (such as the interview date)."],
            ["عند اكتمال الطلب غيّر الحالة إلى «مغلق».", "When the request is complete, change the status to “Closed”."],
          ])),
        ],
        faq: [
          faq("لماذا لا أرى طلبات الفروع الأخرى؟", "Why can't I see other branches' requests?",
              "لأن حساب الفرع مخصّص لطلبات فرعه فقط حفاظًا على خصوصية البيانات. طلبات الفروع الأخرى تتابعها خدمة العملاء أو حسابات تلك الفروع.",
              "Because a branch account is limited to its own branch's requests, to protect personal data. Other branches' requests are followed by Customer Service or those branches' accounts.", BR),
          faq("اختار وليّ الأمر فرعًا خطأ، ماذا أفعل؟", "The parent picked the wrong branch — what should I do?",
              "اكتب ملاحظة داخلية بذلك وتواصل مع خدمة العملاء، فهي ترى كل الطلبات وتستطيع متابعته مع الفرع الصحيح.",
              "Write an internal note saying so and contact Customer Service; they see all requests and can follow it up with the right branch.", BR),
        ],
      },
    ],
  },

  // ======================== الجزء 3: التحليلات والإحصاءات ========================
  {
    id: "analytics",
    roles: IT,
    title_ar: "التحليلات: قراءة أرقام موقعك",
    title_en: "Analytics: reading your site's numbers",
    sections: [
      {
        id: "analytics-overview",
        title_ar: "ما هي صفحة التحليلات؟",
        title_en: "What is the Analytics page?",
        intro_ar: "صفحة «التحليلات» هي لوحة القيادة التي تريك ماذا يحدث في موقعك بالأرقام: كم زائرًا جاء، من أين، وكم طلبًا وتقييمًا وتوظيفًا وصلك. افتحها مباشرةً من هنا: [صفحة التحليلات](/cms/analytics). فكّر فيها كطبلون السيارة — يجمع كل المؤشّرات في مكان واحد لتعرف حالة موقعك بنظرة.",
        intro_en: "The “Analytics” page is the dashboard that shows what's happening on your site in numbers: how many visitors came, from where, and how many requests, assessments, and job applications you received. Open it directly here: [the Analytics page](/cms/analytics). Think of it like a car dashboard — it gathers all the gauges in one place so you know your site's health at a glance.",
        steps: [
          pl("الأرقام تأتي من ثلاثة مصادر مختلفة، وكل قسم مكتوب فوقه مصدره:", "The numbers come from three different sources, and each section is labelled with its source:", [
            ["«نظامك (CMS)» — أرقام الطلبات والتقييمات من قاعدة بياناتك مباشرةً، وتتحدّث فورًا مع كل طلب جديد.", "“Your system (CMS)” — request and assessment figures straight from your database, updating instantly with each new request."],
            ["«زيارات الموقع (GA4)» — من Google Analytics، تُظهر الزوّار وسلوكهم.", "“Website Traffic (GA4)” — from Google Analytics, showing visitors and their behaviour."],
            ["«أداء البحث (SEO)» — من Google Search Console، تُظهر ظهورك في نتائج بحث جوجل.", "“Search Performance (SEO)” — from Google Search Console, showing your presence in Google search results."],
          ]),
          p("لا تحتاج لعمل أي شيء لتظهر الأرقام — كلها تُجمَع تلقائيًا. دورك فقط أن تقرأها وتفهمها، وهذا ما تشرحه الأقسام التالية.", "You don't need to do anything for the numbers to appear — they're all collected automatically. Your only job is to read and understand them, which the next sections explain."),
          p("شارة «مباشر» الخضراء بجانب عنوان أي قسم تعني أن مصدره متّصل ويجلب بيانات حيّة. وإذا ظهرت رسالة «لم يتم الربط بعد» فهذا يعني أن ذلك المصدر لم يُفعّل، والفريق التقني يتولّى ربطه.", "The green “Live” badge beside a section's title means its source is connected and pulling live data. If you see “not connected yet”, that source hasn't been enabled — the technical team handles connecting it."),
        ],
      },
      {
        id: "analytics-traffic",
        title_ar: "زيارات الموقع (GA4)",
        title_en: "Website Traffic (GA4)",
        intro_ar: "هذا القسم يجيب على السؤال: من يزور موقعي، وكيف يتصرّفون؟ الأرقام لآخر ٢٨ يومًا.",
        intro_en: "This section answers: who visits my site, and how do they behave? Figures cover the last 28 days.",
        steps: [
          pl("البطاقات الأربعة الكبيرة في الأعلى:", "The four big cards at top:", [
            ["«الجلسات» = عدد مرّات دخول الموقع.", "“Sessions” = number of visits."],
            ["«المستخدمون» = عدد الأشخاص (الشخص الواحد قد يزور أكثر من مرّة).", "“Users” = number of people (one person may visit more than once)."],
            ["«مستخدمون جدد» = من زاروا لأول مرّة.", "“New Users” = first-time visitors."],
            ["«مشاهدات الصفحات» = إجمالي الصفحات التي فُتحت.", "“Page Views” = total pages opened."],
          ]),
          pl("المؤشّرات الثلاثة الصغيرة تحتها:", "The three small metrics below them:", [
            ["«معدل التفاعل» = نسبة الزيارات التي تفاعل فيها الزائر فعلًا (كلّما زاد كان أفضل).", "“Engagement Rate” = share of visits where the visitor actually engaged (higher is better)."],
            ["«معدل الارتداد» = نسبة من غادروا بسرعة دون تفاعل (كلّما قلّ كان أفضل).", "“Bounce Rate” = share who left quickly without engaging (lower is better)."],
            ["«متوسط زمن التفاعل» = الوقت الذي يقضيه الزائر متفاعلًا في المتوسّط.", "“Avg. Engagement” = the average time a visitor spends engaged."],
          ]),
          p("«اتجاه الجلسات»: رسم بياني خطّي يريك عدد الزيارات يومًا بيوم — يساعدك تلاحظ أثر حملة إعلانية أو منشور على أيّام معيّنة.", "“Sessions Trend”: a line chart showing visits day by day — helps you spot the effect of a campaign or a post on particular days."),
          pl("تحتها رسوم دائرية وأعمدة، كل شريحة تُظهر نسبتها المئوية، وعند وقوفك عليها يظهر العدد الحقيقي:", "Below are pie and bar charts; each slice shows its percentage, and hovering reveals the actual count:", [
            ["«حسب الجهاز» — جوال أم كمبيوتر.", "“By Device” — mobile or desktop."],
            ["«حسب القناة» — من أين جاء الزائر (بحث جوجل، مباشرة، سوشيال…).", "“By Channel” — where the visitor came from (Google search, direct, social…)."],
            ["«حسب المدينة» — مدن الزوّار.", "“By City” — the visitors' cities."],
            ["«أكثر الصفحات دخولًا» — أول صفحة يفتحها الزوّار.", "“Top Landing Pages” — the first page visitors open."],
          ]),
        ],
      },
      {
        id: "analytics-events",
        title_ar: "تفاعلات الزوّار (الأحداث)",
        title_en: "Visitor Actions (events)",
        intro_ar: "هذا الجزء يقيس الأفعال المهمّة التي يقوم بها الزوّار — لا مجرّد التصفّح، بل الضغطات التي تدلّ على اهتمام حقيقي.",
        intro_en: "This part measures the important actions visitors take — not just browsing, but the clicks that signal real interest.",
        steps: [
          p("«ضغطات واتساب / الهاتف / الإيميل»: كم مرّة ضغط الزوّار على زر التواصل المقابل. أرقام مرتفعة هنا تعني أن الموقع يحوّل الزوّار إلى تواصل فعلي.", "“WhatsApp / Phone / Email clicks”: how many times visitors clicked the matching contact button. High numbers here mean the site is turning visitors into real contact."),
          p("«عمليات البحث الذكي»: كم مرّة استخدم الزوّار خانة البحث عن الخدمات في الموقع — يدلّك على ما يبحث عنه الناس.", "“Smart Searches”: how many times visitors used the site's service-search box — tells you what people are looking for."),
          p("رسم «أزرار التواصل»: يقارن بين وسائل التواصل المختلفة (طلب التحاق، واتساب، اتصال، إيميل) لترى أيّها يستخدمه الناس أكثر.", "“Contact Actions” chart: compares the different contact methods (admission request, WhatsApp, phone, email) so you see which people use most."),
          p("رسم «التقييم: بدء مقابل إكمال»: يريك كم شخصًا بدأ اختبار التقييم مقابل كم أكمله — الفرق بينهما يكشف إن كان الاختبار طويلًا أو يحتاج تبسيطًا.", "“Assessment: Starts vs Completions” chart: shows how many people started the assessment vs how many finished it — the gap reveals whether the test is too long or needs simplifying."),
        ],
      },
      {
        id: "analytics-seo",
        title_ar: "أداء البحث في جوجل (SEO)",
        title_en: "Google Search Performance (SEO)",
        intro_ar: "هذا القسم يريك كيف يظهر موقعك في نتائج بحث جوجل — قبل حتى أن يدخل الزائر الموقع.",
        intro_en: "This section shows how your site appears in Google search results — even before a visitor reaches the site.",
        steps: [
          pl("المؤشّرات الأربعة:", "The four metrics:", [
            ["«النقرات» = كم مرّة نقر الناس على موقعك في نتائج جوجل.", "“Clicks” = how many times people clicked your site in Google results."],
            ["«مرات الظهور» = كم مرّة ظهر موقعك في النتائج (حتى لو لم يُنقر).", "“Impressions” = how many times your site appeared in results (even if not clicked)."],
            ["«نسبة النقر (CTR)» = النقرات ÷ الظهور.", "“CTR” = clicks ÷ impressions."],
            ["«متوسط الترتيب» = موضعك المتوسّط في صفحة النتائج (الرقم الأقل أفضل — 1 يعني الأول).", "“Avg. Position” = your average spot on the results page (lower is better — 1 means first)."],
          ]),
          p("جدول «أكثر كلمات البحث»: الكلمات التي كتبها الناس في جوجل ووجدوا موقعك من خلالها، مع نقراتها وظهورها وترتيبها. يخبرك بأي الكلمات يجدك بها جمهورك.", "“Top Search Queries” table: the words people typed into Google and found your site through, with their clicks, impressions, and position. It tells you which words your audience finds you by."),
          p("رسم «أكثر الصفحات ظهورًا في البحث»: أي صفحات موقعك تظهر أكثر في نتائج جوجل. ملاحظة: بيانات البحث تتأخّر يومًا إلى يومين، فلا تتوقّع أرقامًا فورية هنا.", "“Top Pages in Search” chart: which of your pages show up most in Google results. Note: search data lags by 1–2 days, so don't expect instant figures here."),
        ],
      },
      {
        id: "analytics-cms",
        title_ar: "أرقام الطلبات (من نظامك)",
        title_en: "Request Figures (from your system)",
        intro_ar: "هذه أهم الأرقام العملية لك: كل ما وصلك عبر نماذج الموقع، مأخوذ من قاعدة بياناتك مباشرةً ويتحدّث فورًا.",
        intro_en: "These are the most practical figures for you: everything received through the site's forms, taken straight from your database and updating instantly.",
        steps: [
          cms("analytics", "البطاقات الأربعة: «طلبات الالتحاق»، «نتائج التقييم»، «رسائل التواصل»، «طلبات التوظيف» — إجمالي كلٍّ منها. هذه نفس الطلبات التي تديرها من أقسام الطلبات: [الالتحاق](/cms/submissions/admission) · [التقييم](/cms/submissions/assessment) · [التواصل](/cms/submissions/contact) · [التوظيف](/cms/submissions/career). وتحتها مباشرةً تبدأ الرسوم البيانية كما في الصورة.", "The four cards: “Admission Requests”, “Assessments”, “Contact Messages”, “Job Applications” — the total of each. These are the same requests you manage from: [Admission](/cms/submissions/admission) · [Assessment](/cms/submissions/assessment) · [Contact](/cms/submissions/contact) · [Careers](/cms/submissions/career). Directly below them the charts begin, as shown in the image."),
          pl("«طلبات الالتحاق» بالتفصيل: رسوم تُوزّع الطلبات على عدّة أوجه، تساعدك تعرف أي فرع وأي فئة عليها إقبال أكبر:", "“Admission Requests” in detail: charts breaking requests down several ways, helping you see which branch and segment has the most demand:", [
            ["«حسب الفرع» — أي الفروع يأتيها أكثر الطلبات.", "“By Branch” — which branches get the most requests."],
            ["«حسب المدينة» — من أي المدن يأتي الطلب.", "“By City” — which cities requests come from."],
            ["«حسب نوع الحالة» — طبيعة الحالات الأكثر تكرارًا.", "“By Case Type” — the most common case natures."],
            ["«حسب الفئة العمرية» — أعمار الأطفال.", "“By Age Band” — the children's ages."],
            ["«حسب الجنس» — توزيع ذكور/إناث.", "“By Gender” — the male/female split."],
          ]),
          p("«التقييمات»: توزيع نتائج التقييم «حسب النوع» و«حسب مستوى الحالة» (مرتفع/متوسط/منخفض).", "“Assessments”: assessment results broken down “By Type” and “By Level” (high/medium/low)."),
          p("«التوظيف»: المتقدّمون «حسب المدينة» و«حسب الوظيفة»، ورسم «اتجاه طلبات التوظيف» أسبوعيًا لترى فترات الإقبال على الوظائف.", "“Recruitment”: applicants “By City” and “By Position”, plus an “Applications Trend” chart by week so you can see peak hiring interest periods."),
          p("«إشارات الطلب»: قسم ذكي يبرز ملاحظات مفيدة من البيانات — مثل مدينة يأتي منها طلبات كثيرة دون أن يكون لها فرع قريب، وهي فرصة توسّع محتملة.", "“Demand Signals”: a smart section highlighting useful notes from the data — like a city sending many requests without a nearby branch, a potential expansion opportunity."),
        ],
        faq: [
          faq("لماذا قسم الزيارات (GA4) يقول «لا توجد بيانات كافية»؟", "Why does the Traffic (GA4) section say “not enough data”?",
              "إمّا أن الربط بـGoogle Analytics لم يُفعّل بعد (يتولّاه الفريق التقني)، أو أن الموقع جديد ولم يتجمّع لديه زيارات كافية بعد. أرقام «نظامك (CMS)» تظهر دائمًا لأنها من قاعدة بياناتك مباشرة.",
              "Either the Google Analytics connection isn't enabled yet (the technical team handles it), or the site is new and hasn't gathered enough visits. The “Your system (CMS)” figures always show because they come straight from your database."),
          faq("الأرقام هنا تختلف قليلًا عن عدّاد آخر رأيته، لماذا؟", "The numbers here differ slightly from another counter I saw — why?",
              "كل مصدر يقيس بطريقة مختلفة قليلًا (جوجل يستبعد الزيارات المكرّرة أو الآلية مثلًا). المهم هو الاتجاه العام والمقارنة عبر الوقت، لا الرقم المطلق تمامًا.",
              "Each source measures a bit differently (Google excludes repeated or automated visits, for instance). What matters is the overall trend and comparison over time, not the exact absolute number."),
        ],
      },
    ],
  },

  // ======================== الجزء 4: صفحات الموقع ========================
  {
    id: "site",
    title_ar: "صفحات الموقع ومن أين تُدار",
    title_en: "The Website Pages & Where They're Controlled",
    sections: [
      {
        id: "site-overview",
        roles: CONTENT,
        title_ar: "نظرة عامة",
        title_en: "Overview",
        intro_ar: "هذا الجزء مرجع بصري: شكل كل صفحة، ومن أي قسم في اللوحة تتحكّم في كل جزء منها. كل الصفحات متاحة بالعربية والإنجليزية تلقائياً.",
        intro_en: "This part is a visual reference: how each page looks, and which panel area controls each part of it. All pages are available in Arabic and English automatically.",
        steps: [],
      },
      {
        id: "site-home",
        roles: CONTENT,
        title_ar: "الصفحة الرئيسية",
        title_en: "Home Page",
        steps: [
          site("home", "واجهة الموقع وأكثر صفحاته أقساماً.", "The site's front page and its most section-rich page."),
          pl("كلها تُدار من [صفحة «الصفحة الرئيسية»](/cms/home). كل جزء ظاهر على الموقع له قسمه في اللوحة:", "All managed from [the “Home Page”](/cms/home). Each part shown on the site has its own area in the panel:", [
            ["الشرائح المتحركة (الهيرو) ← قسم «شرائح الهيرو» (صورة + عنوان + زر لكل شريحة).", "The rotating hero ← “Hero Slides” (image + title + button per slide)."],
            ["أرقام الإنجاز ← قسم «أرقام الإنجاز».", "Achievement numbers ← “Achievement Numbers”."],
            ["مميزات «لماذا عبور» ← قسم «المميزات» (أيقونة + عنوان + وصف لكل ميزة).", "“Why Oboor” features ← “Features” (icon + title + description each)."],
            ["بطاقات البحث الذكي ← قسم «بطاقات الخدمات».", "Smart-search cards ← “Service Cards”."],
            ["المعرض ← قسم «صور المعرض».", "Gallery ← “Gallery Images”."],
            ["قصص النجاح ← قسم «أبطال عبور» · الأخبار ← قسم «إعلامنا».", "Success stories ← “Oboor’s Champions” · news ← “Media”."],
          ]),
        ],
      },
      {
        id: "site-about",
        roles: CONTENT,
        title_ar: "عن عبور",
        title_en: "About Oboor",
        steps: [
          site("about", "صفحة التعريف بالمركز: النبذة، الرؤية والرسالة، والمناطق.", "The center's about page: intro, vision & mission, and regions."),
          p("تُدار من [صفحة «عن عبور (من نحن)»](/cms/content/sections?page=about) — عناوين ونصوص وصور الأقسام من لوحة «محتوى وعناوين الصفحة».", "Controlled from [the “About Oboor” page](/cms/content/sections?page=about) — section headings, texts and images via the “Page content & headings” panel."),
        ],
      },
      {
        id: "site-programs",
        roles: CONTENT,
        title_ar: "برامجنا التمكينية",
        title_en: "Our Programs",
        steps: [
          site("programs", "تعرض البرامج والخدمات العيادية والتقنيات في تبويبات.", "Shows programs, clinical services, and techniques in tabs."),
          pl("تُدار من ثلاثة أقسام مستقلة، لكل عنصر عنوان ووصف وأيقونة/صورة:", "Controlled from three separate areas; each item has a title, description, and icon/image:", [
            ["[البرامج](/cms/content/programs).", "[Programs](/cms/content/programs)."],
            ["[الخدمات العيادية](/cms/content/services).", "[Clinical Services](/cms/content/services)."],
            ["[التقنيات](/cms/content/techniques).", "[Techniques](/cms/content/techniques)."],
          ]),
        ],
      },
      {
        id: "site-branches",
        roles: CONTENT,
        title_ar: "مراكزنا (الفروع)",
        title_en: "Our Centers (Branches)",
        steps: [
          site("branches", "قائمة الفروع مع خريطة تفاعلية وبحث وتصفية بالمنطقة.", "The branch list with an interactive map, search, and filtering by region."),
          site("branch-detail", "صفحة الفرع تعرض العنوان والمواعيد والمدير وأرقام التواصل والخدمات وزر الاتجاهات.", "A branch page shows address, hours, manager, contact numbers, services, and a Directions button."),
          cms("list-branches", "تُدار من [صفحة «مراكزنا (الفروع)»](/cms/content/branches). محرّر كل فرع مقسّم لأقسام واضحة، وكل قسم يتحكّم في جزء مستقل من صفحة الفرع (لكل فرع محتواه الخاص، لا شيء مشترك بين الفروع). والأقسام هي:", "Managed from [the “Our Centers (Branches)” page](/cms/content/branches). Each branch's editor is split into clear sections, each controlling a separate part of that branch's page (every branch has its own content — nothing is shared between branches). The sections are:", undefined, undefined, [
            ["«بيانات الفرع الأساسية» — الاسم/المدينة/المنطقة/العنوان/الهاتف/المدير/رابط الخريطة.", "“Branch basic info” — name/city/region/address/phone/manager/map link."],
            ["«الخدمات المقدَّمة» — كروت الخدمات الكبيرة + وسوم الخدمات السريعة.", "“Services offered” — the big service cards + quick service tags."],
            ["«ما يميّز الفرع» — بطاقات بأيقونات.", "“What sets the branch apart” — cards with icons."],
            ["«ملف الفرع (PDF)» — محتوى الملف القابل للتنزيل.", "“Branch profile (PDF)” — the downloadable file's content."],
            ["«معرض صور الفرع» — صور وفيديوهات الفرع.", "“Branch photo gallery” — the branch's photos and videos."],
          ]),
          p("«ملف الفرع (PDF)» يتحكّم في محتوى الملف الذي يُنزَّل عند الضغط على «تحميل البروفايل» في صفحة الفرع (النبذة، الإحصائيات، رحلة التأهيل، الاعتمادات).", "“Branch profile (PDF)” controls the file downloaded via “Download profile” on the branch page (intro, statistics, rehabilitation journey, accreditations)."),
          vid("branch-gallery", "معرض الصور في صفحة الفرع يعرض الوسائط تلقائيًا: كل صورة تظهر ~3 ثوانٍ ثم تنزلق للتالية، والفيديو يعمل تلقائيًا بلا صوت وأول ما يخلص ينتقل للي بعده. الفيديوهات الطولية تُملأ جوانبها بخلفية ناعمة بدل الأسود، وتظهر المصغّرات كأنها صور عادية.", "The branch page's photo gallery plays media automatically: each photo shows for ~3 seconds then slides to the next, and a video plays automatically muted and, when it ends, moves to the next. Portrait videos get a soft filled background on the sides instead of black, and thumbnails look like normal photos."),
        ],
      },
      {
        id: "site-specialists",
        roles: CONTENT,
        title_ar: "روّادنا (الأخصائيون)",
        title_en: "Our Pioneers (Specialists)",
        steps: [
          site("specialists", "فريق الأخصائيين مع فلترة بالتخصص والفرع، ولكل أخصائي بطاقة تفاصيل.", "The specialists team with filtering by specialty and branch, and a details card per specialist."),
          p("تُدار من [صفحة «روّادنا (الأخصائيون)»](/cms/content/specialists) — لكل أخصائي صورة واسم وتخصص ونبذة.", "Controlled from [the “Our Pioneers (Specialists)” page](/cms/content/specialists) — each has an image, name, specialty, and bio."),
        ],
      },
      {
        id: "site-success",
        roles: CONTENT,
        title_ar: "أبطال عبور (قصص النجاح)",
        title_en: "Oboor’s Champions (Success Stories)",
        steps: [
          site("success-stories", "قصص نجاح المستفيدين، ولكل قصة نافذة «عرض التفاصيل».", "Beneficiaries' success stories, each with a “View Details” popup."),
          p("تُدار من [صفحة «أبطال عبور (قصص النجاح)»](/cms/content/success). محرّر كل قصة مقسّم إلى: «بيانات القصة (البطاقة)» و«نافذة عرض التفاصيل».", "Managed from [the “Oboor’s Champions (Success Stories)” page](/cms/content/success). Each story's editor is split into “Story info (card)” and “View Details popup”."),
          p("قسم «نافذة عرض التفاصيل» يتحكّم في محتوى النافذة التي تُفتح عند الضغط على «عرض التفاصيل» لتلك القصة (الوسم، البرنامج، رحلة العلاج، أبرز النتائج) — لكل قصة تفاصيلها الخاصة.", "The “View Details popup” section controls the popup opened via “View Details” for that story (badge, program, treatment journey, key results) — each story has its own details."),
          p("أين تظهر القصص: في صفحة «أبطال عبور» وفي قسم قصص النجاح بالصفحة الرئيسية فقط — ولا تظهر داخل صفحات الفروع.", "Where stories appear: on the “Oboor’s Champions” page and in the home page's success stories section only — they don't appear inside branch pages."),
        ],
      },
      {
        id: "site-news",
        roles: CONTENT,
        title_ar: "إعلامنا (الأخبار والمقالات)",
        title_en: "Media (News & Articles)",
        steps: [
          site("news", "قائمة الأخبار والمقالات والفعاليات، ولكل خبر صفحة مقال كاملة.", "The list of news, articles, and events, each with a full article page."),
          site("news-article", "صفحة المقال تعرض الصورة والعنوان والمحتوى، وللفعاليات مكاناً ووقتاً.", "An article page shows the image, title, and content; events also show location and time."),
          p("تُدار من [صفحة «إعلامنا (الأخبار والمقالات)»](/cms/content/news). حقول الفعالية (المكان/الوقت) تظهر عند اختيار القسم «فعاليات» أو «ورش».", "Controlled from [the “Media” page](/cms/content/news). Event fields (place/time) appear when the section is set to “Events” or “Workshops”."),
        ],
      },
      {
        id: "site-careers",
        roles: CONTENT,
        title_ar: "انضم إلينا (الوظائف)",
        title_en: "Join Us (Careers)",
        steps: [
          site("careers", "قائمة الوظائف المتاحة، ولكل وظيفة صفحة تفاصيل ونموذج تقديم.", "The list of open jobs, each with a details page and an application form."),
          p("الوظائف تُدار من [صفحة «انضم إلينا (الوظائف)»](/cms/content/careers). وطلبات المتقدّمين تصل إلى [«طلبات التوظيف»](/cms/submissions/career).", "Jobs are managed from [the “Join Us (Careers)” page](/cms/content/careers). Applicants' submissions arrive in [“Job Applications”](/cms/submissions/career)."),
        ],
      },
      {
        id: "site-contact",
        roles: CONTENT,
        title_ar: "خذ الخطوة لعبور (صفحة التواصل)",
        title_en: "Take the Step (Contact Page)",
        steps: [
          site("contact", "صفحة التواصل: مقدمة، بطاقات التواصل، قسم «ارسل طلبك» بنموذج، خريطة الفروع، وقسم «تابعنا».", "The contact page: an intro, contact cards, a “Send Your Request” section with a form, the branches map, and a “Follow Us” section."),
          p("تُدار كل نصوصها من [صفحة «خذ الخطوة لعبور (التواصل)»](/cms/contact#page-content) في القائمة الجانبية — مقسّمة إلى أقسام (المقدمة، معلومات التواصل، ارسل طلبك، الخريطة، تابعنا).", "All its texts are managed from [the “Take the Step (Contact)” page](/cms/contact#page-content) in the sidebar — split into sections (intro, contact info, send request, map, follow us)."),
          p("مهم: البطاقات في «معلومات التواصل» تتحكّم في العناوين والوصف فقط. أما البريد الإلكتروني وأرقام الهاتف نفسها فتُدار من [«إعدادات الموقع»](/cms/settings#field-email).", "Important: the “Contact Information” cards control only the titles and descriptions. The actual email and phone numbers are managed in [“Site Settings”](/cms/settings#field-email)."),
        ],
      },
      {
        id: "site-assessment",
        roles: CONTENT,
        title_ar: "صفحة التقييم (إدارة محتواها)",
        title_en: "The Assessment Page (Managing Its Content)",
        intro_ar: "الزائر يملأ التقييم كخطوات متتابعة، لكن محتوى الصفحة نفسه (النصوص والأرقام والأسئلة والخيارات) تتحكّم فيه أنت من اللوحة.",
        intro_en: "Visitors fill the assessment as a step-by-step wizard, but the page's own content (texts, numbers, questions, options) is controlled by you from the panel.",
        steps: [
          site("assessment", "صفحة التقييم كما يراها الزائر: مقدمة وأرقام ومميزات ثم خطوات وأسئلة أولية تنتهي بإرسال النتيجة.", "The assessment page as the visitor sees it: an intro, numbers and features, then steps and preliminary questions ending with submitting the result."),
          p("تُدار من [صفحة «التقييم»](/cms/assessment#page-content) في القائمة الجانبية (مجموعة صفحات الموقع): عناوين ونصوص الأقسام من لوحة «محتوى وعناوين الصفحة»، ومعها الأرقام والمميزات والخطوات والأسئلة الأولية وخياراتها.", "Managed from [the “Assessment” page](/cms/assessment#page-content) in the sidebar (Site Pages group): section headings and texts via the “Page content & headings” panel, along with the numbers, features, steps, and preliminary questions with their options."),
          p("«بطاقات أنواع التقييم» قائمة مستقلة في أسفل نفس الصفحة — أضف أو عدّل الكروت التي تعرض أنواع التقييم المتاحة، بنفس طريقة أي قائمة.", "“Assessment-type Cards” is a separate list at the bottom of the same page — add or edit the cards that show the available assessment types, just like any list."),
          p("أما النتائج التي يرسلها الزوّار فتصلك في [«نتائج التقييم»](/cms/submissions/assessment) ضمن مجموعة «الطلبات والرسائل» (وليس هنا).", "The results visitors submit arrive in [“Assessment Results”](/cms/submissions/assessment) under the “Requests & Messages” group (not here)."),
        ],
      },
      {
        id: "site-forms",
        title_ar: "نماذج الالتحاق والتقييم",
        title_en: "Admission & Assessment Forms",
        steps: [
          site("admission", "«طلب الالتحاق» ونموذج التواصل نماذج يملؤها الزائر لإرسال طلبه.", "“Admission” and the contact form are forms visitors fill to send a request."),
          site("assessment", "نموذج التقييم خطوات متتابعة (Wizard) تنتهي بإرسال النتيجة.", "The assessment form is a step-by-step wizard that ends by submitting the result."),
          p("كل ما يُرسَل من هذه النماذج يصلك في مجموعة «الطلبات والرسائل» في اللوحة.", "Everything sent from these forms arrives in the “Requests & Messages” group in the panel."),
        ],
      },
    ],
  },

  // ======================== الجزء 5: مهام شائعة (وصفات جاهزة) ========================
  {
    id: "recipes",
    title_ar: "مهام شائعة (خطوة بخطوة)",
    title_en: "Common Tasks (Step by Step)",
    sections: [
      {
        id: "recipe-branch",
        roles: CONTENT,
        title_ar: "إضافة فرع جديد",
        title_en: "Add a New Branch",
        intro_ar: "وصفة كاملة لإضافة فرع من الصفر حتى يظهر على الموقع.",
        intro_en: "A complete recipe to add a branch from scratch until it appears on the site.",
        steps: [
          cms("list-branches", "افتح [صفحة «مراكزنا (الفروع)»](/cms/content/branches). الفروع مقسّمة إلى مجموعات حسب المنطقة، فلا يوجد زر «إضافة» واحد أعلى القائمة. افتح أولًا مجموعة المنطقة التي سيتبعها الفرع (مثل «الرياض»).", "Open [the “Our Centers (Branches)” page](/cms/content/branches). Branches are grouped by region, so there's no single “Add” button at the top. First open the region group the branch will belong to (e.g. “Riyadh”)."),
          p("اضغط زر تلك المجموعة «إضافة فرع — <اسم المنطقة>». يفتح المحرّر بحقول فارغة، والفرع الجديد يرث تلك المنطقة تلقائيًا.", "Click that group's “Add Branch — <region>” button. The editor opens with empty fields, and the new branch inherits that region automatically."),
          cms("editor", "املأ الاسم والمدينة والعنوان — بالعربية والإنجليزية معاً. راقب شريط الاكتمال حتى يصل 100%.", "Fill the name, city, and address — in both Arabic and English. Watch the completion bar reach 100%."),
          p("أضف رقم التواصل، المدير، ورابط الخريطة في قسم «بيانات الفرع الأساسية».", "Add the phone number, manager, and map link in the “Branch basic info” section."),
          p("انزل لباقي الأقسام لتخصيص هذا الفرع: كروت الخدمات، «ما يميّز الفرع» (بأيقونات)، ملف الـPDF، ورفع صور المعرض. اترك أي قسم كما هو إن لم ترد تغييره.", "Scroll to the other sections to tailor this branch: service cards, “What sets the branch apart” (with icons), the PDF profile, and uploading gallery photos. Leave any section as-is if you don't want to change it."),
          p("تأكّد أن الحالة «منشور» (من مجموعة «الإعدادات» أسفل المحرّر)، ثم اضغط «حفظ». سيظهر الفرع في صفحة «مراكزنا» على الموقع خلال لحظات.", "Make sure the status is “Published” (in the “Settings” group at the bottom of the editor), then click “Save”. The branch appears on the site's Centers page within moments."),
        ],
      },
      {
        id: "recipe-news",
        roles: CONTENT,
        title_ar: "نشر خبر أو فعالية",
        title_en: "Publish a News Item or Event",
        steps: [
          vid("add-news", "شاهد الفيديو: إضافة خبر جديد من البداية للنهاية — العنوان، الصورة، التاريخ، ثم الحفظ.", "Watch the video: adding a new news item end to end — title, image, date, then save."),
          cms("list-news", "افتح [صفحة «إعلامنا (الأخبار والمقالات)»](/cms/content/news) واضغط «إضافة خبر».", "Open [the “Media (News & Articles)” page](/cms/content/news) and click “Add News”."),
          p("اكتب العنوان والمحتوى بالعربية والإنجليزية، وارفع صورة الخبر.", "Write the title and content in Arabic and English, and upload the article image."),
          p("لفعالية أو ورشة: اختر القسم «فعاليات» أو «ورش» فتظهر حقول المكان والوقت — املأها.", "For an event or workshop: set the section to “Events” or “Workshops” to reveal place/time fields — fill them."),
          p("اضغط «حفظ». الأخبار تظهر بالأحدث أولاً في صفحة «إعلامنا» وفي الصفحة الرئيسية.", "Click “Save”. News shows newest-first on the “Media” page and on the home page."),
        ],
      },
      {
        id: "recipe-hero",
        roles: CONTENT,
        title_ar: "تغيير صورة أو محتوى الصفحة الرئيسية",
        title_en: "Change a Home-Page Image or Text",
        steps: [
          cms("page-content-home", "افتح [صفحة «الصفحة الرئيسية»](/cms/home#page-content). عدّل العناوين والنصوص من لوحة «محتوى وعناوين الصفحة» أعلى الصفحة.", "Open [the “Home Page”](/cms/home#page-content). Edit headings and texts from the “Page content & headings” panel at the top."),
          cms("detail-image", "لتغيير صورة (مثل شريحة الهيرو): افتح القسم المطلوب من قوائم الصفحة، اضغط منطقة الصورة وارفع صورة جديدة.", "To change an image (e.g. a hero slide): open the relevant list, click the image area, and upload a new image."),
          p("اضغط «حفظ» بعد كل تعديل. استخدم «معاينة» لرؤية الشكل قبل النشر.", "Click “Save” after each change. Use “Preview” to see the look before publishing."),
        ],
      },
      {
        id: "recipe-submission",
        roles: REQUESTS,
        title_ar: "الرد على طلب وارد",
        title_en: "Respond to an Incoming Request",
        steps: [
          cms("submissions-admission", "افتح النوع المطلوب من «الطلبات والرسائل» — مثل [طلبات الالتحاق](/cms/submissions/admission) أو [رسائل التواصل](/cms/submissions/contact).", "Open the type from “Requests & Messages” — e.g. [Admission Requests](/cms/submissions/admission) or [Contact Messages](/cms/submissions/contact)."),
          cms("detail-submission", "اضغط «عرض التفاصيل» (العين) لقراءة كل بيانات الطلب.", "Click “View details” (eye) to read all the request data."),
          p("في خانة «المتابعة»: أسند الطلب لنفسك وغيّر حالته إلى «قيد المعالجة».", "In the “Follow-up” box: assign the request to yourself and set its status to “In progress”."),
          p("اكتب ردّك في «رد على العميل» واختر طريقته (واتساب أو اتصال أو بريد) ثم «تسجيل الرد» — فيُحفظ في سجل المتابعة باسمك.", "Write your reply in “Reply to customer”, choose how (WhatsApp, call or email), then “Log reply” — it's saved in the activity log under your name."),
          p("عند الانتهاء غيّر الحالة إلى «مغلق». ولأرشفة الطلبات استخدم زر «تصدير» لتنزيلها كملف Excel.", "When done, set the status to “Closed”. To archive requests, use the “Export” button to download them as an Excel file."),
        ],
      },
    ],
  },

  // ======================== الجزء 6: نصائح وأسئلة شائعة ومسرد ========================
  {
    id: "help",
    title_ar: "نصائح وأسئلة شائعة",
    title_en: "Tips & FAQ",
    sections: [
      {
        id: "tips",
        title_ar: "نصائح وأخطاء شائعة",
        title_en: "Tips & Common Mistakes",
        steps: [
          only(CONTENT, p("✅ املأ الحقول بالعربية والإنجليزية معاً دائماً حتى يظهر المحتوى صحيحاً في نسختَي الموقع.", "✅ Always fill fields in both Arabic and English so content shows correctly in both site versions.")),
          only(CONTENT, p("✅ استخدم زر «معاينة» قبل الحفظ لترى الشكل النهائي على الموقع.", "✅ Use “Preview” before saving to see the final look on the site.")),
          only(CONTENT, p("✅ للإيقاف المؤقت اجعل العنصر «مخفي» بدل حذفه — الحذف نهائي بلا تراجع.", "✅ To pause an item, set it to “Hidden” instead of deleting — deletion is permanent with no undo.")),
          only(CONTENT, p("✅ اجعل العناوين قصيرة وواضحة. وارفع صورًا واضحة عالية الجودة (حتى 50 ميجا) — النظام يحسّنها للويب تلقائيًا ويحتفظ بالأصل، ويمكنك قصّها وضبطها من «محرّر الصور».", "✅ Keep titles short and clear. Upload clear, high-quality images (up to 50 MB) — the system optimizes them for the web automatically and keeps the original, and you can crop and adjust them from the “Image editor”.")),
          only(CONTENT, p("⚠️ لا تنسَ الضغط على «حفظ» بعد كل تعديل — التعديل لا يُطبّق قبل الحفظ.", "⚠️ Don't forget to click “Save” after each change — an edit is not applied until saved.")),
          only(CONTENT, p("⚠️ لا تمسح نصّ قسم بالكامل إن كنت تريده أن يظهر — القسم الفارغ تماماً قد يختفي من الموقع.", "⚠️ Don't clear a section's text entirely if you want it visible — a fully empty section may disappear from the site.")),
          only(CS, p("✅ ابدأ يومك من «الطلبات والرسائل»: الأرقام في الكروت أعلى الصفحة توضّح كم طلب جديد وصل اليوم وهذا الأسبوع.", "✅ Start your day in “Requests & Messages”: the cards at the top show how many new requests arrived today and this week.")),
          only(CS, p("✅ ابدأ بقسم [الشكاوى](/cms/submissions/complaint): صنّف كل شكوى جديدة وأسندها قبل أي شيء آخر.", "✅ Start with the [Complaints](/cms/submissions/complaint) section: categorize and assign every new complaint before anything else.")),
          only(CS, p("✅ أسند الطلب لنفسك قبل أن تبدأ العمل عليه، حتى لا يتابعه زميلان في الوقت نفسه، وأغلقه فور الانتهاء.", "✅ Assign a request to yourself before you start on it, so two colleagues don't handle it at once, and close it as soon as you're done.")),
          only(CS, p("✅ زر «تصدير» ينزّل الطلبات المعروضة (بعد البحث والفلاتر) كملف Excel — مناسب للتقارير اليومية أو الأسبوعية.", "✅ The “Export” button downloads the requests on screen (after search and filters) as an Excel file — handy for daily or weekly reports.")),
          only(CS, p("⚠️ بيانات الطلبات شخصية (أسماء وأرقام وأعمار): لا تشاركها خارج الفريق، واحذف ملفات التصدير من جهازك بعد استخدامها.", "⚠️ Request data is personal (names, numbers, ages): don’t share it outside the team, and delete export files from your device after use.")),
          only(IT, p("✅ اجعل لكل موظف حسابه الخاص من [«المستخدمون والصلاحيات»](/cms/users) بدل الحساب المشترك للفريق، حتى يظهر اسمه على كل إجراء — ولا تشارك كلمات المرور في رسائل عامة.", "✅ Give every employee their own account from [“Users & Permissions”](/cms/users) instead of a shared team account, so their name shows on every action — and never share passwords in group messages.")),
          only(BR, p("✅ راجع [طلبات الالتحاق](/cms/submissions/admission) يوميًا، واكتب ملاحظة بعد كل تواصل مع وليّ الأمر ليعرف فريق خدمة العملاء أين وصل الطلب.", "✅ Check [Admission Requests](/cms/submissions/admission) daily, and write a note after every contact with a parent so Customer Service knows where the request stands.")),
        ],
      },
      {
        id: "faq",
        title_ar: "الأسئلة الشائعة",
        title_en: "Frequently Asked Questions",
        intro_ar: "أكثر الأسئلة تكراراً وإجاباتها المختصرة.",
        intro_en: "The most common questions and their short answers.",
        faq: [
          faq("عدّلت وضغطت «حفظ»، لكن التعديل لم يظهر على الموقع؟",
              "I edited and clicked “Save”, but the change isn't showing on the site?",
              "المحتوى يتحدّث خلال دقائق قليلة (يوجد تخزين مؤقت). حدّث الصفحة بعد قليل، وتأكّد أنك ضغطت «حفظ» وظهرت لك رسالة «تم الحفظ بنجاح ✓».",
              "Content updates within a few minutes (there's a short cache). Refresh the page shortly, and confirm you clicked “Save” and saw the “Saved successfully ✓” message.", CONTENT),
          faq("زر «حفظ» باهت ولا يُضغط؟",
              "The “Save” button is greyed out and won't click?",
              "لأنه يعمل فقط عند وجود تعديل فعلي. اكتب أي تغيير في أحد الحقول وسيتفعّل.",
              "Because it only activates when there's a real change. Type any change in a field and it will enable.", CONTENT),
          faq("أريد استرجاع المحتوى الأصلي بعد أن غيّرته؟",
              "I want to restore the original content after changing it?",
              "«استرجاع النسخة الافتراضية» يعيد العنصر لمحتواه الأصلي، و«تجاهل التغييرات» يلغي التعديلات غير المحفوظة فقط.",
              "“Restore Default” returns the item to its original content; “Discard changes” cancels only unsaved edits.", CONTENT),
          faq("حذفت عنصراً بالخطأ، كيف أرجعه؟",
              "I deleted an item by mistake, how do I get it back?",
              "الحذف نهائي ولا يمكن التراجع عنه، لذلك ستحتاج لإضافته من جديد. لهذا يُفضّل جعل العنصر «مخفي» بدل حذفه إن كنت قد تحتاجه لاحقاً.",
              "Deletion is permanent and can't be undone, so you'll need to add it again. That's why hiding an item is better than deleting if you might need it later.", CONTENT),
          faq("هل يجب أن أملأ العربية والإنجليزية؟",
              "Do I have to fill both Arabic and English?",
              "يُفضّل ملء الاثنين. إن تركت الإنجليزية فارغة يظهر النص العربي بدلاً منها في النسخة الإنجليزية كحل بديل.",
              "Filling both is preferred. If you leave English empty, the Arabic text shows instead in the English version as a fallback.", CONTENT),
          faq("غيّرت لغة اللوحة، هل أثّر ذلك على الموقع؟",
              "I switched the panel language, did that affect the site?",
              "لا إطلاقاً — لغة اللوحة منفصلة تماماً عن لغة الموقع، وتغيّر واجهة اللوحة فقط.",
              "Not at all — the panel language is completely separate from the site language and only changes the panel's interface."),
          faq("كيف أغيّر رقم الواتساب على الموقع كله؟",
              "How do I change the WhatsApp number across the whole site?",
              "من [«إعدادات الموقع»](/cms/settings#field-whatsapp) → حقل رقم الواتساب. مكان واحد يتحكّم في كل أزرار الواتساب في الموقع.",
              "From [“Site Settings”](/cms/settings#field-whatsapp) → the WhatsApp number field. One place controls every WhatsApp button on the site.", IT),
          faq("أين أعدّل نصوص صفحة «خذ الخطوة لعبور» (التواصل)؟",
              "Where do I edit the “Take the Step” (contact) page texts?",
              "من [«خذ الخطوة لعبور (التواصل)»](/cms/contact#page-content) في القائمة الجانبية — كل عناوين ونصوص الصفحة. أما الإيميل والأرقام فمن [«إعدادات الموقع»](/cms/settings#field-email).",
              "From [“Take the Step (Contact)”](/cms/contact#page-content) in the sidebar — all the page's headings and texts. The email and numbers, though, are in [“Site Settings”](/cms/settings#field-email).", CONTENT),
          faq("أين أتحكّم في محتوى نافذة «عرض التفاصيل» لقصة نجاح؟",
              "Where do I control a success story's “View Details” popup?",
              "من داخل محرّر القصة نفسها في «أبطال عبور» → قسم «نافذة عرض التفاصيل». لكل قصة تفاصيلها المستقلة.",
              "Inside that story's own editor in “Oboor’s Champions” → the “View Details popup” section. Each story has its own separate details.", CONTENT),
          faq("لماذا لا أجد حقل «الحي» أو «ساعات العمل» أو «التقييم» في الفرع؟",
              "Why can't I find the “District”, “Working Hours”, or “Rating” field on a branch?",
              "أُخفيت هذه الحقول من محرّر الفرع لأنها غير مستخدمة حالياً (لتقليل الزحام). يمكن إرجاعها عند الحاجة عبر فريق الدعم.",
              "These fields were hidden from the branch editor because they're currently unused (to reduce clutter). They can be restored if needed via the support team.", CONTENT),
          faq("هل الفروع تتشارك نفس الخدمات؟",
              "Do branches share the same services?",
              "لا؛ كل فرع صار يتحكّم في خدماته وبطاقاته وملفه (PDF) ونصوص أقسامه بشكل مستقل تماماً من محرّره الخاص.",
              "No; each branch now controls its own services, cards, profile (PDF), and section texts completely independently from its own editor.", CONTENT),
          faq("لماذا لا تظهر أسهم الترتيب في الأخبار؟",
              "Why don't the reorder arrows show for news?",
              "لأن الأخبار والوظائف تُرتَّب تلقائياً بالأحدث أولاً، فلا تحتاج لترتيب يدوي.",
              "Because news and jobs are ordered automatically (newest first), so they don't need manual ordering.", CONTENT),
          faq("رفع صورة السيرة الذاتية أعطى خطأ؟",
              "Uploading a CV file gave an error?",
              "يجب أن يكون الملف بصيغة PDF أو DOC أو DOCX وحجمه أقل من 10 ميجابايت.",
              "The file must be a PDF, DOC, or DOCX and under 10 MB.", IT),
          faq("نسبة الاكتمال ليست 100%، هل هذه مشكلة؟",
              "Completion isn't 100%, is that a problem?",
              "لا، هي مجرد تنبيه للحقول الأساسية الناقصة. املأ ما هو مكتوب في «الحقول الناقصة» للوصول إلى 100%.",
              "No, it just flags the essential missing fields. Fill what's listed under “Missing” to reach 100%.", CONTENT),
          faq("لماذا تظهر بيانات الطلبات بالعربية حتى في النسخة الإنجليزية؟",
              "Why do request details appear in Arabic even in the English panel?",
              "لأنها ما كتبه الزائر نفسه في النموذج، فتُعرض كما أرسلها بلغته.",
              "Because it's what the visitor typed in the form, so it's shown as sent, in their language.", REQUESTS),
          faq("ما هي «المعاينة الحيّة» التي تظهر بجانب الحقول؟",
              "What is the “live preview” next to the fields?",
              "صورة طبق الأصل من القسم كما سيظهر على الموقع، تتحدّث مع كل حرف تكتبه — للعرض فقط، وتكتب أنت في الحقول ثم تضغط «حفظ». (تفاصيل في قسم «المعاينة الحيّة بجانب الحقول».)",
              "A faithful preview of the section as it will look on the site, updating as you type — it's view-only; you type in the fields then click “Save”. (Details in “Live Preview Beside the Fields”.)", CONTENT),
          faq("كيف أقصّ صورة أو أعدّل سطوعها وأبعادها؟",
              "How do I crop an image or adjust its brightness and dimensions?",
              "بزر «تعديل الصورة» بجانب أي صورة — يفتح محرّرًا فيه قصّ وأبعاد جاهزة وتكبير وتدوير وسطوع/تباين/تشبّع وعرض إخراج، بمعاينة حيّة، ثم «اعتماد». متاح لكل صور اللوحة.",
              "Use the “Edit Image” button next to any image — it opens an editor with crop, ready ratios, zoom, rotate, brightness/contrast/saturation, and output width, with a live preview, then “Apply”. Available for every image in the panel.", CONTENT),
          faq("هل يمكنني رفع فيديو في معرض الفرع؟ وهل له صوت؟",
              "Can I upload a video to the branch gallery? Does it have sound?",
              "نعم، ارفعه بنفس زر إضافة الصور (حتى 50 ميجا). في المعرض يعمل تلقائيًا بلا صوت وأول ما يخلص ينتقل للتالي؛ وفي العرض المكبّر يمكن للزائر تشغيل الصوت.",
              "Yes, upload it with the same Add button as photos (up to 50 MB). In the gallery it plays automatically muted and moves to the next when it ends; in the enlarged viewer the visitor can turn the sound on.", CONTENT),
          faq("هل رفع صورة كبيرة (بضع عشرات الميجابايت) سيُبطئ الموقع؟",
              "Will uploading a large image (tens of MB) slow the site down?",
              "لا — النظام يولّد تلقائيًا نسخة ويب سريعة ومحسّنة يراها الزائر، ويحتفظ بالأصل الكامل عندك. ارفع بأعلى جودة بلا قلق.",
              "No — the system automatically generates a fast, optimized web version for visitors and keeps your full original. Upload at the highest quality without worry.", CONTENT),
          faq("هل يمكن إظهار قصة نجاح داخل صفحة فرع معيّن؟",
              "Can a success story appear inside a specific branch's page?",
              "لا؛ قصص النجاح تُعرض في صفحة «أبطال عبور» فقط (وفي قسمها بالصفحة الرئيسية)، وتُدار من [صفحة «أبطال عبور (قصص النجاح)»](/cms/content/success). صفحات الفروع لم يعد فيها قسم لقصص النجاح.",
              "No; success stories are shown only on the “Oboor’s Champions” page (and its section on the home page), managed from [the “Oboor’s Champions (Success Stories)” page](/cms/content/success). Branch pages no longer have a success stories section.", CONTENT),
          faq("نسيت كلمة المرور أو أريد تغييرها؟",
              "I forgot the password or want to change it?",
              "وأنت مسجّل الدخول: غيّرها بنفسك من [صفحة «حسابي»](/cms/account#change-password) → قسم «تغيير كلمة المرور». وإن نسيتها تمامًا: اضغط «نسيت كلمة المرور؟» في شاشة الدخول واكتب بريدك الرسمي ليصلك رابط إعادة التعيين. وإن لم يكن لحسابك بريد مسجّل، فاطلب من فريق تقنية المعلومات تعيين كلمة مرور جديدة.",
              "While signed in: change it yourself from the “My Account” page → the “Change Password” section. If you forgot it entirely: click “Forgot password?” on the sign-in screen and enter your official email to receive a reset link. If your account has no email saved, ask the IT team to set a new password."),
          faq("لماذا لا أرى بعض الأقسام في القائمة، أو تظهر لي رسالة «ليس لديك صلاحية»؟",
              "Why don't I see some sections in the menu, or get a “You don't have permission” message?",
              "كل فريق يرى ما يخصّه فقط: التسويق يرى محتوى الموقع، وخدمة العملاء ترى الطلبات والرسائل، وحساب الفرع يرى طلبات الالتحاق الخاصة بفرعه، وفريق تقنية المعلومات يرى كل شيء. هذا الدليل نفسه مخصّص لفريقك. لو احتجت صلاحية إضافية اطلبها من فريق تقنية المعلومات.",
              "Each team sees only what concerns it: Marketing sees the site content, Customer Service sees requests and messages, a branch account sees its own branch's admission requests, and IT sees everything. This guide itself is tailored to your team. If you need extra access, ask the IT team."),
          faq("كلمة المرور صحيحة لكن الدخول مرفوض؟",
              "My password is correct but sign-in is rejected?",
              "تأكّد أن لوحة المفاتيح على اللغة الإنجليزية وأن Caps Lock مطفأ (ستظهر لك رسالة تنبيه تحت الحقل لو كان أحدهما سبب المشكلة). المسافات الزائدة والأرقام العربية تُصحَّح تلقائيًا. لو استمرت المشكلة تواصل مع الدعم الفني.",
              "Make sure the keyboard is set to English and Caps Lock is off (a warning appears under the field if either is the cause). Extra spaces and Arabic digits are fixed automatically. If it persists, contact IT."),
          faq("أين أجد الشكاوى؟",
              "Where do I find complaints?",
              "في قسم مستقل اسمه [«الشكاوى»](/cms/submissions/complaint) ضمن «الطلبات والرسائل». كل رسالة يختار فيها الزائر نوع «حماية المستفيد» تنتقل إليه تلقائيًا برقم يبدأ بـ CMP.",
              "In a separate section called [“Complaints”](/cms/submissions/complaint) under “Requests & Messages”. Every message where the visitor picks “Beneficiary Protection” moves there automatically, with a number starting CMP.", REQUESTS),
          faq("لماذا لا أستطيع حذف طلب؟",
              "Why can't I delete a request?",
              "حذف الطلبات متاح لفريق تقنية المعلومات فقط حفاظًا على البيانات، أمّا المتابعة (الإسناد والحالة والرد والملاحظات) فمتاحة لك كاملة. وإذا احتاج طلبٌ إلى الحذف (مثل رسالة مكرّرة أو تجريبية) فأرسل رقمه المرجعي إلى فريق تقنية المعلومات.",
              "Deleting requests is limited to the IT team to protect the data, while follow-up (assignment, status, replies, notes) is fully available to you. If a request needs deleting (e.g. a duplicate or test message), send its reference number to the IT team.", [...CS, ...BR]),
          faq("ماذا يعني «تمت المشاركة» في نتائج التقييم؟",
              "What does “Shared” mean in assessment results?",
              "أن وليّ الأمر ضغط زر مشاركة النتيجة عبر واتساب مع الفرع (أو الرقم الموحّد). هو لا يؤكّد إرسال الرسالة، لذلك تحقّق من الفرع أن الموعد حُجز ثم حدّث «حالة المتابعة».",
              "That the parent clicked the button to share the result on WhatsApp with the branch (or the unified number). It doesn't confirm the message was sent, so check with the branch that the appointment was booked, then update the “Follow-up status”.", REQUESTS),
        ],
      },
      {
        id: "glossary",
        title_ar: "مسرد المصطلحات",
        title_en: "Glossary",
        intro_ar: "تعريفات سريعة لأهم المصطلحات في اللوحة.",
        intro_en: "Quick definitions of the main terms used in the panel.",
        glossary: [
          term("منشور / مخفي", "Published / Hidden", "«منشور» يعني أن العنصر يظهر للزوّار، و«مخفي» يعني أنه محفوظ لكن لا يظهر على الموقع.", "“Published” means the item is visible to visitors; “Hidden” means it's saved but not shown on the site.", CONTENT),
          term("نسبة الاكتمال", "Completion", "مؤشّر أعلى المحرّر يوضّح كم من الحقول الأساسية تم ملؤه، ويذكّرك بالحقول الناقصة.", "A meter at the top of the editor showing how many essential fields are filled, reminding you of missing ones.", CONTENT),
          term("بطاقة (Card)", "Card", "عنصر مركّب يجمع عنوان + وصف + أيقونة/صورة معاً، ويظهر ككرت على الموقع.", "A composite item that groups a title + description + icon/image together, shown as a card on the site.", CONTENT),
          term("قسم / بلوك", "Section / Block", "جزء من صفحة (مثل الهيرو أو قسم المميزات) تُدار عناصره ونصوصه معاً.", "A part of a page (like the hero or features section) whose items and texts are managed together.", CONTENT),
          term("معاينة (Preview)", "Preview", "فتح الصفحة الحقيقية بتعديلاتك الحالية قبل الحفظ للتأكّد من الشكل النهائي.", "Opening the real page with your current unsaved changes to check the final look before saving.", CONTENT),
          term("المعاينة الحيّة (Section View)", "Live Preview (Section View)", "عمود بجانب الحقول يعرض القسم طبق الأصل كما سيظهر على الموقع، ويتحدّث لحظيًا مع الكتابة — للعرض فقط.", "A column beside the fields showing the section exactly as it'll look on the site, updating live as you type — view-only.", CONTENT),
          term("محرّر الصور", "Image Editor", "أداة تفتح بزر «تعديل الصورة» للقصّ وضبط الأبعاد والتكبير والتدوير والسطوع/التباين/التشبّع بمعاينة حيّة.", "A tool opened by the “Edit Image” button for cropping, sizing, zooming, rotating, and brightness/contrast/saturation with a live preview.", CONTENT),
          term("المعرّف (slug)", "Identifier (slug)", "اسم تقني فريد يُنشأ تلقائياً لكل عنصر — لا تحتاج للتعامل معه عادةً.", "A unique technical name generated automatically for each item — you normally don't deal with it.", CONTENT),
          term("الطلبات والرسائل", "Requests & Messages", "كل ما يرسله الزوّار عبر النماذج (تواصل، شكاوى، التحاق، توظيف، تقييم) ويصلك في اللوحة.", "Everything visitors send via the forms (contact, complaints, admission, jobs, assessment) that arrives in the panel.", REQUESTS),
          term("حماية المستفيد", "Beneficiary Protection", "نوع في نموذج التواصل يختاره الزائر لتقديم شكوى أو بلاغ؛ الرسالة تنتقل تلقائيًا إلى قسم «الشكاوى».", "A type in the contact form that visitors pick to file a complaint or report; the message moves automatically to the “Complaints” section.", REQUESTS),
          term("الرقم المرجعي", "Reference number", "رقم فريد لكل طلب يبدأ بنوعه: MSG رسالة، CMP شكوى، REG طلب التحاق، ASM نتيجة تقييم. يظهر للعميل ليتابع به.", "A unique number for each request that starts with its type: MSG message, CMP complaint, REG admission, ASM assessment. The customer sees it to follow up.", ADM),
          term("التذكرة / المتابعة", "Ticket / Follow-up", "طريقة التعامل مع كل طلب حتى إغلاقه: موظف مسؤول، وحالة (جديد، قيد المعالجة، مغلق)، وردود وملاحظات.", "How each request is handled until it's closed: an assigned employee, a status (New, In progress, Closed), and replies and notes.", ADM),
          term("سجل المتابعة", "Activity log", "قائمة بكل ما تمّ على الطلب — الإسناد وتغيير الحالة والردود والملاحظات — مع اسم من قام به ووقته.", "A list of everything done on a request — assignment, status changes, replies and notes — with who did it and when.", ADM),
          term("ملاحظة داخلية", "Internal note", "ملاحظة تكتبها لزملائك على الطلب، ولا تظهر للعميل أبدًا.", "A note you write on a request for your colleagues; the customer never sees it.", ADM),
          term("مدة الإغلاق", "Time to close", "الوقت من وصول الطلب حتى تغيير حالته إلى «مغلق»، ويُحسب تلقائيًا.", "The time from when a request arrived until it was set to “Closed”, calculated automatically.", REQUESTS),
          term("تمت المشاركة", "Shared", "مؤشّر في نتائج التقييم يعني أن وليّ الأمر ضغط زر مشاركة النتيجة عبر واتساب.", "An indicator in assessment results meaning the parent clicked the button to share the result on WhatsApp.", REQUESTS),
          term("حساب فرع", "Branch account", "حساب مربوط بفرع واحد، يرى طلبات الالتحاق الخاصة بذلك الفرع فقط ويتابعها.", "An account linked to one branch that sees and follows up only that branch's admission requests.", [...IT, ...BR]),
          term("تصدير (Export)", "Export", "تنزيل الطلبات كملف Excel منسّق للأرشفة أو المشاركة.", "Downloading requests as a formatted Excel file for archiving or sharing.", REQUESTS),
        ],
      },
    ],
  },
];
