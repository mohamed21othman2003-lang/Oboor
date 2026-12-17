"""إدارة مستخدمي لوحة التحكم (فريق التقنية فقط) — ديسمبر 2026.

طلبات العميل:
  • حساب خاص لكل موظف في خدمة العملاء (كل إجراء يظهر باسمه).
  • حسابات للأقسام مربوطة بالإيميل الرسمي للقسم (لاسترجاع كلمة المرور عند فقدانها).
  • حساب لكل فرع بصلاحيات محدودة على طلبات التسجيل الخاصة به.

GET   /api/cms/users/        ← قائمة المستخدمين + الأدوار + الفروع
POST  /api/cms/users/        ← إنشاء مستخدم
PATCH /api/cms/users/<id>/   ← تعديل (الاسم/الإيميل/الدور/الفرع/التفعيل/كلمة المرور)
DELETE /api/cms/users/<id>/  ← حذف الحساب نهائيًا (الطلبات المسندة له تصبح غير مسندة، وسجل المتابعة يحتفظ باسمه)
"""
import re

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import transaction
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .cms_roles import ROLE_BRANCH, ROLE_IT, ROLE_LABELS, ROLES, display_name, is_it, role_of, user_branch
from .m_branches import Branch
from .m_staff import StaffProfile

User = get_user_model()
USERNAME_RE = re.compile(r"^[a-z0-9._-]{3,40}$")


def _err(msg, code=400):
    return Response({"detail": msg}, status=code)


def _row(u):
    r = role_of(u) if u.is_active else (_group_role(u))
    b = user_branch(u)
    return {
        "id": u.pk,
        "username": u.username,
        "name": u.get_full_name() or "",
        "display_name": display_name(u),
        "email": u.email,
        "role": r,
        "role_label": ROLE_LABELS[r][0] if r else "بدون صلاحيات",
        "role_label_en": ROLE_LABELS[r][1] if r else "No access",
        "is_superuser": u.is_superuser,
        "branch_id": b.pk if b else None,
        "branch_name": b.name_ar if b else "",
        "is_active": u.is_active,
        "last_login": u.last_login,
        "date_joined": u.date_joined,
    }


def _group_role(u):
    if u.is_superuser:
        return ROLE_IT
    names = set(u.groups.values_list("name", flat=True))
    return next((r for r in ROLES if r in names), None)


def _apply(u, d, creating=False):
    """يطبّق البيانات على المستخدم بعد التحقق. يرجّع رسالة خطأ أو None."""
    if "name" in d:
        name = (d.get("name") or "").strip()
        if creating and not name:
            return "اكتب اسم الموظف."
        u.first_name, u.last_name = name[:150], ""

    if "email" in d or creating:
        email = (d.get("email") or "").strip().lower()
        if not email:
            return "البريد الإلكتروني الرسمي مطلوب لاسترجاع كلمة المرور عند نسيانها."
        try:
            validate_email(email)
        except ValidationError:
            return "البريد الإلكتروني غير صالح."
        if User.objects.filter(email__iexact=email).exclude(pk=u.pk).exists():
            return "هذا البريد الإلكتروني مرتبط بحساب آخر، ويجب أن يكون لكل حساب بريد مختلف."
        u.email = email

    role = d.get("role") if "role" in d else None
    branch = None
    if role is not None:
        if u.is_superuser:
            role = ROLE_IT  # حساب المدير العام صلاحيته كاملة دائمًا
        elif role not in ROLES:
            return "اختر الدور."
        if role == ROLE_BRANCH:
            try:
                branch = Branch.objects.get(pk=int(d.get("branch_id") or 0))
            except (Branch.DoesNotExist, TypeError, ValueError):
                return "اختر الفرع الخاص بهذا الحساب."
    elif creating:
        return "اختر الدور."

    pw = d.get("password") or ""
    if creating and not pw:
        return "اكتب كلمة مرور مبدئية."
    if pw:
        try:
            validate_password(pw, u)
        except ValidationError as e:
            return " ".join(e.messages)
        u.set_password(pw)

    if "is_active" in d:
        u.is_active = bool(d.get("is_active"))

    u.is_staff = True
    u._pending_role = role
    u._pending_branch = branch
    return None


def _save_role(u):
    role = getattr(u, "_pending_role", None)
    if role is None or u.is_superuser:
        return
    groups = [Group.objects.get_or_create(name=r)[0] for r in ROLES]
    u.groups.remove(*groups)
    u.groups.add(Group.objects.get_or_create(name=role)[0])
    prof, _ = StaffProfile.objects.get_or_create(user=u)
    prof.branch = getattr(u, "_pending_branch", None) if role == ROLE_BRANCH else None
    prof.save()


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def users(request):
    if not is_it(request.user):
        return _err("هذا القسم لفريق التقنية فقط.", 403)
    if request.method == "GET":
        qs = User.objects.filter(is_staff=True).order_by("-is_active", "first_name", "username")
        return Response({
            "users": [_row(u) for u in qs],
            "roles": [{"value": r, "label": ROLE_LABELS[r][0], "label_en": ROLE_LABELS[r][1]} for r in ROLES],
            "branches": [
                {"id": b.pk, "name": b.name_ar, "name_en": b.name_en,
                 "region": b.region_ar, "region_en": b.region_en, "city": b.city_ar, "city_en": b.city_en}
                for b in Branch.objects.order_by("order", "name_ar")
            ],
        })

    d = request.data
    username = (d.get("username") or "").strip().lower()
    if not USERNAME_RE.match(username):
        return _err("اسم المستخدم بالأحرف الإنجليزية فقط (أحرف صغيرة وأرقام و . أو -)، من 3 إلى 40 حرفًا.")
    if User.objects.filter(username__iexact=username).exists():
        return _err("اسم المستخدم هذا مستخدم بالفعل، فاختر اسمًا آخر.")
    u = User(username=username)
    msg = _apply(u, d, creating=True)
    if msg:
        return _err(msg)
    with transaction.atomic():
        u.save()
        _save_role(u)
    return Response(_row(u), status=201)


@api_view(["PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def user_detail(request, pk):
    if not is_it(request.user):
        return _err("هذا القسم لفريق التقنية فقط.", 403)
    try:
        u = User.objects.get(pk=pk, is_staff=True)
    except User.DoesNotExist:
        return _err("المستخدم غير موجود.", 404)
    if request.method == "DELETE":
        return _delete(request, u)
    d = request.data
    if u.pk == request.user.pk:
        # حماية من قفل الحساب: ما تقدرش توقف حسابك أو تشيل صلاحية IT من نفسك
        if "is_active" in d and not d.get("is_active"):
            return _err("لا يمكنك إيقاف حسابك أنت.")
        if "role" in d and d.get("role") != ROLE_IT:
            return _err("لا يمكنك تغيير دورك أنت — اطلب ذلك من مستخدم IT آخر.")
    msg = _apply(u, d)
    if msg:
        return _err(msg)
    with transaction.atomic():
        u.save()
        _save_role(u)
        if d.get("password") or ("is_active" in d and not u.is_active):
            Token.objects.filter(user=u).delete()  # يخرج من الجلسات المفتوحة
    return Response(_row(u))


def _delete(request, u):
    """حذف نهائي. محمي: لا تحذف نفسك، ولا حساب المدير العام، ولا آخر حساب تقنية فعّال."""
    if u.pk == request.user.pk:
        return _err("لا يمكنك حذف حسابك أنت.")
    if u.is_superuser:
        return _err("لا يمكن حذف حساب المدير العام.")
    if role_of(u) == ROLE_IT:
        others = [x for x in User.objects.filter(is_active=True, is_staff=True).exclude(pk=u.pk) if role_of(x) == ROLE_IT]
        if not others:
            return _err("لا يمكن حذف آخر حساب فعّال لفريق التقنية.")
    with transaction.atomic():
        u.delete()  # التوكن والملف الوظيفي يُحذفان معه؛ الإسناد يصبح فارغًا؛ السجل يحتفظ بالاسم
    return Response(status=204)
