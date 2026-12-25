from django.db import models


class SectionItem(models.Model):
    """عنصر محتوى عام لأقسام الصفحات (إحصائيات، مميزات، خطوات، بطاقات،
    فلاتر، أسئلة...). يُميَّز بـ page + block ويُجمَّع في الواجهة."""

    PAGES = [
        ("home", "الرئيسية"),
        ("about", "عن عبور"),
        ("success", "قصص النجاح"),
        ("specialists", "الأخصائيون"),
        ("assessment", "التقييم"),
        ("branches", "الفروع"),
        ("careers", "الوظائف"),
        ("news", "الأخبار"),
        ("programs", "البرامج"),
        ("admission", "طلب التحاق"),
        ("program-detail", "تفاصيل البرنامج"),
        ("service-detail", "تفاصيل الخدمة"),
        ("technique-detail", "تفاصيل التقنية"),
        ("header", "الهيدر (القائمة العلوية)"),
        ("footer", "الفوتر (التذييل)"),
        ("contact", "خذ الخطوة لعبور (التواصل)"),
        ("gallery", "صور المركز"),
        ("site", "عناصر مشتركة في كل الصفحات"),
    ]

    page = models.CharField("الصفحة", max_length=40, choices=PAGES)
    block = models.CharField("القسم", max_length=40, help_text="مثال: stats, features, steps, cards")
    key = models.SlugField("المعرّف", max_length=160, blank=True)
    order = models.IntegerField("الترتيب", default=0)
    published = models.BooleanField("منشور", default=True)

    icon = models.CharField("الأيقونة", max_length=60, blank=True)
    value = models.CharField("القيمة/الرقم", max_length=60, blank=True)
    color = models.CharField("اللون", max_length=20, blank=True)

    # الترويسة الصغيرة (eyebrow) فوق العنوان — تظهر للأقسام التي تعرضها فقط.
    tagline_ar = models.CharField("الترويسة الصغيرة فوق العنوان (عربي)", max_length=160, blank=True, default="")
    tagline_en = models.CharField("الترويسة الصغيرة فوق العنوان (إنجليزي)", max_length=160, blank=True, default="")

    title_ar = models.CharField("العنوان (عربي)", max_length=400, blank=True)
    title_en = models.CharField("العنوان (إنجليزي)", max_length=400, blank=True)
    text_ar = models.TextField("النص (عربي)", blank=True)
    text_en = models.TextField("النص (إنجليزي)", blank=True)
    data_ar = models.JSONField("بيانات إضافية (عربي)", default=list, blank=True)
    data_en = models.JSONField("بيانات إضافية (إنجليزي)", default=list, blank=True)

    image = models.CharField("مسار الصورة", max_length=300, blank=True)
    image_file = models.ImageField("صورة القسم", upload_to="content/", blank=True)

    # شارتا الهيرو (تظهر فوق صورة القسم في صفحة «عن عبور» فقط). كل شارة = عنوان صغير + نص كبير.
    badge1_label_ar = models.CharField("الشارة الأولى — العنوان الصغير (عربي)", max_length=120, blank=True, default="")
    badge1_label_en = models.CharField("الشارة الأولى — العنوان الصغير (إنجليزي)", max_length=120, blank=True, default="")
    badge1_value_ar = models.CharField("الشارة الأولى — النص الكبير (عربي)", max_length=120, blank=True, default="")
    badge1_value_en = models.CharField("الشارة الأولى — النص الكبير (إنجليزي)", max_length=120, blank=True, default="")
    badge2_label_ar = models.CharField("الشارة الثانية — العنوان الصغير (عربي)", max_length=120, blank=True, default="")
    badge2_label_en = models.CharField("الشارة الثانية — العنوان الصغير (إنجليزي)", max_length=120, blank=True, default="")
    badge2_value_ar = models.CharField("الشارة الثانية — النص الكبير (عربي)", max_length=120, blank=True, default="")
    badge2_value_en = models.CharField("الشارة الثانية — النص الكبير (إنجليزي)", max_length=120, blank=True, default="")

    # بيانات عرض داخل لوحة التحكم فقط (لا تظهر في الموقع ولا تُحرَّر): اسم العنصر الودّي،
    # والحقول التي تخصّه، وتسميات حقوله، وملاحظة توضيحية، ونوع المعاينة.
    # مثال: {"label": ["زر «قدّم الآن»", "“Apply Now” button"], "kind": "button", "fields": ["title"],
    #        "title": ["نص الزر", "Button text"]}
    admin = models.JSONField("بيانات العرض في لوحة التحكم", default=dict, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "عنصر قسم"
        verbose_name_plural = "عناصر أقسام الصفحات"
        ordering = ["page", "order", "id"]

    def __str__(self):
        return f"{self.page}/{self.block}: {self.title_ar or self.value or self.key}"


class ServiceCard(models.Model):
    """بطاقات صفحة الخدمات/البرامج (تبويبات: برامج، خدمات عيادية، تقنيات)."""

    TABS = [
        ("programs", "برامج تأهيلية"),
        ("clinical", "خدمات عيادية"),
        ("techniques", "تقنيات تأهيلية"),
    ]

    tab = models.CharField("التبويب", max_length=20, choices=TABS)
    slug = models.SlugField("المعرّف (slug)", max_length=140, blank=True)
    href = models.CharField("رابط مخصّص", max_length=200, blank=True)
    icon = models.CharField("الأيقونة", max_length=60, blank=True, help_text="أيقونة البطاقة. اتركها فارغة لاستخدام الأيقونة الافتراضية حسب نوع البطاقة.")
    order = models.IntegerField("الترتيب", default=0)
    published = models.BooleanField("منشور", default=True)

    badge_ar = models.CharField("الشارة (عربي)", max_length=120, blank=True, default="")
    badge_en = models.CharField("الشارة (إنجليزي)", max_length=120, blank=True, default="")
    title_ar = models.CharField("العنوان (عربي)", max_length=300)
    title_en = models.CharField("العنوان (إنجليزي)", max_length=300, blank=True)
    desc_ar = models.TextField("الوصف (عربي)", blank=True)
    desc_en = models.TextField("الوصف (إنجليزي)", blank=True)
    suits_ar = models.CharField("يناسب (عربي)", max_length=300, blank=True)
    suits_en = models.CharField("يناسب (إنجليزي)", max_length=300, blank=True)
    age_ar = models.CharField("الفئة العمرية (عربي)", max_length=120, blank=True, default="")
    age_en = models.CharField("الفئة العمرية (إنجليزي)", max_length=120, blank=True, default="")
    features_ar = models.JSONField("المميزات (عربي)", default=list, blank=True)
    features_en = models.JSONField("المميزات (إنجليزي)", default=list, blank=True)
    regions_ar = models.JSONField("المناطق (عربي)", default=list, blank=True)
    regions_en = models.JSONField("المناطق (إنجليزي)", default=list, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "بطاقة خدمة"
        verbose_name_plural = "بطاقات الخدمات (الفهرس)"
        ordering = ["tab", "order", "id"]

    def __str__(self):
        return f"{self.tab}: {self.title_ar}"
