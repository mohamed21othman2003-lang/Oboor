"""متابعة الطلبات من لوحة التحكم (نظام التذاكر) — طلب خدمة العملاء، ديسمبر 2026.

GET  /api/cms/tickets/<kind>/<pk>/   ← بيانات المتابعة + سجل الإجراءات + الموظفين المتاحين للإسناد
POST /api/cms/tickets/<kind>/<pk>/   ← إجراء: status | assign | category | note | reply | archive | unarchive

كل إجراء بيتسجّل في RequestActivity باسم الموظف اللي عمله (وضوح المسؤولية).
الحذف مش هنا — بيفضل لفريق التقنية بس من الـCRUD العام.
"""
from django.contrib.auth import get_user_model
from django.core.mail import EmailMessage
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from content.cms_roles import (
    ROLE_BRANCH, ROLE_CS, ROLE_IT, ROLE_LABELS, branch_names, can_handle, display_name,
    role_of, scope_queryset, user_branch,
)
from .models import (
    STATUS_CLOSED, STATUS_NEW, STATUS_PROGRESS,
    AdmissionRequest, AssessmentResult, Complaint, ContactMessage, RequestActivity,
)

MODELS = {
    "contact": ContactMessage,
    "complaint": Complaint,
    "admission": AdmissionRequest,
    "assessment": AssessmentResult,
}
CHANNELS = {"email": "البريد الإلكتروني", "whatsapp": "واتساب", "phone": "اتصال هاتفي", "other": "أخرى"}
CLOSED_STATES = {STATUS_CLOSED, "booked", "not_booked"}  # حالات تُعتبر «مُنتهية» (لحساب مدة الإغلاق)


def _get(request, kind, pk):
    Model = MODELS.get(kind)
    if Model is None:
        return None, Response({"detail": "نوع غير معروف."}, status=404)
    if not can_handle(request.user, kind):
        return None, Response({"detail": "ليس لديك صلاحية لهذا القسم."}, status=403)
    try:
        return scope_queryset(request.user, kind, Model.objects.all()).get(pk=pk), None
    except Model.DoesNotExist:
        return None, Response({"detail": "غير موجود."}, status=404)


def _staff_for(request, kind, obj):
    """الموظفين اللي ينفع يتسند لهم الطلب: IT + خدمة العملاء + حسابات فرع الطلب نفسه."""
    me_role = role_of(request.user)
    out = []
    obj_branch = getattr(obj, "branch", "") or ""
    for u in get_user_model().objects.filter(is_active=True, is_staff=True).order_by("first_name", "username"):
        r = role_of(u)
        if r is None:
            continue
        if r == ROLE_BRANCH:
            b = user_branch(u)
            names = branch_names(b) if b else set()
            same_branch = obj_branch in names or " ".join(obj_branch.split()) in names
            if kind != "admission" or not same_branch:
                continue
        elif r not in (ROLE_IT, ROLE_CS):
            continue
        if me_role == ROLE_BRANCH and r != ROLE_BRANCH:
            continue  # حساب الفرع يسند لزملائه في الفرع بس
        ar, en = ("مدير النظام", "System admin") if u.is_superuser else ROLE_LABELS[r]
        out.append({"id": u.pk, "name": display_name(u), "role": r, "role_label": ar, "role_label_en": en})
    return out


def _role_key(user):
    """دور منفّذ الإجراء (يظهر بجوار اسمه في سجل المتابعة)."""
    if not user:
        return ""
    if user.is_superuser:
        return "admin"
    return role_of(user) or ""


def _closed_at(obj):
    return obj.closed_at


def _payload(request, kind, obj):
    from content.m_email import EmailSettings
    f = obj._meta.get_field("status")
    acts = RequestActivity.objects.filter(kind=kind, object_id=obj.pk).select_related("user")
    closed = _closed_at(obj)
    data = {
        "kind": kind,
        "id": obj.pk,
        "ref": obj.ref,
        "status": obj.status,
        "statuses": [{"value": v, "label": str(lbl)} for v, lbl in f.choices],
        "assigned_to": obj.assigned_to_id,
        "assigned_name": display_name(obj.assigned_to) if obj.assigned_to_id else "",
        "created_at": obj.created_at,
        "updated_at": obj.updated_at,
        "closed_at": closed,
        "archived_at": obj.archived_at,
        # مدة الإغلاق بالساعات (من الاستلام حتى الإغلاق) — أو المدة منذ الاستلام لو لسه مفتوح
        "duration_hours": round(((closed or timezone.now()) - obj.created_at).total_seconds() / 3600, 1),
        "email": getattr(obj, "email", "") or "",
        "phone": getattr(obj, "phone", "") or "",
        "can_email": bool(getattr(obj, "email", "")) and EmailSettings.load().is_ready(),
        "staff": _staff_for(request, kind, obj),
        "activities": [
            {
                "id": a.pk,
                "action": a.action,
                "action_label": a.get_action_display(),
                "text": a.text,
                "meta": a.meta,
                "user_name": a.user_name or (display_name(a.user) if a.user_id else ""),
                "user_role": _role_key(a.user) if a.user_id else "",
                "created_at": a.created_at,
            }
            for a in acts
        ],
    }
    if kind == "complaint":
        data["category"] = obj.category
        data["categories"] = [{"value": v, "label": str(lbl)} for v, lbl in Complaint.CATEGORIES]
    if kind == "assessment":
        data["shared_at"] = obj.shared_at
        data["shared_to"] = obj.shared_to
    return data


def _log(request, kind, obj, action, text="", **meta):
    RequestActivity.objects.create(
        kind=kind, object_id=obj.pk, user=request.user, user_name=display_name(request.user),
        action=action, text=text, meta=meta,
    )


def _set_status(obj, value):
    obj.status = value
    if value in CLOSED_STATES:
        obj.closed_at = obj.closed_at or timezone.now()
    else:
        obj.closed_at = None


def _send_reply_email(obj, text):
    from content.m_email import EmailSettings
    cfg = EmailSettings.load()
    if not cfg.is_ready():
        raise RuntimeError("إعدادات البريد غير مفعّلة — فعّلها من «حسابي ← إعدادات البريد».")
    name = getattr(obj, "name", "") or getattr(obj, "parent_name", "") or ""
    subject = f"رد على طلبك رقم {obj.ref} — مراكز عبور"
    body = (
        f"مرحبًا {name}،\n\n{text}\n\n"
        f"الرقم المرجعي لطلبك: {obj.ref}\n"
        "مع تحيات فريق خدمة العملاء — مراكز عبور للرعاية والتأهيل"
    )
    EmailMessage(subject, body, cfg.sender, [obj.email], connection=cfg.build_connection()).send(fail_silently=False)


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def ticket(request, kind, pk):
    obj, err = _get(request, kind, pk)
    if err:
        return err
    if request.method == "GET":
        return Response(_payload(request, kind, obj))

    action = (request.data.get("action") or "").strip()
    value = request.data.get("value")
    text = (request.data.get("text") or "").strip()

    if action == "status":
        allowed = {v for v, _ in obj._meta.get_field("status").choices}
        if value not in allowed:
            return Response({"detail": "حالة غير صحيحة."}, status=400)
        if value == obj.status:
            return Response(_payload(request, kind, obj))
        old = obj.status
        _set_status(obj, value)
        _log(request, kind, obj, "status", text, old=old, new=value)

    elif action == "assign":
        if value in (None, "", 0, "0"):
            new_user = None
        else:
            ids = {s["id"] for s in _staff_for(request, kind, obj)}
            try:
                uid = int(value)
            except (TypeError, ValueError):
                return Response({"detail": "موظف غير صحيح."}, status=400)
            if uid not in ids:
                return Response({"detail": "لا يمكن إسناد الطلب لهذا الموظف."}, status=400)
            new_user = get_user_model().objects.get(pk=uid)
        old_name = display_name(obj.assigned_to) if obj.assigned_to_id else ""
        obj.assigned_to = new_user
        _log(request, kind, obj, "assign", text, old=old_name, new=display_name(new_user) if new_user else "")

    elif action == "category":
        if kind != "complaint":
            return Response({"detail": "التصنيف للشكاوى فقط."}, status=400)
        if value not in {v for v, _ in Complaint.CATEGORIES} and value != "":
            return Response({"detail": "تصنيف غير صحيح."}, status=400)
        old = obj.category
        obj.category = value
        _log(request, kind, obj, "category", "", old=old, new=value)

    elif action == "note":
        if not text:
            return Response({"detail": "اكتب الملاحظة أولًا."}, status=400)
        _log(request, kind, obj, "note", text)

    elif action == "reply":
        channel = request.data.get("channel") or "email"
        if channel not in CHANNELS:
            return Response({"detail": "طريقة رد غير صحيحة."}, status=400)
        if not text:
            return Response({"detail": "اكتب نص الرد أولًا."}, status=400)
        if channel == "email":
            if not getattr(obj, "email", ""):
                return Response({"detail": "لا يوجد بريد إلكتروني لهذا العميل — استخدم واتساب أو الاتصال."}, status=400)
            try:
                _send_reply_email(obj, text)
            except Exception as e:  # نوضّح سبب الفشل للموظف ولا نسجّل ردًا لم يُرسل
                from content.m_email import smtp_error_text
                return Response({"detail": f"تعذّر إرسال البريد: {smtp_error_text(e)}"}, status=502)
        extra = {"channel": channel, "channel_label": CHANNELS[channel]}
        if obj.status == STATUS_NEW and kind != "assessment":
            _set_status(obj, STATUS_PROGRESS)  # أول رد ⇒ الطلب «قيد المعالجة» تلقائيًا
            extra["auto_status"] = STATUS_PROGRESS
        _log(request, kind, obj, "reply", text, **extra)

    elif action in ("archive", "unarchive"):
        # الأرشفة بدل الحذف: الطلب يختفي من القائمة الافتراضية ويبقى سجلًا كاملًا
        archive = action == "archive"
        if bool(obj.archived_at) == archive:
            return Response(_payload(request, kind, obj))
        obj.archived_at = timezone.now() if archive else None
        _log(request, kind, obj, action, text)

    else:
        return Response({"detail": "إجراء غير معروف."}, status=400)

    obj.updated_at = timezone.now()
    obj.save()
    return Response(_payload(request, kind, obj))
