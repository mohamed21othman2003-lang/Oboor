# -*- coding: utf-8 -*-
"""صلاحيات لوحة الـCMS حسب الإدارة (طلب العميل — ديسمبر 2026).

ثلاث مجموعات (Django Groups) — كل مستخدم بيتحط في واحدة:
  • it                → فريق تقنية المعلومات: صلاحية كاملة على كل أقسام اللوحة.
  • customer_service  → خدمة العملاء: الاطلاع على رسائل التواصل وطلبات الالتحاق ونتائج التقييم
                        (قراءة فقط — بدون تعديل أو حذف).
  • marketing         → التسويق: إدارة كل محتوى الموقع (نصوص/صور/أخبار/برامج…) إضافةً وتعديلًا وحذفًا،
                        بدون الطلبات (بيانات العملاء) وبدون إعدادات الموقع والبريد والتحليلات.

  • branch            → حساب فرع (ديسمبر 2026): يشوف طلبات التسجيل الخاصة بفرعه بس ويتابعها.

تحديث ديسمبر 2026 (ملاحظات خدمة العملاء): خدمة العملاء بقت تقدر تتابع الطلبات
(تغيير الحالة، الإسناد، الرد، الملاحظات) — بدون حذف. كل إجراء بيتسجّل باسم الموظف.

المستخدم الـsuperuser = IT تلقائيًا. أي مستخدم staff من غير مجموعة = لا صلاحيات (الأمان أولًا).
السيرفر هو اللي بيطبّق الصلاحيات؛ الواجهة بس بتخفي اللي مش مسموح.
"""

ROLE_IT = "it"
ROLE_CS = "customer_service"
ROLE_MKT = "marketing"
ROLE_BRANCH = "branch"
ROLES = (ROLE_IT, ROLE_CS, ROLE_MKT, ROLE_BRANCH)

ROLE_LABELS = {
    ROLE_IT: ("فريق تقنية المعلومات (IT)", "IT Team"),
    ROLE_CS: ("فريق خدمة العملاء", "Customer Service Team"),
    ROLE_MKT: ("فريق التسويق", "Marketing Team"),
    ROLE_BRANCH: ("حساب فرع", "Branch Account"),
}

# أنواع المحتوى (مطابقة لـ CONTENT في cms_crud) — «site» = إعدادات الموقع (IT فقط)
CONTENT_TYPES = {
    "news", "programs", "services", "techniques", "branches", "specialists", "success",
    "careers", "assessment-cards", "hero", "stats", "features", "gallery", "service-cards",
    "sections", "site",
}
SUBMISSION_TYPES = {"contact", "complaint", "admission", "career", "assessment"}
# الطلبات اللي ليها نظام متابعة (حالة/إسناد/سجل ردود)
TICKET_TYPES = {"contact", "complaint", "admission", "assessment"}

MARKETING_TYPES = CONTENT_TYPES - {"site"}
CS_VIEW_TYPES = {"contact", "complaint", "admission", "assessment"}
BRANCH_VIEW_TYPES = {"admission"}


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
    if role == ROLE_BRANCH:
        return action == "view" and type_key in BRANCH_VIEW_TYPES and user_branch(user) is not None
    return False


def can_handle(user, type_key):
    """هل يقدر يتابع الطلب (حالة/إسناد/رد/ملاحظة)؟ — غير الحذف."""
    if type_key not in TICKET_TYPES:
        return False
    role = role_of(user)
    if role == ROLE_IT:
        return True
    if role == ROLE_CS:
        return type_key in CS_VIEW_TYPES
    if role == ROLE_BRANCH:
        return type_key in BRANCH_VIEW_TYPES and user_branch(user) is not None
    return False


def user_branch(user):
    """فرع حساب الفرع (أو None)."""
    prof = getattr(user, "staff_profile", None) if user and user.is_authenticated else None
    try:
        return prof.branch if prof else None
    except Exception:
        return None


def _norm(s):
    return " ".join(str(s or "").split())


def branch_names(branch):
    """كل الأسماء اللي ممكن تتخزّن للفرع في الطلبات (عربي/إنجليزي، مع/بدون مسافات زيادة)."""
    out = set()
    for n in (branch.name_ar, branch.name_en):
        if n:
            out.add(n)
            out.add(_norm(n))
    return out


def scope_queryset(user, type_key, qs):
    """حساب الفرع يشوف طلبات فرعه بس. باقي الأدوار: كل الطلبات."""
    if role_of(user) != ROLE_BRANCH:
        return qs
    b = user_branch(user)
    if b is None:
        return qs.none()
    names = branch_names(b)
    ids = [o.pk for o in qs.only("pk", "branch") if o.branch in names or _norm(o.branch) in names]
    return qs.filter(pk__in=ids)


def can_upload(user):
    return role_of(user) in (ROLE_IT, ROLE_MKT)


def is_it(user):
    return role_of(user) == ROLE_IT


def display_name(user):
    return (user.get_full_name() or user.username) if user else ""


def permissions_payload(user):
    """تُرسل للواجهة مع بيانات المستخدم عشان تخفي الأقسام غير المسموحة."""
    role = role_of(user)
    view = sorted(t for t in (CONTENT_TYPES | SUBMISSION_TYPES) if can(user, t, "view"))
    edit = sorted(t for t in (CONTENT_TYPES | SUBMISSION_TYPES) if can(user, t, "edit"))
    delete = sorted(t for t in (CONTENT_TYPES | SUBMISSION_TYPES) if can(user, t, "delete"))
    label = ROLE_LABELS.get(role, ("بدون صلاحيات", "No access"))
    b = user_branch(user) if role == ROLE_BRANCH else None
    return {
        "branch": ({"id": b.pk, "name_ar": b.name_ar, "name_en": b.name_en} if b else None),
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
            "users": is_it(user),      # إدارة المستخدمين والصلاحيات
            "handle": sorted(t for t in TICKET_TYPES if can_handle(user, t)),
        },
    }
