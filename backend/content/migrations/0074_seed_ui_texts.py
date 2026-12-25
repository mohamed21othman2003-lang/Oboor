# -*- coding: utf-8 -*-
"""نصوص كانت مكتوبة في كود الواجهة وصارت قابلة للتعديل من لوحة التحكم.

كل عنصر يُنشأ بالنص الحالي نفسه الظاهر على الموقع (لا تغيير في المحتوى)، مع بيانات عرض
داخل اللوحة فقط (admin): اسم العنصر الودّي، والحقول التي تخصّه، وتسميات حقوله، ونوع المعاينة.
الإنشاء بـ get_or_create فلا يُمسّ أي عنصر موجود. وتُضاف بيانات العرض لعناصر موجودة فقط إن كانت فارغة.
"""
from django.db import migrations

ROWS = []


def R(page, block, key, label, kind="heading", title=None, text=None, tagline=None, data=None,
      fields=None, flabels=None, note=None, value=""):
    """عنصر جديد. label/title/text/tagline/note = (عربي, إنجليزي). data = ([عربي], [إنجليزي])."""
    admin = {"label": list(label), "kind": kind}
    if fields:
        admin["fields"] = list(fields)
    else:
        f = []
        if tagline is not None:
            f.append("tagline")
        if title is not None:
            f.append("title")
        if text is not None:
            f.append("text")
        if data is not None:
            f.append("data")
        admin["fields"] = f
    for k, v in (flabels or {}).items():
        admin[k] = list(v)
    if note:
        admin["note"] = list(note)
    order = sum(1 for r in ROWS if r["page"] == page and r["block"] == block)
    ROWS.append(dict(
        page=page, block=block, key=key, order=100 + order, value=value,
        title_ar=(title or ("", ""))[0], title_en=(title or ("", ""))[1],
        text_ar=(text or ("", ""))[0], text_en=(text or ("", ""))[1],
        tagline_ar=(tagline or ("", ""))[0], tagline_en=(tagline or ("", ""))[1],
        data_ar=list((data or ([], []))[0]), data_en=list((data or ([], []))[1]),
        admin=admin,
    ))


BTN = {"title": ("نص الزر", "Button text")}
HEAD = {"title": ("العنوان", "Heading"), "text": ("الوصف", "Description")}
FIELD = {"title": ("اسم الحقل", "Field label"), "text": ("النص الإرشادي داخل الحقل", "Placeholder text")}
MSG = {"title": ("نص الرسالة", "Message text")}
OPTS = {"data": ("الخيارات (كل خيار في حقل مستقل)", "Options (one per field)")}
SEO = {"title": ("عنوان الصفحة في المتصفح ونتائج البحث", "Page title (browser tab and search results)"),
       "text": ("وصف الصفحة في نتائج البحث (120–160 حرفًا)", "Search results description (120–160 characters)")}
SEO_NOTE = ("يظهر العنوان في تبويب المتصفح وفي نتائج جوجل، ويُضاف إليه تلقائيًا «| عبور». والوصف يظهر تحت العنوان في نتائج البحث.",
            "The title shows in the browser tab and in Google results; “| Oboor” is appended automatically. The description shows under the title in search results.")


def SEO_ROW(page, title, desc):
    R(page, "seo", "meta", ("عنوان الصفحة ووصفها في محركات البحث", "Page title and search description"), "seo",
      title=title, text=desc, flabels=SEO, note=SEO_NOTE)


# ======================================================================
# عناصر مشتركة (إعدادات الموقع)
# ======================================================================
R("site", "cta_buttons", "badge", ("الشارة الافتراضية فوق العنوان", "Default badge above the heading"), "badge",
  title=("خدمة العملاء متاحة على مدار الساعة", "Customer service available around the clock"),
  flabels={"title": ("نص الشارة", "Badge text")},
  note=("تظهر في شريط التواصل أسفل الصفحات التي لم يُحدَّد لها نص شارة خاص.", "Shown in the bottom contact bar on pages without their own badge text."))
R("site", "cta_buttons", "apply", ("زر «طلب التحاق»", "“Apply Now” button"), "button",
  title=("طلب التحاق", "Apply Now"), flabels=BTN)
R("site", "cta_buttons", "whatsapp", ("زر الواتساب", "WhatsApp button"), "button",
  title=("تواصل عبر الواتساب", "Contact via WhatsApp"), flabels=BTN,
  note=("رقم الواتساب نفسه يُعدَّل من حقل «رقم الواتساب» في إعدادات الموقع.", "The WhatsApp number itself is edited in the “WhatsApp number” field of Site Settings."))
R("site", "cta_buttons", "branches", ("زر «اعثر على أقرب فرع»", "“Find Nearest Branch” button"), "button",
  title=("اعثر على أقرب فرع", "Find Nearest Branch"), flabels=BTN)

R("site", "notfound", "main", ("العنوان والوصف", "Heading and description"), "heading",
  title=("الصفحة غير موجودة", "Page not found"),
  text=("عذراً، الصفحة التي تبحث عنها غير متوفرة — قد تكون نُقلت أو حُذفت أو أن الرابط غير صحيح.",
        "Sorry, the page you're looking for isn't available — it may have been moved, removed, or the link is incorrect."),
  flabels=HEAD)
R("site", "notfound", "home_btn", ("زر العودة للرئيسية", "Back-to-home button"), "button",
  title=("العودة للرئيسية", "Back to home"), flabels=BTN)
R("site", "notfound", "news_btn", ("زر تصفّح إعلامنا", "Browse-media button"), "button",
  title=("تصفّح إعلامنا", "Browse our news"), flabels=BTN)


# ======================================================================
# الرئيسية
# ======================================================================
SEO_ROW("home", ("مركز عبور للرعاية اليومية والتأهيل | Oboor", "Oboor Center for Daily Care & Rehabilitation | Oboor"),
        ("مركز عبور للرعاية اليومية والتأهيل — برامج وخدمات عيادية متخصصة لذوي الإعاقة: التدخل المبكر، النطق والتخاطب، العلاج الوظيفي والطبيعي في فروعنا بالمملكة.",
         "Oboor Center for Daily Care & Rehabilitation — specialized programs and clinical services for people with disabilities: early intervention, speech and language, occupational and physical therapy across our branches in the Kingdom."))
R("home", "smart_search", "cta", ("زر البحث", "Search button"), "button",
  title=("اتخذ الخطوة الأولى الآن", "Take the First Step Now"), flabels=BTN)
R("home", "smart_search", "browse", ("عبارة «تصفح مباشرة»", "“Browse directly” label"), "label",
  title=("تصفح مباشرة:", "Browse directly:"), flabels={"title": ("النص", "Text")})
R("home", "smart_search", "cat_programs", ("اسم الفئة الأولى", "First category name"), "button",
  title=("برامج تأهيلية", "Rehabilitation Programs"), flabels={"title": ("اسم الفئة", "Category name")},
  note=("يظهر في أزرار «تصفح مباشرة» وفي القائمة المنسدلة «الفئة الرئيسية».", "Shown in the “Browse directly” buttons and the “Main Category” dropdown."))
R("home", "smart_search", "cat_clinical", ("اسم الفئة الثانية", "Second category name"), "button",
  title=("خدمات عيادية", "Clinical Services"), flabels={"title": ("اسم الفئة", "Category name")})
R("home", "smart_search", "cat_techniques", ("اسم الفئة الثالثة", "Third category name"), "button",
  title=("تقنيات تأهيلية", "Rehabilitation Technologies"), flabels={"title": ("اسم الفئة", "Category name")})

# عناصر موجودة: (page, block, key) → تحديثات تُطبَّق فقط على الحقول الفارغة
EXISTING = []


def X(page, block, key, label=None, fields=None, flabels=None, note=None, kind=None, **values):
    """تحديث عنصر موجود: بيانات العرض في اللوحة + قيم افتراضية للحقول الفارغة فقط."""
    upd = dict(values)
    admin = {}
    if label:
        admin["label"] = list(label)
    if kind:
        admin["kind"] = kind
    if fields:
        admin["fields"] = list(fields)
    for k, v in (flabels or {}).items():
        admin[k] = list(v)
    if note:
        admin["note"] = list(note)
    if admin:
        upd["admin"] = admin
    EXISTING.append(((page, block, key), upd))


# الشهادات: حقل الشعار يظهر لكل شهادة (اختياري)
X("home", "certs", "cert1", note=("يمكن رفع شعار الشهادة ليظهر داخل الختم الدائري بدل اسمها.",
                                  "You can upload the certificate logo to show inside the round seal instead of its name."))


# ======================================================================
# عن عبور
# ======================================================================
X("about", "hero", "about-hero",
  tagline_ar="عن **عبور**", tagline_en="About **Oboor**",
  fields=["tagline", "title", "text"],
  flabels={"tagline": ("العنوان الرئيسي للصفحة", "Main page heading"),
           "title": ("السطر الصغير فوق العنوان", "Small line above the heading"),
           "text": ("الفقرة تحت العنوان", "Paragraph under the heading")})
R("about", "strategy", "heading", ("رأس قسم الرسالة والرؤية", "Mission & vision section header"), "heading",
  tagline=("توجهاتنا الاستراتيجية", "Strategic Directions"),
  title=("رسالتنا ورؤيتنا", "Mission and Vision"),
  flabels={"tagline": ("السطر الصغير فوق العنوان", "Small line above the heading"), "title": ("العنوان", "Heading")})
X("about", "mission", "about-mission", tagline_ar="رسالتنا", tagline_en="Mission",
  fields=["tagline", "title", "text"],
  flabels={"tagline": ("الكلمة الصغيرة داخل البطاقة", "Small word inside the card"), "title": ("العنوان", "Heading"), "text": ("النص", "Text")})
X("about", "vision", "about-vision", tagline_ar="رؤيتنا", tagline_en="Vision",
  fields=["tagline", "title", "text"],
  flabels={"tagline": ("الكلمة الصغيرة داخل البطاقة", "Small word inside the card"), "title": ("العنوان", "Heading"), "text": ("النص", "Text")})
X("about", "cta", "about-cta", tagline_ar="خذ الخطوة لعبور", tagline_en="Take the First Step to Oboor",
  fields=["title", "text", "tagline"],
  flabels={"title": ("العنوان", "Heading"), "text": ("النص", "Text"), "tagline": ("نص الزر", "Button text")})
X("about", "branches", "about-branches",
  note=("الفروع المعروضة في البطاقات تُختار من «مراكزنا»: افتح الفرع وفعّل خيار «يظهر في نبذة عن الفروع بصفحة عن عبور».",
        "The branches shown in the cards are chosen in “Our Centers”: open a branch and enable “Show in About Oboor branches”."))

# فروع «نبذة عن الفروع» الحالية (كانت محددة في الكود) — تُفعَّل لها علامة الظهور
ABOUT_BRANCHES = ["branch-14", "branch-11", "branch-20", "branch-31", "branch-25", "branch-10", "branch-19", "branch-28", "branch-30"]

# ======================================================================
# برامجنا التمكينية (الصفحة الرئيسية للبرامج + صفحات التفاصيل)
# ======================================================================
TABNOTE = ("الرقم بجوار اسم التبويب يُحسب تلقائيًا من عدد البطاقات.", "The number next to the tab name is counted automatically from the cards.")
R("programs", "tab_names", "programs", ("اسم التبويب الأول", "First tab name"), "button",
  title=("البرامج التأهيلية", "Rehabilitation Programs"), flabels={"title": ("اسم التبويب", "Tab name")}, note=TABNOTE)
R("programs", "tab_names", "clinical", ("اسم التبويب الثاني", "Second tab name"), "button",
  title=("الخدمات العيادية", "Clinical Services"), flabels={"title": ("اسم التبويب", "Tab name")})
R("programs", "tab_names", "techniques", ("اسم التبويب الثالث", "Third tab name"), "button",
  title=("التقنيات التأهيلية", "Rehabilitation Technologies"), flabels={"title": ("اسم التبويب", "Tab name")})
CARDNOTE = ("تظهر في كل بطاقات البرامج والخدمات والتقنيات (هنا وفي الصفحة الرئيسية وصفحات الفروع).",
            "Shown on every program, service and technology card (here, on the home page and on branch pages).")
R("programs", "card_labels", "suits", ("عبارة «يناسب» في البطاقة", "“Suitable for” label on the card"), "label",
  title=("يناسب", "Suitable for"), flabels={"title": ("النص", "Text")}, note=CARDNOTE)
R("programs", "card_labels", "age", ("عبارة «الفئة العمرية» في البطاقة", "“Age Group” label on the card"), "label",
  title=("الفئة العمرية:", "Age Group:"), flabels={"title": ("النص", "Text")})
R("programs", "card_labels", "details", ("زر «عرض التفاصيل» في البطاقة", "“View Details” button on the card"), "button",
  title=("عرض التفاصيل", "View Details"), flabels=BTN)

NAME_NOTE = ("اكتب {name} في مكان اسم البرنامج ليُستبدل تلقائيًا، وضع الجزء الملوّن بين نجمتين **هكذا**.",
             "Write {name} where the program name goes (it is replaced automatically), and wrap the highlighted part in **asterisks**.")
HT = {"title": ("العنوان", "Heading")}
R("program-detail", "labels", "badge", ("الشارة أعلى صفحة البرنامج", "Badge at the top of the program page"), "badge",
  title=("برامجنا التمكينية في المملكة", "Our Empowerment Programs in Saudi Arabia"), flabels={"title": ("نص الشارة", "Badge text")},
  note=("هذه العناوين مشتركة لكل صفحات البرامج.", "These headings are shared by all program pages."))
R("program-detail", "labels", "about", ("عنوان قسم «عن البرنامج»", "“About the program” heading"), "heading",
  title=("عن {name}", "About {name}"), flabels=HT, note=NAME_NOTE)
R("program-detail", "labels", "philosophy", ("عنوان قسم الفلسفة", "Philosophy heading"), "heading",
  title=("فلسفة **البرنامج**", "Program **Philosophy**"), flabels=HT)
R("program-detail", "labels", "info", ("عنوان قسم معلومات البرنامج", "Program information heading"), "heading",
  title=("معلومات **البرنامج**", "Program **Information**"), flabels=HT)
R("program-detail", "labels", "method", ("عنوان بطاقة المنهج العلمي", "Scientific methodology card title"), "label",
  title=("المنهج العلمي", "Scientific Methodology"), flabels=HT)
R("program-detail", "labels", "duration", ("عنوان بطاقة مدة البرنامج", "Program duration card title"), "label",
  title=("مدة البرنامج", "Program Duration"), flabels=HT)
R("program-detail", "labels", "target", ("عنوان بطاقة الفئة المستهدفة", "Target group card title"), "label",
  title=("الفئة المستهدفة", "Target Group"), flabels=HT)
R("program-detail", "labels", "areas", ("عنوان قسم مجالات التدريب", "Training areas heading"), "heading",
  title=("مجالات **التدريب**", "Training **Areas**"), flabels=HT,
  note=("ترقيم المجالات (01، 02…) يُحسب تلقائيًا.", "The area numbers (01, 02…) are counted automatically."))
R("program-detail", "labels", "stations", ("عنوان قسم المحطات التطبيقية", "Applied stations heading"), "heading",
  title=("المحطات التطبيقية", "Applied Stations"), flabels=HT)

R("service-detail", "labels", "badge", ("الشارة أعلى صفحة الخدمة", "Badge at the top of the service page"), "badge",
  title=("خدماتنا في المملكة", "Our Services in the Kingdom"), flabels={"title": ("نص الشارة", "Badge text")},
  note=("مشتركة لكل صفحات الخدمات العيادية. لتحديد الجزء الملوّن في عنوان الخدمة ضعه بين نجمتين **هكذا** داخل اسم الخدمة.",
        "Shared by all clinical service pages. To choose the highlighted part of a service title, wrap it in **asterisks** in the service name."))

R("technique-detail", "labels", "targets", ("عنوان «الفئات المستهدفة»", "“Target Groups” heading"), "heading",
  title=("الفئات المستهدفة", "Target Groups"), flabels=HT,
  note=("هذه العناوين مشتركة لكل صفحات التقنيات. العنوان الرئيسي لكل تقنية والسطر تحته يُعدَّلان من محرّر التقنية نفسها.",
        "These headings are shared by all technology pages. Each technology's main heading and the line under it are edited in that technology's editor."))
R("technique-detail", "labels", "offers", ("عنوان قسم «ماذا يقدم»", "“What it offers” heading"), "heading",
  title=("ماذا يقدم **{name}**", "What **{name}** offers"), flabels=HT,
  note=("اكتب {name} في مكان اسم التقنية ليُستبدل تلقائيًا.", "Write {name} where the technology name goes (it is replaced automatically)."))

# السطر اللاتيني تحت عنوان تقنية التكامل السمعي (كان مكتوبًا في الكود)
TECH_SUBHEADING = {"auditory-integration": "Auditory Integration Technology"}

# ---- يُستكمل أدناه لكل صفحة ----
# PAGES_CONTINUE


# ======================================================================
# SEO لكل صفحة رئيسية (النص الحالي نفسه)
# ======================================================================
SEO_ROW("about", ("عن عبور | مركز عبور للرعاية والتأهيل", "About Oboor | Oboor Center for Care & Rehabilitation"),
        ("تأسست مراكز عبور عام ٢٠٠٧ كأكبر سلسلة مراكز متخصصة في التشخيص والتقييم والتأهيل لذوي الإعاقة — تعرّف على رؤيتنا ورسالتنا وقيمنا وفريق قيادتنا.",
         "Founded in 2007, Oboor Centers are the largest chain specialized in the diagnosis, assessment and rehabilitation of people with disabilities."))
SEO_ROW("admission", ("طلب التحاق | مركز عبور للرعاية والتأهيل", "Apply Now | Oboor Center for Care & Rehabilitation"),
        ("سجّل طلب التحاق طفلك في مراكز عبور — نموذج بسيط وسريع، واختر الفرع الأنسب لكم، وسيتواصل معك فريقنا لاستكمال خطوات الالتحاق.",
         "Register your child at Oboor centers — a simple, quick form; choose the branch that suits you and our team will contact you to complete the admission steps."))
SEO_ROW("assessment", ("التقييم | مركز عبور للرعاية والتأهيل", "Assessment | Oboor Center for Care & Rehabilitation"),
        ("تقييم أولي مجاني وسريع لطفلك خلال دقائق — أسئلة بسيطة تساعدك على فهم احتياجاته وتحديد الخطوات الصحيحة نحو خطة تأهيل مناسبة.",
         "A free, quick preliminary assessment for your child in minutes — simple questions that help you understand their needs and identify the right steps toward a suitable rehabilitation plan."))
SEO_ROW("branches", ("مراكزنا | مركز عبور للرعاية والتأهيل", "Our Centers | Oboor Center for Care & Rehabilitation"),
        ("ابحث عن أقرب مركز عبور إليك عبر الخريطة التفاعلية، واستكشف خدمات كل فرع ومواعيده وبيانات التواصل في مختلف مناطق المملكة العربية السعودية.",
         "Find your nearest Oboor center on the interactive map, and explore each branch's services, hours, and contact details across the regions of Saudi Arabia."))
SEO_ROW("careers", ("انضم إلينا | مركز عبور للرعاية والتأهيل", "Join Us | Oboor Center for Care & Rehabilitation"),
        ("انضم إلى فريق عبور — وظائف شاغرة لأخصائيي النطق والعلاج الوظيفي والطبيعي وتحليل السلوك في فروعنا بالمملكة. قدّم طلبك اليوم.",
         "Join the Oboor team — open roles for speech, occupational, physical therapy and behaviour analysis specialists across our branches in Saudi Arabia. Apply today."))
SEO_ROW("contact", ("خذ الخطوة لعبور | مركز عبور", "Take the First Step to Oboor | Oboor Center"),
        ("تواصل مع مركز عبور للرعاية والتأهيل — أرسل استفسارك أو اطلب استشارة، وتعرّف على أرقام التواصل ومواقع فروعنا في مختلف مناطق المملكة.",
         "Get in touch with Oboor Center for Care & Rehabilitation — send an enquiry or request a consultation, and find our phone numbers and branch locations across Saudi Arabia."))
SEO_ROW("gallery", ("صور المركز | مركز عبور للرعاية والتأهيل", "Gallery | Oboor Center for Care & Rehabilitation"),
        ("معرض صور مراكز عبور — لحظات حقيقية من داخل قاعات التأهيل والأنشطة والفعاليات، تعكس بيئة الرعاية التي يعيشها أبناؤنا كل يوم.",
         "Oboor centers photo gallery — real moments from inside our rehabilitation rooms, activities, and events, reflecting the caring environment our children live every day."))
SEO_ROW("news", ("إعلامنا | مركز عبور للرعاية والتأهيل", "Media | Oboor Center for Care & Rehabilitation"),
        ("تابع إعلام عبور: أحدث الأخبار والفعاليات والورش التدريبية والمقالات التوعوية في مجال رعاية وتأهيل الأطفال ذوي الاحتياجات الخاصة.",
         "Follow Oboor's media: the latest news, events, training workshops, and awareness articles on caring for and rehabilitating children with special needs."))
SEO_ROW("programs", ("برامجنا التمكينية | البرامج والخدمات والتقنيات", "Our Empowerment Programs | Programs, Services & Technologies"),
        ("اكتشف برامج عبور التمكينية: برامج تأهيلية وخدمات عيادية متخصصة وتقنيات حديثة — التدخل المبكر، النطق والتخاطب، العلاج الوظيفي والطبيعي.",
         "Explore Oboor's empowerment programs: specialized rehabilitation programs, clinical services, and modern technologies — early intervention, speech therapy, occupational and physical therapy."))
SEO_ROW("specialists", ("روّادنا | مركز عبور للرعاية والتأهيل", "Our Pioneers | Oboor Center for Care & Rehabilitation"),
        ("تعرّف على رُوّاد عبور: نخبة من الأخصائيين المؤهلين في النطق والتخاطب والعلاج الوظيفي والطبيعي وتحليل السلوك التطبيقي والتربية الخاصة.",
         "Meet Oboor's pioneers: a select team of qualified specialists in speech therapy, occupational and physical therapy, applied behaviour analysis, and special education."))
SEO_ROW("success", ("أبطال عبور | مركز عبور للرعاية والتأهيل", "Oboor’s Champions | Oboor Center for Care & Rehabilitation"),
        ("قصص نجاح حقيقية من عائلات عبور — رحلات أطفال تطوّرت مهاراتهم وثقتهم عبر برامج التأهيل المتخصصة. اقرأ تفاصيل كل قصة ونتائجها الملموسة.",
         "Real success stories from Oboor families — journeys of children whose skills and confidence grew through specialized rehabilitation programs. Read each story and its results."))


# ======================================================================
# روّادنا
# ======================================================================
R("specialists", "grid", "heading", ("عنوان قائمة الأخصائيين", "Specialists list heading"), "heading",
  title=("روّادنا", "Our Pioneers"), flabels={"title": ("العنوان", "Heading")})
R("specialists", "filter", "specialties", ("خيارات فلتر «التخصص»", "“Specialty” filter options"), "options",
  data=(["علاج وظيفي", "تخاطب وتواصل", "تعديل سلوك", "علاج طبيعي", "تربية خاصة", "تكامل حسي", "تأهيل النطق واللغة", "علم النفس التربوي"],
        ["Occupational Therapy", "Speech & Communication", "Behavior Modification", "Physical Therapy", "Special Education", "Sensory Integration", "Speech & Language Rehab", "Educational Psychology"]),
  flabels=OPTS,
  note=("يُضاف إليها تلقائيًا تخصص أي أخصائي موجود. أما خيارات «الخبرة» و«المنطقة / الفرع» فتُؤخذ تلقائيًا من بيانات الأخصائيين والفروع.",
        "Any existing specialist's specialty is added automatically. The “Experience” and “Region / Branch” options come automatically from the specialists and branches data."))
R("specialists", "join", "apply_btn", ("زر «قدّم الآن»", "“Apply Now” button"), "button",
  title=("قدّم الآن", "Apply Now"), flabels=BTN, note=("يفتح صفحة «انضم إلينا».", "Opens the “Join Us” page."))


# ======================================================================
# أبطال عبور
# ======================================================================
R("success", "grid", "heading", ("عنوان قائمة القصص", "Stories list heading"), "heading",
  title=("قصص نجاح العملاء", "Client Success Stories"), flabels={"title": ("العنوان", "Heading")},
  note=("عدد القصص بجانب العنوان يُحسب تلقائيًا. وعدد النجوم لكل قصة يُعدَّل من محرّر القصة نفسها.",
        "The story count next to the heading is automatic. Each story's star rating is edited in that story's editor."))
R("success", "cta", "primary_btn", ("زر «قيّم الحالة الآن»", "“Assess the Case Now” button"), "button",
  title=("قيّم الحالة الآن", "Assess the Case Now"), flabels=BTN, note=("يفتح صفحة «التقييم».", "Opens the Assessment page."))


# ======================================================================
# مراكزنا
# ======================================================================
R("branches", "hero", "explorer_heading", ("عنوان «تصفّح الفروع بالمنطقة»", "“Browse Branches by Region” heading"), "heading",
  title=("تصفّح الفروع **بالمنطقة**", "Browse Branches **by Region**"),
  text=("اختر المنطقة من القائمة لعرض جميع الفروع التابعة لها بشكل مفصّل.", "Choose a region from the list to view all of its branches in detail."),
  flabels=HEAD, note=("الجزء بين نجمتين **هكذا** يظهر باللون المميّز.", "The part between **asterisks** shows in the highlight colour."))
# ليظهر في اللوحة بترتيب الصفحة: بعد العنوان الرئيسي وقبل عنوان الخريطة
REORDER = [
    # (page, block, key, الترتيب الحالي المتوقَّع, الترتيب الجديد) — لا يُطبَّق إن غيّره المستخدم
    ("branches", "hero", "features_heading", 3, 4),
    ("branches", "hero", "map_heading", 2, 3),
    ("branches", "hero", "explorer_heading", 100, 2),
]


# ======================================================================
# خذ الخطوة لعبور (التواصل)
# ======================================================================
CARD = {"title": ("العنوان", "Title"), "text": ("السطر التوضيحي", "Helper line"), "tagline": ("نص الزر", "Button text")}
X("contact", "info", "unified", fields=["title", "text", "tagline"], flabels=CARD, tagline_ar="اتصل الآن", tagline_en="Call Now",
  note=("الرقم نفسه يُعدَّل من «إعدادات الموقع».", "The number itself is edited in Site Settings."))
X("contact", "info", "customer", fields=["title", "text", "tagline"], flabels=CARD, tagline_ar="اتصل الآن", tagline_en="Call Now",
  note=("الرقم نفسه يُعدَّل من «إعدادات الموقع».", "The number itself is edited in Site Settings."))
X("contact", "info", "email", fields=["title", "text", "tagline"], flabels=CARD, tagline_ar="تواصل الآن", tagline_en="Contact Us",
  note=("البريد نفسه يُعدَّل من «إعدادات الموقع».", "The email itself is edited in Site Settings."))

R("contact", "form_fields", "name", ("حقل الاسم", "Name field"), "field",
  title=("الاسم الكامل", "Full Name"), text=("أدخل اسمك الكامل", "Enter your full name"), flabels=FIELD)
R("contact", "form_fields", "phone", ("حقل الجوال", "Mobile field"), "field",
  title=("رقم الجوال", "Mobile Number"), flabels={"title": ("اسم الحقل", "Field label")},
  note=("صيغة الرقم (05XXXXXXXX) والتحقق منه ثابتان.", "The number format (05XXXXXXXX) and its validation are fixed."))
R("contact", "form_fields", "branch", ("حقل الفرع", "Branch field"), "field",
  title=("اختر الفرع", "Choose Branch"), text=("اختر الفرع", "Choose Branch"), flabels=FIELD,
  note=("قائمة الفروع تُؤخذ تلقائيًا من «مراكزنا».", "The branch list comes automatically from “Our Centers”."))
R("contact", "form_fields", "type", ("عنوان «نوع الرسالة»", "“Message type” label"), "field",
  title=("نوع الرسالة", "Message Type"), flabels={"title": ("اسم الحقل", "Field label")})
TYPE_NOTE = ("يتغيّر الاسم الظاهر فقط؛ ويبقى تصنيف الطلب عند الفريق كما هو.", "Only the visible name changes; the request category the team receives stays the same.")
R("contact", "form_fields", "type_service", ("خيار «خدمة»", "“Service” option"), "options",
  title=("خدمة", "Service"), flabels={"title": ("اسم الخيار", "Option name")}, note=TYPE_NOTE)
R("contact", "form_fields", "type_suggestion", ("خيار «مقترح»", "“Suggestion” option"), "options",
  title=("مقترح", "Suggestion"), flabels={"title": ("اسم الخيار", "Option name")}, note=TYPE_NOTE)
R("contact", "form_fields", "type_protection", ("خيار «حماية المستفيد»", "“Beneficiary Protection” option"), "options",
  title=("حماية المستفيد", "Beneficiary Protection"), flabels={"title": ("اسم الخيار", "Option name")}, note=TYPE_NOTE)
R("contact", "form_fields", "message", ("حقل الرسالة", "Message field"), "field",
  title=("الرسالة", "Message"), text=("اكتب رسالتك هنا...", "Write your message here..."), flabels=FIELD)
R("contact", "form_fields", "submit", ("زر الإرسال", "Submit button"), "button",
  title=("إرسال الطلب", "Submit Request"), flabels=BTN)

R("contact", "form_messages", "sending", ("أثناء الإرسال", "While sending"), "message",
  title=("جارٍ الإرسال...", "Sending..."), flabels=MSG)
R("contact", "form_messages", "success", ("رسالة نجاح الإرسال", "Success message"), "message",
  title=("تم إرسال رسالتك بنجاح", "Your message has been sent"),
  text=("شكراً لتواصلك مع مركز عبور. استلمنا رسالتك وسيتواصل معك فريقنا في أقرب وقت.",
        "Thank you for reaching out to Oboor Center. We've received your message and our team will contact you shortly."),
  flabels={"title": ("العنوان", "Heading"), "text": ("النص", "Text")},
  note=("رقم الطلب يظهر تحتها تلقائيًا.", "The request number shows under it automatically."))
R("contact", "form_messages", "again", ("زر «إرسال رسالة أخرى»", "“Send another message” button"), "button",
  title=("إرسال رسالة أخرى", "Send another message"), flabels=BTN)
R("contact", "form_messages", "branch_required", ("تنبيه: لم يُختر فرع", "Alert: no branch chosen"), "message",
  title=("يرجى اختيار الفرع.", "Please choose a branch."), flabels=MSG)
R("contact", "form_messages", "duplicate", ("تنبيه: طلب مكرّر", "Alert: duplicate request"), "message",
  title=("تم إرسال هذا الطلب مسبقاً بالفعل.", "This request has already been submitted."), flabels=MSG)
R("contact", "form_messages", "error", ("تنبيه: خطأ في الإرسال", "Alert: sending failed"), "message",
  title=("حدث خطأ، حاول مرة أخرى.", "Something went wrong, please try again."), flabels=MSG,
  note=("رسائل التحقق من الاسم ورقم الجوال موحّدة لكل نماذج الموقع.", "The name and mobile validation messages are shared by all site forms."))


# ======================================================================
# طلب التحاق
# ======================================================================
X("admission", "cta", "main", fields=["data"],
  flabels={"data": ("المميزات (تظهر كعلامات صح)", "Features (shown with check marks)")},
  data_ar=["أخصائيون معتمدون", "استجابة فورية", "متابعة مستمرة"],
  data_en=["Certified Specialists", "Immediate Response", "Continuous Follow-Up"])

R("admission", "form_sections", "intro", ("عنوان النموذج ووصفه", "Form heading and description"), "heading",
  title=("ابدأ التسجيل", "Start Registration"),
  text=("املأ النموذج أدناه لطلب التحاق طفلك بأحد مراكزنا وسيتواصل معك أحد ممثلينا في أقرب وقت ممكن.",
        "Fill out the form below to apply for your child's enrollment at one of our branches, and one of our representatives will contact you as soon as possible."),
  flabels=HEAD)
SEC = {"title": ("عنوان المجموعة", "Group heading")}
R("admission", "form_sections", "child", ("مجموعة «بيانات الطفل»", "“Child's Information” group"), "heading",
  title=("بيانات الطفل", "Child's Information"), flabels=SEC)
R("admission", "form_sections", "service", ("مجموعة «الخدمة والفرع»", "“Service & Branch” group"), "heading",
  title=("الخدمة المطلوبة والفرع", "Requested Service & Branch"), flabels=SEC)
R("admission", "form_sections", "parent", ("مجموعة «بيانات ولي الأمر»", "“Parent's Information” group"), "heading",
  title=("بيانات ولي الأمر", "Parent's Information"), flabels=SEC)
R("admission", "form_sections", "extra", ("مجموعة «معلومات إضافية»", "“Additional Information” group"), "heading",
  title=("معلومات إضافية", "Additional Information"), flabels=SEC)

FIELD_OPTS = {"title": ("اسم الحقل", "Field label"), "data": ("الخيارات (كل خيار في حقل مستقل)", "Options (one per field)")}
FL = {"title": ("اسم الحقل", "Field label")}
R("admission", "form_fields", "childName", ("حقل اسم الطفل", "Child name field"), "field",
  title=("اسم الطفل", "Child's Name"), text=("أدخل اسم طفلك", "Enter your child's name"), flabels=FIELD)
R("admission", "form_fields", "childAge", ("حقل العمر", "Age field"), "field",
  title=("العمر (بالسنوات)", "Age (years)"), text=("مثال: 4", "Example: 4"), flabels=FIELD)
R("admission", "form_fields", "gender", ("حقل الجنس", "Gender field"), "field",
  title=("الجنس", "Gender"), data=(["ذكر", "أنثى"], ["Male", "Female"]), flabels=FIELD_OPTS)
R("admission", "form_fields", "nationalId", ("حقل رقم الهوية", "ID number field"), "field",
  title=("رقم الهوية / الإقامة (للطفل)", "Child's ID / Iqama Number"), text=("10 أرقام", "10 digits"), flabels=FIELD,
  note=("شرط الرقم (10 أرقام تبدأ بـ 1 أو 2) ثابت.", "The rule (10 digits starting with 1 or 2) is fixed."))
R("admission", "form_fields", "beneficiaryNo", ("حقل رقم المستفيد", "Beneficiary number field"), "field",
  title=("رقم المستفيد (إن وُجد)", "Beneficiary Number (if any)"), text=("للمستفيدين الحاليين في عبور", "For current Oboor beneficiaries"), flabels=FIELD)
R("admission", "form_fields", "city", ("حقل المدينة", "City field"), "field",
  title=("المدينة", "City"), text=("اكتب اسم مدينتك…", "Type your city…"),
  data=(["الرياض", "مكة المكرمة", "المدينة المنورة", "الشرقية", "القصيم", "عسير", "جازان", "الجوف"],
        ["Riyadh", "Makkah", "Madinah", "Eastern Province", "Qassim", "Asir", "Jazan", "Al-Jouf"]),
  flabels={"title": ("اسم الحقل", "Field label"), "text": ("النص الإرشادي عند اختيار «أخرى»", "Placeholder when “Other” is chosen"),
           "data": ("المدن (كل مدينة في حقل مستقل)", "Cities (one per field)")},
  note=("يُضاف خيار «أخرى» في آخر القائمة تلقائيًا.", "An “Other” option is added at the end automatically."))
R("admission", "form_fields", "service", ("حقل الخدمة المطلوبة", "Requested service field"), "field",
  title=("الخدمة المطلوبة", "Requested Service"), flabels=FL,
  note=("قائمة الخدمات تُؤخذ تلقائيًا من البرامج والخدمات والتقنيات.", "The service list comes automatically from the programs, services and technologies."))
R("admission", "form_fields", "branch", ("حقل الفرع", "Branch field"), "field",
  title=("الفرع المطلوب", "Preferred Branch"), flabels=FL,
  note=("قائمة الفروع تُؤخذ تلقائيًا من «مراكزنا».", "The branch list comes automatically from “Our Centers”."))
R("admission", "form_fields", "heardFrom", ("حقل «كيف تعرّفت على عبور؟»", "“How did you hear about us?” field"), "field",
  title=("كيف تعرّفت على عبور؟", "How did you hear about Oboor?"),
  data=(["سناب شات", "إنستغرام", "إكس (تويتر)", "تيك توك", "البحث في جوجل", "صديق أو أحد الأقارب", "توصية طبيب أو مستشفى", "مستفيد حالي في عبور", "لوحات إعلانية", "أخرى"],
        ["Snapchat", "Instagram", "X (Twitter)", "TikTok", "Google search", "A friend or relative", "Doctor or hospital referral", "A current Oboor beneficiary", "Billboards", "Other"]),
  flabels=FIELD_OPTS)
R("admission", "form_fields", "parentName", ("حقل اسم ولي الأمر", "Parent name field"), "field",
  title=("اسم ولي الأمر", "Parent's Name"), text=("الاسم الكامل", "Full name"), flabels=FIELD)
R("admission", "form_fields", "phone", ("حقل الجوال", "Mobile field"), "field",
  title=("رقم الجوال", "Mobile Number"), text=("ادخل رقم جوالك", "Enter your mobile number"), flabels=FIELD)
R("admission", "form_fields", "email", ("حقل البريد الإلكتروني", "Email field"), "field",
  title=("البريد الإلكتروني", "Email"), flabels=FL)
R("admission", "form_fields", "caseType", ("حقل نوع الحالة", "Condition type field"), "field",
  title=("نوع الحالة أو الصعوبة", "Type of Condition or Difficulty"), text=("حدّد نوع الحالة أو الصعوبة…", "Specify the condition or difficulty…"),
  data=(["اضطراب طيف التوحد", "نقص الانتباه وفرط الحركة (ADHD)", "تأخر النطق واللغة", "صعوبات التعلم", "إعاقة حركية"],
        ["Autism Spectrum Disorder", "ADHD", "Speech & Language Delay", "Learning Difficulties", "Physical Disability"]),
  flabels={"title": ("اسم الحقل", "Field label"), "text": ("النص الإرشادي عند اختيار «أخرى»", "Placeholder when “Other” is chosen"),
           "data": ("أنواع الحالات (كل نوع في حقل مستقل)", "Condition types (one per field)")},
  note=("يُضاف خيار «أخرى» في آخر القائمة تلقائيًا.", "An “Other” option is added at the end automatically."))
R("admission", "form_fields", "prevSessions", ("سؤال «جلسات تأهيل سابقة»", "“Previous sessions” question"), "field",
  title=("هل سبق الحصول على جلسات تأهيل؟", "Has your child received rehabilitation sessions before?"),
  data=(["نعم", "لا"], ["Yes", "No"]), flabels={"title": ("السؤال", "Question"), "data": ("الإجابات", "Answers")})
R("admission", "form_fields", "notes", ("حقل الملاحظات", "Notes field"), "field",
  title=("ملاحظات إضافية", "Additional Notes"), text=("اكتب رسالتك هنا...", "Write your message here..."), flabels=FIELD)
R("admission", "form_fields", "submit", ("زر الإرسال", "Submit button"), "button",
  title=("أرسل طلب الالتحاق الآن", "Submit Enrollment Application Now"), flabels=BTN)

R("admission", "form_messages", "sending", ("أثناء الإرسال", "While sending"), "message",
  title=("جارٍ الإرسال...", "Sending..."), flabels=MSG)
R("admission", "form_messages", "success", ("رسالة نجاح الإرسال", "Success message"), "message",
  title=("تم استلام طلب الالتحاق بنجاح", "Your application has been received successfully"),
  text=("شكراً لك. سيتواصل معك أحد ممثلينا في أقرب وقت ممكن لاستكمال إجراءات تسجيل طفلك.",
        "Thank you. One of our representatives will contact you as soon as possible to complete your child's registration."),
  flabels={"title": ("العنوان", "Heading"), "text": ("النص", "Text")},
  note=("رقم الطلب يظهر تحتها تلقائيًا.", "The request number shows under it automatically."))
R("admission", "form_messages", "again", ("زر «طلب جديد»", "“New Request” button"), "button",
  title=("طلب جديد", "New Request"), flabels=BTN)
R("admission", "form_messages", "nationalId_invalid", ("تنبيه: رقم هوية غير صحيح", "Alert: invalid ID number"), "message",
  title=("رقم الهوية يتكون من 10 أرقام ويبدأ بـ 1 أو 2.", "The ID number is 10 digits starting with 1 or 2."), flabels=MSG)
R("admission", "form_messages", "cityOther_required", ("تنبيه: لم تُكتب المدينة", "Alert: city not typed"), "message",
  title=("الرجاء كتابة اسم المدينة.", "Please type your city."), flabels=MSG)
R("admission", "form_messages", "caseOther_required", ("تنبيه: لم يُحدَّد نوع الحالة", "Alert: condition not specified"), "message",
  title=("الرجاء تحديد نوع الحالة أو الصعوبة.", "Please specify the condition or difficulty."), flabels=MSG)
R("admission", "form_messages", "duplicate", ("تنبيه: طلب مكرّر", "Alert: duplicate request"), "message",
  title=("تم إرسال هذا الطلب مسبقاً بالفعل.", "This request has already been submitted."), flabels=MSG)
R("admission", "form_messages", "error", ("تنبيه: خطأ في الإرسال", "Alert: sending failed"), "message",
  title=("حدث خطأ، حاول مرة أخرى.", "Something went wrong, please try again."), flabels=MSG,
  note=("رسائل «هذا الحقل مطلوب» والتحقق من الاسم والجوال والبريد موحّدة لكل نماذج الموقع.",
        "The “required field” message and the name, mobile and email checks are shared by all site forms."))


# ======================================================================
# التقييم
# ======================================================================
X("assessment", "hero", "steps_heading", fields=["tagline"],
  flabels={"tagline": ("السطر الصغير فوق العنوان", "Small line above the heading")},
  tagline_ar="كيف يعمل التقييم؟", tagline_en="How does the assessment work?")
LB = {"title": ("النص", "Text")}
R("assessment", "wizard", "step_choose", ("مؤشر الخطوات: الخطوة 1", "Stepper: step 1"), "label", title=("اختر التقييم المناسب", "Choose the Assessment"), flabels=LB)
R("assessment", "wizard", "step_answer", ("مؤشر الخطوات: الخطوة 2", "Stepper: step 2"), "label", title=("اجب الأسئلة", "Answer Questions"), flabels=LB)
R("assessment", "wizard", "step_details", ("مؤشر الخطوات: الخطوة 3", "Stepper: step 3"), "label", title=("اضف البيانات", "Add Details"), flabels=LB)
R("assessment", "wizard", "step_result", ("مؤشر الخطوات: الخطوة 4", "Stepper: step 4"), "label", title=("النتيجة", "Result"), flabels=LB)
R("assessment", "wizard", "card_duration", ("بطاقة التقييم: «المدة»", "Assessment card: “Duration”"), "label", title=("المدة", "Duration"), flabels=LB)
R("assessment", "wizard", "card_questions", ("بطاقة التقييم: «الأسئلة»", "Assessment card: “Questions”"), "label", title=("الأسئلة", "Questions"), flabels=LB)
R("assessment", "wizard", "card_age", ("بطاقة التقييم: «الفئة»", "Assessment card: “Age”"), "label", title=("الفئة", "Age"), flabels=LB)
R("assessment", "wizard", "start", ("زر «ابدأ التقييم»", "“Start Assessment” button"), "button", title=("ابدأ التقييم", "Start Assessment"), flabels=BTN,
  note=("بطاقات التقييم نفسها (العنوان والوصف والمدة والأيقونة) تُعدَّل من «بطاقات التقييم».", "The assessment cards themselves (title, description, duration, icon) are edited under “Assessment cards”."))
R("assessment", "wizard", "questions_heading", ("عنوان خطوة الأسئلة", "Questions step heading"), "heading", title=("أسئلة تمهيدية", "Preliminary Questions"), flabels={"title": ("العنوان", "Heading")})
R("assessment", "wizard", "next", ("زر «التالي»", "“Next” button"), "button", title=("التالي", "Next"), flabels=BTN)
R("assessment", "wizard", "back", ("زر «السابق»", "“Back” button"), "button", title=("السابق", "Back"), flabels=BTN)

R("assessment", "wizard_form", "intro", ("عنوان خطوة البيانات ووصفها", "Details step heading and description"), "heading",
  title=("بيانات الطفل وولي الأمر", "Child & Parent Details"),
  text=("نحتاج بعض المعلومات لعرض النتيجة الأولية والتواصل معكم عند الحاجة.", "We need a few details to show the preliminary result and contact you when needed."), flabels=HEAD)
SEC = {"title": ("عنوان المجموعة", "Group heading")}
R("assessment", "wizard_form", "parent_section", ("مجموعة «بيانات ولي الأمر»", "“Parent Details” group"), "heading", title=("بيانات ولي الأمر", "Parent Details"), flabels=SEC)
R("assessment", "wizard_form", "parentName", ("حقل اسم ولي الأمر", "Parent name field"), "field", title=("اسم ولي الأمر", "Parent's Name"), text=("الاسم الكامل", "Full name"), flabels=FIELD)
R("assessment", "wizard_form", "phone", ("حقل الجوال", "Mobile field"), "field", title=("رقم الجوال", "Mobile Number"), flabels={"title": ("اسم الحقل", "Field label")})
R("assessment", "wizard_form", "email", ("حقل البريد الإلكتروني", "Email field"), "field", title=("البريد الإلكتروني", "Email"), flabels={"title": ("اسم الحقل", "Field label")})
R("assessment", "wizard_form", "child_section", ("مجموعة «بيانات الطفل»", "“Child Details” group"), "heading", title=("بيانات الطفل", "Child Details"), flabels=SEC)
R("assessment", "wizard_form", "childName", ("حقل اسم الطفل", "Child name field"), "field", title=("اسم الطفل", "Child's Name"), text=("اسم الطفل", "Child's name"), flabels=FIELD)
R("assessment", "wizard_form", "age", ("حقل العمر", "Age field"), "field", title=("العمر (بالسنوات)", "Age (years)"), text=("مثال: 6", "Example: 6"), flabels=FIELD)
R("assessment", "wizard_form", "gender", ("حقل الجنس", "Gender field"), "field", title=("الجنس", "Gender"), text=("اختر الجنس", "Select gender"),
  data=(["ذكر", "أنثى"], ["Male", "Female"]),
  flabels={"title": ("اسم الحقل", "Field label"), "text": ("النص الإرشادي داخل الحقل", "Placeholder text"), "data": ("الخيارات", "Options")})
R("assessment", "wizard_form", "branch_section", ("مجموعة «الفرع الأقرب لك»", "“Your Nearest Branch” group"), "heading",
  title=("الفرع الأقرب لك", "Your Nearest Branch"), text=("لحجز موعد التقييم المتخصص", "to book your specialized assessment"),
  flabels={"title": ("عنوان المجموعة", "Group heading"), "text": ("السطر بجانبه", "Line next to it")})
R("assessment", "wizard_form", "region", ("حقل المنطقة", "Region field"), "field", title=("المنطقة", "Region"), text=("اختر المنطقة", "Select region"), flabels=FIELD,
  note=("المناطق والفروع تُؤخذ تلقائيًا من «مراكزنا».", "Regions and branches come automatically from “Our Centers”."))
R("assessment", "wizard_form", "region_hint", ("تلميح تصفية الفروع", "Branch filter hint"), "message",
  title=("تظهر فروع منطقة {region} فقط", "Showing {region} branches only"), flabels=MSG,
  note=("اكتب {region} في مكان اسم المنطقة ليُستبدل تلقائيًا.", "Write {region} where the region name goes (replaced automatically)."))
R("assessment", "wizard_form", "branch", ("حقل الفرع", "Branch field"), "field", title=("الفرع", "Branch"), text=("اختر الفرع…", "Select branch…"), flabels=FIELD)
R("assessment", "wizard_form", "submit", ("زر «عرض النتيجة»", "“View Result” button"), "button", title=("عرض النتيجة", "View Result"), flabels=BTN)

R("assessment", "wizard_messages", "childName_required", ("تنبيه: اسم الطفل", "Alert: child name"), "message", title=("الرجاء إدخال اسم الطفل.", "Please enter the child's name."), flabels=MSG)
R("assessment", "wizard_messages", "age_required", ("تنبيه: العمر", "Alert: age"), "message", title=("الرجاء إدخال عمر الطفل.", "Please enter the child's age."), flabels=MSG)
R("assessment", "wizard_messages", "gender_required", ("تنبيه: الجنس", "Alert: gender"), "message", title=("الرجاء اختيار الجنس.", "Please select the gender."), flabels=MSG)
R("assessment", "wizard_messages", "region_required", ("تنبيه: المنطقة", "Alert: region"), "message", title=("الرجاء اختيار المنطقة.", "Please select the region."), flabels=MSG)
R("assessment", "wizard_messages", "branch_required", ("تنبيه: الفرع", "Alert: branch"), "message", title=("الرجاء اختيار الفرع.", "Please choose a branch."), flabels=MSG)

R("assessment", "wizard_result", "heading", ("عنوان شاشة النتيجة", "Result screen heading"), "heading",
  title=("تم إعداد تقييمك الأولي", "Your preliminary assessment is ready"),
  text=("شكراً لثقتك بنا، إليك نتيجة التقييم الأولي.", "Thank you for your trust — here is your preliminary result."), flabels=HEAD)
R("assessment", "wizard_result", "area_label", ("عبارة «المجالات المُقيّمة»", "“Assessed Area” label"), "label", title=("المجالات المُقيّمة", "Assessed Area"), flabels=LB)
R("assessment", "wizard_result", "level_label", ("عبارة «مستوى الحالة»", "“Severity Level” label"), "label", title=("مستوى الحالة", "Severity Level"), flabels=LB)
LV = {"title": ("اسم المستوى", "Level name"), "text": ("الشرح تحته", "Explanation under it")}
LV_NOTE = ("المستوى يُحسب تلقائيًا من الإجابات.", "The level is calculated automatically from the answers.")
R("assessment", "wizard_result", "level_high", ("مستوى «مرتفع»", "“High” level"), "message", title=("مرتفع", "High"),
  text=("بناءً على إجاباتك، يحتاج طفلك إلى متابعة تخصصية عاجلة. التدخل المبكر في هذه المرحلة له أثرٌ كبيرٌ جداً على مستقبله.",
        "Based on your answers, your child needs prompt specialized follow-up. Early intervention at this stage has a major impact on their future."), flabels=LV, note=LV_NOTE)
R("assessment", "wizard_result", "level_medium", ("مستوى «متوسط»", "“Medium” level"), "message", title=("متوسط", "Medium"),
  text=("بناءً على إجاباتك، يُنصح بإجراء تقييمٍ تخصصي للاطمئنان ووضع خطةٍ داعمةٍ مناسبة لطفلك.",
        "Based on your answers, a specialized assessment is recommended to be sure and to set a suitable support plan for your child."), flabels=LV, note=LV_NOTE)
R("assessment", "wizard_result", "level_low", ("مستوى «منخفض»", "“Low” level"), "message", title=("منخفض", "Low"),
  text=("نتائج طفلك مطمئنة في معظم المحاور. ننصح بالمتابعة الدورية والتواصل معنا عند ملاحظة أي تغيّر.",
        "Your child's results are reassuring across most areas. We recommend periodic follow-up and reaching out if you notice any change."), flabels=LV, note=LV_NOTE)
R("assessment", "wizard_result", "notice", ("التنبيه المهم", "Important notice"), "message", title=("تنبيه مهم:", "Important:"),
  text=("هذه النتيجة أولية ولا تُعدّ تشخيصاً نهائياً، ويُنصح بالتقييم المتخصص عند الحاجة. بياناتك محمية وسرية تماماً.",
        "This is a preliminary result and not a final diagnosis; a specialized assessment is recommended when needed. Your data is fully protected and confidential."),
  flabels={"title": ("الكلمة الأولى (بخط عريض)", "Lead-in (bold)"), "text": ("نص التنبيه", "Notice text")})
R("assessment", "wizard_result", "book", ("عنوان «احجز موعد التقييم المتخصص»", "“Book your assessment” heading"), "heading",
  title=("احجز موعد التقييم المتخصص", "Book your specialized assessment"), flabels={"title": ("العنوان", "Heading")})
R("assessment", "wizard_result", "share_branch", ("نص المشاركة (عند اختيار فرع له واتساب)", "Share text (branch with WhatsApp)"), "message",
  title=("شارك هذه النتيجة مع {branch} عبر واتساب، وسيتواصل معك الفرع لتأكيد موعد التقييم.",
         "Share this result with {branch} on WhatsApp, and the branch will contact you to confirm your assessment appointment."), flabels=MSG,
  note=("اكتب {branch} في مكان اسم الفرع ليُستبدل تلقائيًا.", "Write {branch} where the branch name goes (replaced automatically)."))
R("assessment", "wizard_result", "share_unified", ("نص المشاركة (خدمة العملاء)", "Share text (customer service)"), "message",
  title=("شارك هذه النتيجة مع فريق خدمة العملاء عبر واتساب، وسيتواصلون معك لتأكيد موعد التقييم.",
         "Share this result with our customer service team on WhatsApp, and they will contact you to confirm your assessment appointment."), flabels=MSG)
R("assessment", "wizard_result", "ref_label", ("عبارة «الرقم المرجعي»", "“Result reference” label"), "label", title=("الرقم المرجعي للنتيجة:", "Result reference:"), flabels=LB)
R("assessment", "wizard_result", "share_btn", ("زر المشاركة عبر واتساب", "Share on WhatsApp button"), "button", title=("شارك النتيجة عبر واتساب", "Share the result on WhatsApp"), flabels=BTN)
R("assessment", "wizard_result", "shared_btn", ("الزر بعد المشاركة", "Button after sharing"), "button", title=("تمت المشاركة — مشاركة مرة أخرى", "Shared — share again"), flabels=BTN)
R("assessment", "wizard_result", "apply_btn", ("زر «طلب التحاق»", "“Apply Now” button"), "button", title=("طلب التحاق", "Apply Now"), flabels=BTN)
R("assessment", "wizard_result", "new_btn", ("زر «تقييم جديد»", "“New Assessment” button"), "button", title=("تقييم جديد", "New Assessment"), flabels=BTN)
R("assessment", "wizard_whatsapp", "greeting", ("السطر الأول في رسالة الواتساب", "First line of the WhatsApp message"), "message",
  title=("السلام عليكم، أرغب في حجز موعد تقييم متخصص.", "Hello, I would like to book a specialized assessment appointment."), flabels=MSG,
  note=("بقية الرسالة (الرقم المرجعي ونوع التقييم والمستوى وبيانات الطفل والفرع) تُضاف تلقائيًا.",
        "The rest of the message (reference, assessment type, level, child details, branch) is added automatically."))


# ======================================================================
# انضم إلينا (نموذج التقديم في صفحة كل وظيفة)
# ======================================================================
X("careers", "cities", "0", note=("هذه المدن تظهر في فلتر صفحة الوظائف وفي حقل «المدينة» بنموذج التقديم (عدا «الكل»).",
                                  "These cities show in the jobs page filter and in the application form’s “City” field (except “All”)."))
R("careers", "form_intro", "main", ("عنوان نموذج التقديم", "Application form heading"), "heading",
  tagline=("التقديم على الوظيفة", "Apply for This Job"), title=("أرسل طلبك الآن", "Send Your Application Now"),
  text=("يرجى تعبئة النموذج التالي بدقة. سيتم مراجعة طلبك والتواصل معك في حال تطابق مؤهلاتك مع المتطلبات.",
        "Please fill in the following form carefully. Your application will be reviewed and we will contact you if your qualifications match the requirements."),
  flabels={"tagline": ("السطر الصغير فوق العنوان", "Small line above the heading"), "title": ("العنوان", "Heading"), "text": ("الوصف", "Description")},
  note=("يظهر أسفل صفحة كل وظيفة.", "Shown at the bottom of every job page."))
R("careers", "form_fields", "name", ("حقل الاسم", "Name field"), "field", title=("الاسم الكامل", "Full Name"), text=("أدخل اسمك الكامل", "Enter your full name"), flabels=FIELD)
R("careers", "form_fields", "phone", ("حقل الجوال", "Mobile field"), "field", title=("رقم الجوال", "Mobile Number"), flabels={"title": ("اسم الحقل", "Field label")})
R("careers", "form_fields", "email", ("حقل البريد الإلكتروني", "Email field"), "field", title=("البريد الإلكتروني", "Email"), flabels={"title": ("اسم الحقل", "Field label")})
R("careers", "form_fields", "city", ("حقل المدينة", "City field"), "field", title=("المدينة", "City"), text=("اختر مدينتك…", "Select your city…"), flabels=FIELD,
  note=("خيارات المدن هي نفسها قائمة «المدن» في هذه الصفحة، ويُضاف «أخرى…» تلقائيًا.", "The city options are this page’s “Cities” list; “Other…” is added automatically."))
R("careers", "form_fields", "city_other", ("خانة كتابة مدينة أخرى", "“Other city” input"), "field",
  text=("اكتب اسم مدينتك", "Type your city"), flabels={"text": ("النص الإرشادي داخل الحقل", "Placeholder text")})
R("careers", "form_fields", "branch", ("حقل الفرع", "Branch field"), "field", title=("الفرع المطلوب", "Preferred Branch"), text=("اختر الفرع…", "Select branch…"), flabels=FIELD,
  note=("قائمة الفروع تُؤخذ تلقائيًا من «مراكزنا».", "The branch list comes automatically from “Our Centers”."))
R("careers", "form_fields", "specialty", ("حقل التخصص الحالي", "Current specialty field"), "field",
  title=("تخصصك / مجالك الحالي", "Your current field / specialty"), text=("اختر تخصصك…", "Select your specialty…"),
  data=(["أخصائي نطق وتخاطب", "علاج وظيفي", "علاج طبيعي", "تحليل سلوك تطبيقي (ABA)", "أخصائي نفسي", "تربية خاصة", "تمريض", "إداري / منسّق", "طالب / خريّج جديد"],
        ["Speech & Language Therapist", "Occupational Therapist", "Physical Therapist", "ABA Behavior Analyst", "Psychologist", "Special Education", "Nursing", "Administrative / Coordinator", "Student / New Graduate"]),
  flabels={"title": ("اسم الحقل", "Field label"), "text": ("النص الإرشادي داخل الحقل", "Placeholder text"), "data": ("التخصصات (كل تخصص في حقل مستقل)", "Specialties (one per field)")},
  note=("يُضاف خيار «أخرى…» تلقائيًا.", "An “Other…” option is added automatically."))
R("careers", "form_fields", "specialty_other", ("خانة كتابة مسمى آخر", "“Other title” input"), "field",
  text=("اكتب مسمّاك الوظيفي", "Type your job title"), flabels={"text": ("النص الإرشادي داخل الحقل", "Placeholder text")})
R("careers", "form_fields", "experience", ("حقل سنوات الخبرة", "Years of experience field"), "field",
  title=("سنوات الخبرة", "Years of Experience"),
  data=(["أقل من سنة", "سنة - سنتان", "٣ - ٥ سنوات", "أكثر من ٥ سنوات"], ["Less than a year", "1 - 2 years", "3 - 5 years", "More than 5 years"]),
  flabels={"title": ("اسم الحقل", "Field label"), "data": ("الخيارات (كل خيار في حقل مستقل)", "Options (one per field)")})
R("careers", "form_fields", "about", ("حقل النبذة", "About field"), "field", title=("نبذة مختصرة عنك", "A Brief About Yourself"),
  text=("أخبرنا باختصار عن خلفيتك المهنية، تخصصك، ودوافعك للانضمام إلى فريق عبور…",
        "Tell us briefly about your professional background, specialization, and your motivation for joining the Oboor team…"), flabels=FIELD)
R("careers", "form_fields", "cv", ("حقل السيرة الذاتية", "CV field"), "field", title=("السيرة الذاتية", "Résumé / CV"),
  text=("اسحب ملفك هنا أو انقر للرفع", "Drag your file here or click to upload"),
  flabels={"title": ("اسم الحقل", "Field label"), "text": ("نص منطقة الرفع", "Upload area text")},
  note=("أنواع الملفات المقبولة والحد الأقصى للحجم (10 ميغابايت) ثابتة.", "The accepted file types and the size limit (10 MB) are fixed."))
R("careers", "form_fields", "submit", ("زر الإرسال", "Submit button"), "button", title=("إرسال الطلب", "Submit Request"), flabels=BTN)

R("careers", "form_messages", "sending", ("أثناء الإرسال", "While sending"), "message", title=("جارٍ الإرسال...", "Sending..."), flabels=MSG)
R("careers", "form_messages", "success", ("رسالة نجاح التقديم", "Success message"), "message",
  title=("تم استلام طلبك بنجاح", "Your application was received successfully"),
  text=("شكراً لتقديمك على وظيفة «{job}». سيتواصل معك فريقنا قريباً.", "Thank you for applying for the \"{job}\" position. Our team will be in touch with you soon."),
  flabels={"title": ("العنوان", "Heading"), "text": ("النص", "Text")},
  note=("اكتب {job} في مكان اسم الوظيفة ليُستبدل تلقائيًا.", "Write {job} where the job title goes (replaced automatically)."))
for k, ar, en, lab in [
    ("role_required", "الرجاء اختيار أو إدخال المسمى الوظيفي الحالي.", "Please select or enter your current job title.", ("تنبيه: التخصص", "Alert: specialty")),
    ("city_required", "الرجاء اختيار أو إدخال المدينة.", "Please select or enter your city.", ("تنبيه: المدينة", "Alert: city")),
    ("branch_required", "الرجاء اختيار الفرع.", "Please choose a branch.", ("تنبيه: الفرع", "Alert: branch")),
    ("experience_required", "الرجاء اختيار سنوات الخبرة.", "Please select your years of experience.", ("تنبيه: الخبرة", "Alert: experience")),
    ("cv_required", "الرجاء رفع السيرة الذاتية (PDF أو DOC).", "Please upload your CV (PDF or DOC).", ("تنبيه: السيرة الذاتية", "Alert: CV")),
    ("file_too_big", "حجم الملف أكبر من 10 ميغابايت.", "File exceeds 10 MB.", ("تنبيه: حجم الملف", "Alert: file size")),
    ("duplicate", "تم إرسال هذا الطلب مسبقاً بالفعل.", "This request has already been submitted.", ("تنبيه: طلب مكرّر", "Alert: duplicate request")),
    ("error", "حدث خطأ، حاول مرة أخرى.", "Something went wrong, please try again.", ("تنبيه: خطأ في الإرسال", "Alert: sending failed")),
]:
    R("careers", "form_messages", k, lab, "message", title=(ar, en), flabels=MSG)


# ======================================================================
# إعلامنا
# ======================================================================
OV = {"tagline": ("السطر الصغير فوق العنوان", "Small line above the heading"), "title": ("العنوان", "Heading"), "text": ("الوصف تحت العنوان (اختياري)", "Description under the heading (optional)")}
for k in ("workshops", "center", "events"):
    X("news", "overview", k, fields=["tagline", "title", "text"], flabels=OV)
X("news", "overview", "articles", fields=["tagline", "title", "text"], flabels=OV,
  text_ar="مقالات وأدلة متخصصة أُعدّت بعناية لمساعدة أسر المستفيدين على فهم الحالة ودعم أبنائهم.",
  text_en="Specialized articles and guides carefully prepared to help families understand their child's condition and support them.")
for k, ar, en, lab in [
    ("box", "تفاصيل الفعالية", "Event Details", ("عنوان صندوق تفاصيل الفعالية", "Event details box heading")),
    ("date", "التاريخ", "Date", ("عبارة «التاريخ»", "“Date” label")),
    ("time", "الوقت", "Time", ("عبارة «الوقت»", "“Time” label")),
    ("location", "المكان", "Location", ("عبارة «المكان»", "“Location” label")),
    ("audience", "الفئة المستهدفة", "Target Audience", ("عبارة «الفئة المستهدفة»", "“Target Audience” label")),
    ("seats", "عدد المقاعد", "Seats Available", ("عبارة «عدد المقاعد»", "“Seats” label")),
    ("learn", "ما الذي ستتعلمه في هذه الفعالية؟", "What will you learn at this event?", ("عنوان «ما الذي ستتعلمه»", "“What will you learn” heading")),
]:
    R("news", "detail_labels", k, lab, "label", title=(ar, en), flabels={"title": ("النص", "Text")})
R("news", "detail_labels", "register", ("زر «تواصل معنا للتسجيل»", "“Contact us to register” button"), "button",
  title=("تواصل معنا للتسجيل", "Contact us to register"), flabels=BTN,
  note=("هذه العناوين مشتركة لكل صفحات الفعاليات والورش. قيم كل فعالية (التاريخ والمكان…) تُعدَّل من محرّر الفعالية نفسها.",
        "These labels are shared by all event and workshop pages. Each event’s values (date, location…) are edited in that event’s editor."))


# ======================================================================
# صور المركز
# ======================================================================
R("gallery", "hero", "badge", ("الشارة فوق العنوان", "Badge above the heading"), "badge",
  title=("معرض الصور", "Photo Gallery"), flabels={"title": ("نص الشارة", "Badge text")})
R("gallery", "hero", "heading", ("العنوان الرئيسي والسطر تحته", "Main heading and the line under it"), "heading",
  title=("صور **المركز**", "Our **Center**"),
  text=("لحظات حقيقية من رحلات التأهيل والتطور داخل مراكز عبور", "Real moments from rehabilitation and growth journeys inside Oboor Centers"),
  flabels={"title": ("العنوان الرئيسي", "Main heading"), "text": ("السطر العريض تحته", "Bold line under it")},
  note=("الجزء بين نجمتين **هكذا** يظهر باللون المميّز. صور الكولاج تُؤخذ تلقائيًا من أول صور المعرض.",
        "The part between **asterisks** shows in the highlight colour. The collage uses the first gallery photos automatically."))
R("gallery", "hero", "intro", ("الفقرة التعريفية", "Intro paragraph"), "heading",
  text=("توثيق حيّ لمسيرة التغيير من الجلسات العلاجية المتخصصة، إلى الأنشطة الإبداعية، وصولاً إلى لحظات النجاح التي تُلهمنا كل يوم.",
        "A living record of the journey of change — from specialized therapy sessions, to creative activities, all the way to the moments of success that inspire us every day."),
  flabels={"text": ("الفقرة", "Paragraph")})
R("gallery", "grid", "heading", ("عنوان شبكة الصور", "Photo grid heading"), "heading",
  title=("صور المركز", "Center Photos"), flabels={"title": ("العنوان", "Heading")},
  note=("عدد الصور بجانبه يُحسب تلقائيًا.", "The photo count next to it is automatic."))


def seed(apps, schema_editor):
    SectionItem = apps.get_model("content", "SectionItem")
    for row in ROWS:
        SectionItem.objects.get_or_create(page=row["page"], block=row["block"], key=row["key"], defaults=row)
    for (page, block, key), upd in EXISTING:
        for it in SectionItem.objects.filter(page=page, block=block, key=key):
            changed = []
            for f, v in upd.items():
                if not getattr(it, f):
                    setattr(it, f, v)
                    changed.append(f)
            if changed:
                it.save(update_fields=changed)
    for page, block, key, old, new in REORDER:
        SectionItem.objects.filter(page=page, block=block, key=key, order=old).update(order=new)
    Branch = apps.get_model("content", "Branch")
    if not Branch.objects.filter(show_on_about=True).exists():
        Branch.objects.filter(slug__in=ABOUT_BRANCHES).update(show_on_about=True)
    Technique = apps.get_model("content", "Technique")
    for slug, line in TECH_SUBHEADING.items():
        Technique.objects.filter(slug=slug, subheading="").update(subheading=line)


def unseed(apps, schema_editor):
    SectionItem = apps.get_model("content", "SectionItem")
    for row in ROWS:
        SectionItem.objects.filter(page=row["page"], block=row["block"], key=row["key"]).delete()


class Migration(migrations.Migration):
    dependencies = [("content", "0073_ui_texts_fields")]
    operations = [migrations.RunPython(seed, unseed)]
