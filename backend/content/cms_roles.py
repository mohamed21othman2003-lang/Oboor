# -*- coding: utf-8 -*-
"""صلاحيات لوحة الـCMS حسب الإدارة (طلب العميل — ديسمبر 2026).

ثلاث مجموعات (Django Groups) — كل مستخدم بيتحط في واحدة:
  • it                → فريق تقنية المعلومات: صلاحية كاملة على كل أقسام اللوحة.
  • customer_service  → خدمة العملاء: الاطلاع على رسائل التواصل وطلبات الالتحاق ونتائج التقييم
                        (قراءة فقط — بدون تعديل أو حذف).
  • marketing         → التسويق: إدارة كل محتوى الموقع (نصوص/صور/أخبار/برامج…) إضافةً وتعديلًا وحذفًا،
                        بدون الطلبات (بيانات العملاء) وبدون إعدادات الموقع والبريد والتحليلات.

المستخدم الـsuperuser = IT تلقائيًا. أي مستخدم staff من غير مجموعة = لا صلاحيات (الأمان أولًا).
السيرفر هو اللي بيطبّق الصلاحيات؛ الواجهة بس بتخفي اللي مش مسموح.
"""

ROLE_IT = "it"
ROLE_CS = "customer_service"
ROLE_MKT = "marketing"
ROLES = (ROLE_IT, ROLE_CS, ROLE_MKT)

ROLE_LABELS = {
    ROLE_IT: ("فريق تقنية المعلومات (IT)", "IT Team"),
    ROLE_CS: ("فريق خدمة العملاء", "Customer Service Team"),
    ROLE_MKT: ("فريق التسويق", "Marketing Team"),
}

# أنواع المحتوى (مطابقة لـ CONTENT في cms_crud) — «site» = إعدادات الموقع (IT فقط)
CONTENT_TYPES = {
    "news", "programs", "services", "techniques", "branches", "specialists", "success",
    "careers", "assessment-cards", "hero", "stats", "features", "gallery", "service-cards",
    "sections", "site",
}
SUBMISSION_TYPES = {"contact", "admission", "career", "assessment"}

MARKETING_TYPES = CONTENT_TYPES - {"site"}
CS_VIEW_TYPES = {"contact", "admission", "assessment"}


def role_of(user):
    """دور المستخدم أو None لو ملوش صلاحية دخول."""
    if not user or not user.is_authenticated or not user.is_active or not user.is_staff:
        return None
    if user.is_superuser:
        return ROLE_IT
    names = set(user.groups.values_list("name", flat=True))
    for r in ROLES:  # الأولوية: IT ثم خدمة العملاء ثم التسويق
        if r in names:
            return r
    return None


def can(user, type_key, action):
    """action: view | create | edit | delete."""
    role = role_of(user)
    if role == ROLE_IT:
        return type_key in CONTENT_TYPES or type_key in SUBMISSION_TYPES
    if role == ROLE_MKT:
        return type_key in MARKETING_TYPES
    if role == ROLE_CS:
        return action == "view" and type_key in CS_VIEW_TYPES
    return False


def can_upload(user):
    return role_of(user) in (ROLE_IT, ROLE_MKT)


def is_it(user):
    return role_of(user) == ROLE_IT


def permissions_payload(user):
    """تُرسل للواجهة مع بيانات المستخدم عشان تخفي الأقسام غير المسموحة."""
    role = role_of(user)
    view = sorted(t for t in (CONTENT_TYPES | SUBMISSION_TYPES) if can(user, t, "view"))
    edit = sorted(t for t in (CONTENT_TYPES | SUBMISSION_TYPES) if can(user, t, "edit"))
    delete = sorted(t for t in (CONTENT_TYPES | SUBMISSION_TYPES) if can(user, t, "delete"))
    label = ROLE_LABELS.get(role, ("بدون صلاحيات", "No access"))
    return {
        "role": role,
        "role_label": label[0],
        "role_label_en": label[1],
        "perms": {
            "view": view,
            "edit": edit,
            "delete": delete,
            "upload": can_upload(user),
            "analytics": is_it(user),
            "settings": is_it(user),   # إعدادات الموقع + إعدادات البريد (SMTP)
        },
    }
