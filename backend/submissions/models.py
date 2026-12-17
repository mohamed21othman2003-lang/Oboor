from django.conf import settings
from django.db import models
from django.utils import timezone


# ===== نظام التذاكر (طلب خدمة العملاء — ديسمبر 2026) =====
# كل طلب/رسالة لها رقم مرجعي + حالة + موظف مسؤول + سجل إجراءات (RequestActivity).
# الحقول دي editable=False ⇒ ما بتظهرش في نماذج الموقع ولا في جدول البيانات العامة،
# وبتتغيّر بس من شاشة المتابعة في لوحة التحكم (cms_tickets).
STATUS_NEW, STATUS_PROGRESS, STATUS_CLOSED = "new", "in_progress", "closed"
TICKET_STATUSES = [
    (STATUS_NEW, "جديد"),
    (STATUS_PROGRESS, "قيد المعالجة"),
    (STATUS_CLOSED, "مغلق"),
]
# متابعة نتائج التقييم: هل شارك ولي الأمر النتيجة؟ وهل اتحجز موعد؟
FOLLOW_STATUSES = [
    (STATUS_NEW, "لم تتم المتابعة"),
    ("contacted", "تم التواصل"),
    ("booked", "تم حجز موعد"),
    ("not_booked", "لم يتم الحجز"),
]


class TicketMixin(models.Model):
    """حقول التذكرة المشتركة (رقم مرجعي، حالة، موظف مسؤول، تاريخ الإغلاق)."""
    REF_PREFIX = "REQ"

    ref = models.CharField("الرقم المرجعي", max_length=20, blank=True, db_index=True, editable=False)
    status = models.CharField("الحالة", max_length=20, choices=TICKET_STATUSES, default=STATUS_NEW, editable=False)
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL, verbose_name="الموظف المسؤول", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="+", editable=False,
    )
    closed_at = models.DateTimeField("تاريخ الإغلاق", null=True, blank=True, editable=False)
    updated_at = models.DateTimeField("آخر تحديث", default=timezone.now, editable=False)
    # الأرشفة (بدل الحذف): تختفي من القائمة الافتراضية وتبقى سجلًا كاملًا قابلًا للاسترجاع
    archived_at = models.DateTimeField("تاريخ الأرشفة", null=True, blank=True, editable=False)

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        # الرقم المرجعي بيتولّد من رقم السجل بعد أول حفظ (مثال: MSG-00012)
        if not self.ref and self.pk:
            self.ref = f"{self.REF_PREFIX}-{self.pk:05d}"
            type(self).objects.filter(pk=self.pk).update(ref=self.ref)


class ContactMessage(TicketMixin):
    REF_PREFIX = "MSG"

    name = models.CharField("الاسم", max_length=200)
    phone = models.CharField("الجوال", max_length=40)
    email = models.EmailField("البريد", blank=True)
    branch = models.CharField("الفرع", max_length=120, blank=True)
    type = models.CharField("النوع", max_length=60, blank=True)
    message = models.TextField("الرسالة", blank=True)
    created_at = models.DateTimeField("التاريخ", auto_now_add=True)

    class Meta:
        verbose_name = "رسالة تواصل"
        verbose_name_plural = "رسائل التواصل"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} — {self.phone}"


class AdmissionRequest(TicketMixin):
    REF_PREFIX = "REG"

    child_name = models.CharField("اسم الطفل", max_length=200)
    child_age = models.CharField("العمر", max_length=40, blank=True)
    gender = models.CharField("الجنس", max_length=20, blank=True)
    city = models.CharField("المدينة", max_length=80, blank=True)
    branch = models.CharField("الفرع", max_length=120, blank=True)
    parent_name = models.CharField("ولي الأمر", max_length=200)
    phone = models.CharField("الجوال", max_length=40)
    email = models.EmailField("البريد", blank=True)
    case_type = models.CharField("نوع الحالة", max_length=120, blank=True)
    prev_sessions = models.CharField("جلسات تأهيل سابقة", max_length=20, blank=True)
    national_id = models.CharField("رقم الهوية", max_length=20, blank=True)
    beneficiary_no = models.CharField("رقم المستفيد", max_length=40, blank=True)
    heard_from = models.CharField("كيف تعرّف على عبور", max_length=120, blank=True)
    service = models.CharField("الخدمة المطلوبة", max_length=200, blank=True)
    notes = models.TextField("ملاحظات", blank=True)
    created_at = models.DateTimeField("التاريخ", auto_now_add=True)

    class Meta:
        verbose_name = "طلب التحاق"
        verbose_name_plural = "طلبات الالتحاق"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.child_name} ({self.parent_name})"


class AssessmentResult(TicketMixin):
    REF_PREFIX = "ASM"

    LEVELS = [("high", "مرتفع"), ("medium", "متوسط"), ("low", "منخفض")]
    assessment = models.CharField("نوع التقييم", max_length=120, blank=True, default="")
    assessment_slug = models.CharField("المعرّف", max_length=60, blank=True)
    level = models.CharField("مستوى الحالة", max_length=10, choices=LEVELS, blank=True)
    score = models.IntegerField("الدرجة", default=0)
    answers = models.JSONField("الإجابات", default=list, blank=True)
    parent_name = models.CharField("ولي الأمر", max_length=200)
    phone = models.CharField("الجوال", max_length=40)
    email = models.EmailField("البريد", blank=True)
    child_name = models.CharField("اسم الطفل", max_length=200, blank=True)
    age = models.CharField("العمر", max_length=40, blank=True)
    gender = models.CharField("الجنس", max_length=20, blank=True)
    city = models.CharField("المدينة", max_length=80, blank=True)
    branch = models.CharField("الفرع", max_length=120, blank=True)
    # «تمت المشاركة»: ولي الأمر ضغط زر مشاركة النتيجة مع الفرع عبر واتساب
    share_token = models.CharField(max_length=40, blank=True, db_index=True, editable=False)
    shared_at = models.DateTimeField("تاريخ مشاركة النتيجة", null=True, blank=True, editable=False)
    shared_to = models.CharField("جهة المشاركة", max_length=60, blank=True, editable=False)
    status = models.CharField("حالة المتابعة", max_length=20, choices=FOLLOW_STATUSES, default=STATUS_NEW, editable=False)
    created_at = models.DateTimeField("التاريخ", auto_now_add=True)

    class Meta:
        verbose_name = "نتيجة تقييم"
        verbose_name_plural = "نتائج التقييم"
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.share_token:
            import secrets
            self.share_token = secrets.token_hex(16)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.assessment} — {self.child_name or self.parent_name}"


class JobApplication(models.Model):
    job = models.CharField("الوظيفة", max_length=200, blank=True)
    name = models.CharField("الاسم", max_length=200)
    phone = models.CharField("الجوال", max_length=40)
    email = models.EmailField("البريد", blank=True)
    city = models.CharField("المدينة", max_length=80, blank=True)
    branch = models.CharField("الفرع", max_length=120, blank=True)
    current_role = models.CharField("المسمى الحالي", max_length=200, blank=True)
    experience = models.CharField("الخبرة", max_length=80, blank=True)
    about = models.TextField("نبذة", blank=True)
    cv = models.FileField("السيرة الذاتية", upload_to="cvs/", blank=True, null=True)
    created_at = models.DateTimeField("التاريخ", auto_now_add=True)

    class Meta:
        verbose_name = "طلب توظيف"
        verbose_name_plural = "طلبات التوظيف"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} — {self.job}"


class Complaint(TicketMixin):
    """الشكاوى — قسم مستقل (رسائل «حماية المستفيد» من نموذج التواصل بتتحوّل هنا)."""
    REF_PREFIX = "CMP"
    CATEGORIES = [
        ("service", "جودة الخدمة المقدّمة"),
        ("staff", "تعامل الموظفين"),
        ("appointments", "المواعيد والانتظار"),
        ("fees", "الرسوم والفواتير"),
        ("facility", "المرافق والنظافة"),
        ("safety", "سلامة وحقوق المستفيد"),
        ("other", "أخرى"),
    ]

    name = models.CharField("الاسم", max_length=200)
    phone = models.CharField("الجوال", max_length=40)
    email = models.EmailField("البريد", blank=True)
    branch = models.CharField("الفرع", max_length=120, blank=True)
    type = models.CharField("نوع الرسالة", max_length=60, blank=True)
    message = models.TextField("نص الشكوى", blank=True)
    category = models.CharField("تصنيف الشكوى", max_length=30, choices=CATEGORIES, blank=True, editable=False)
    created_at = models.DateTimeField("التاريخ", auto_now_add=True)

    class Meta:
        verbose_name = "شكوى"
        verbose_name_plural = "الشكاوى"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.ref or self.pk} — {self.name}"


class RequestActivity(models.Model):
    """سجل المتابعة: كل رد/إجراء/تحديث باسم الموظف اللي عمله."""
    KINDS = [("contact", "رسالة تواصل"), ("complaint", "شكوى"), ("admission", "طلب تسجيل"), ("assessment", "نتيجة تقييم")]
    ACTIONS = [
        ("status", "تغيير الحالة"),
        ("assign", "إسناد لموظف"),
        ("category", "تصنيف"),
        ("note", "ملاحظة داخلية"),
        ("reply", "رد على العميل"),
        ("shared", "مشاركة النتيجة"),
        ("archive", "أرشفة"),
        ("unarchive", "إلغاء الأرشفة"),
    ]

    kind = models.CharField(max_length=20, choices=KINDS)
    object_id = models.PositiveIntegerField()
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    user_name = models.CharField("اسم الموظف", max_length=200, blank=True)
    action = models.CharField(max_length=20, choices=ACTIONS)
    text = models.TextField(blank=True)
    meta = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
        indexes = [models.Index(fields=["kind", "object_id"])]
        verbose_name = "إجراء متابعة"
        verbose_name_plural = "سجل المتابعة"
