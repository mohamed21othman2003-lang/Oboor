"""CRUD عام للـCMS مبني على سجل أنواع المحتوى — قائمة/تفاصيل/إضافة/تعديل/حذف + مخطّط الحقول."""
from django.db import models as djm, transaction, IntegrityError
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from submissions.models import ContactMessage, AdmissionRequest, JobApplication, AssessmentResult, Complaint
from submissions.cv_access import cv_signed_url
from content.cms_roles import can, can_upload, scope_queryset, display_name
from content.models import (
    NewsArticle, ProgramDetail, ClinicalService, Technique, Branch,
    Specialist, JobOpening, SuccessStory, AssessmentCard,
    HeroSlide, StatItem, FeatureItem, GalleryImage, ServiceCard, SectionItem, SiteSettings,
    ContentSnapshot,
)

# مفتاح النوع → (الموديل، حقل العنوان للعرض، حقل التجميع الاختياري)
CONTENT = {
    "news": (NewsArticle, "title_ar", "section"),
    "programs": (ProgramDetail, "title_ar", None),
    "services": (ClinicalService, "title_ar", None),
    "techniques": (Technique, "title_ar", None),
    "branches": (Branch, "name_ar", "region_ar"),
    "specialists": (Specialist, "name_ar", None),
    "success": (SuccessStory, "name_ar", None),
    "careers": (JobOpening, "title_ar", None),
    "assessment-cards": (AssessmentCard, "title_ar", None),
    "hero": (HeroSlide, "heading_ar", None),
    "stats": (StatItem, "label_ar", None),
    "features": (FeatureItem, "title_ar", None),
    "gallery": (GalleryImage, "caption_ar", None),
    "service-cards": (ServiceCard, "title_ar", "tab"),
    "sections": (SectionItem, "title_ar", "page"),
    "site": (SiteSettings, "site_name_ar", None),
}
# الطلبات (قراءة فقط + حذف)
SUBMISSIONS = {
    "contact": (ContactMessage, "name"),
    "complaint": (Complaint, "name"),
    "admission": (AdmissionRequest, "child_name"),
    "career": (JobApplication, "name"),
    "assessment": (AssessmentResult, "name"),
}

# الحقول اللي ما تظهرش في الفورم (معرّفات تقنية تُولَّد تلقائياً وتعديلها يكسر الروابط)
HIDDEN = {"id", "created_at", "updated_at", "slug", "key"}

# حقول موجودة في الموديل لكن لا أثر لها على أي صفحة في الموقع ⇒ تُخفى من المحرّر
# (تبقى في قاعدة البيانات؛ مجرّد إخفاء من واجهة CMS لتقليل التشويش)
HIDDEN_PER_MODEL = {
    HeroSlide: {
        # الشارة العلوية ونص زر الإجراء يُداران مركزياً من «الوسم + زر الإجراء
        # (ثابتان فوق كل الشرائح)» في عناوين الصفحة الرئيسية ⇒ نخفيها هنا لتفادي التكرار.
        "badge_ar", "badge_en", "cta_ar", "cta_en",
    },
    AssessmentCard: {
        # «عدد الأسئلة» يُحسب تلقائياً من عدد الأسئلة الفعلية ⇒ لا داعي لإدخاله يدوياً
        "questions_ar", "questions_en",
    },
    Technique: {
        # أيقونات العروض تُختار تلقائياً حسب نص كل عرض ⇒ لا داعي لإدخالها يدوياً
        "offer_icons",
    },
    Branch: {
        # «الحي» غير مستخدم في بيانات الفروع الفعلية (العنوان الكامل يكفي) ⇒ نخفيه من المحرّر
        "area_ar", "area_en",
        # الإحداثيات (lat/lng) مكرّرة مع «رابط الموقع على الخريطة» الذي يغطّي الاتجاهات
        # لكل الفروع؛ نخفيها لتفادي حقلين للموقع (تبقى في البيانات لمن رفعها سابقاً).
        "lat", "lng",
        # ساعات العمل والتقييمات فارغة في كل الفروع ولا تُستخدم ⇒ نخفيها لتقليل التشويش
        # (تظل في الموديل وتظهر تلقائياً لو مُلئت مستقبلاً).
        "hours_ar", "hours_en", "rating", "reviews_count",
    },
    SiteSettings: {
        "site_name_ar", "site_name_en",  # غير مستخدم في أي صفحة
        "logo_path",                      # الموقع يقرأ logo_url من حقل اللوجو
        "website",                        # غير مقروء في أي مكان
        "whatsapp_url",                   # السوشيال في الفوتر تُدار من أقسام الصفحات
        "youtube_url", "snapchat_url",    # غير معروضة في صفحة التواصل
    },
}

# حقول تقنية تُعرض داخل لوحة «إعدادات متقدمة» المطويّة (اختيارية لمستخدم غير تقني)
ADVANCED = {"slug", "key", "order", "color", "icon", "href"}

# شرح مبسّط للحقول التقنية (يُستخدم إن لم يكن للحقل help_text)
HELP = {
    "block": "المكان داخل الصفحة — اتركه كما هو إن لم تكن متأكداً.",
    "section": "القسم الذي يظهر فيه العنصر.",
    "slug": "معرّف تقني يُنشأ تلقائياً من العنوان — لا داعي لتعبئته.",
    "key": "معرّف تقني — اتركه فارغاً ليُنشأ تلقائياً.",
    "order": "ترتيب الظهور (الرقم الأصغر يظهر أولاً).",
    "color": "لون اختياري (كود مثل ‎#2cbcc8‎).",
    "icon": "اسم أيقونة اختياري.",
    "href": "رابط مخصّص اختياري.",
}


def _serializer_for(Model):
    Meta = type("Meta", (), {"model": Model, "fields": "__all__"})
    attrs = {"Meta": Meta}
    if Model is JobApplication:
        # لا نُخرج الرابط العام للسيرة الذاتية أبدًا (التخزين مغلق أمام العامة)،
        # بل رابط تنزيل موقّع ينتهي بعد ساعة ويُصدر فقط داخل لوحة الطلبات.
        attrs["cv"] = serializers.SerializerMethodField()
        attrs["get_cv"] = lambda self, obj: cv_signed_url(obj)
    return type(f"{Model.__name__}CMS", (serializers.ModelSerializer,), attrs)


def _field_type(f):
    if isinstance(f, djm.BooleanField):
        return "bool"
    if isinstance(f, (djm.ImageField, djm.FileField)):
        return "image"
    if isinstance(f, djm.JSONField):
        return "json"
    if isinstance(f, (djm.IntegerField, djm.FloatField)):
        return "number"
    if isinstance(f, djm.TextField):
        return "textarea"
    if getattr(f, "choices", None):
        return "select"
    return "text"


def _schema(Model):
    fields = []
    extra_hidden = HIDDEN_PER_MODEL.get(Model, frozenset())
    for f in Model._meta.get_fields():
        if not isinstance(f, djm.Field):
            continue
        if f.name in HIDDEN or f.name in extra_hidden or f.auto_created or not f.editable:
            continue
        name = f.name
        # المعرّفات التقنية تُولَّد تلقائياً ⇒ ليست إلزامية على المستخدم
        required = not f.blank and not f.null and f.default is djm.NOT_PROVIDED
        if name in {"slug", "key"}:
            required = False
        item = {
            "name": name,
            "label": str(getattr(f, "verbose_name", name)),
            "type": _field_type(f),
            "required": required,
            "advanced": name in ADVANCED,
            "help": str(f.help_text) if getattr(f, "help_text", "") else HELP.get(name, ""),
            "bilingual": name.endswith("_ar") or name.endswith("_en"),
            "lang": "ar" if name.endswith("_ar") else ("en" if name.endswith("_en") else None),
            "base": name[:-3] if (name.endswith("_ar") or name.endswith("_en")) else name,
        }
        if item["type"] == "select" and getattr(f, "choices", None):
            item["choices"] = [{"value": c[0], "label": str(c[1])} for c in f.choices]
        fields.append(item)
    return fields


def _autofill_identifiers(Model, data):
    """توليد slug/key تلقائياً من العنوان إن تُرك فارغاً (للمستخدم غير التقني)."""
    from django.utils.text import slugify
    import uuid
    field_names = {f.name for f in Model._meta.get_fields() if isinstance(f, djm.Field)}
    for ident in ("slug", "key"):
        if ident not in field_names:
            continue
        if str(data.get(ident) or "").strip():
            continue
        # معرّف ASCII صالح (يفضّل العنوان الإنجليزي، وإلا معرّف عشوائي)
        base = ""
        for src in ("title_en", "name_en", "heading_en", "label_en", "title_ar"):
            base = slugify(str(data.get(src) or "").strip())  # ASCII فقط
            if base:
                break
        if not base:
            base = uuid.uuid4().hex[:8]
        candidate = base
        n = 2
        while Model.objects.filter(**{ident: candidate}).exists():
            candidate = f"{base}-{n}"
            n += 1
        data[ident] = candidate
    return data


def _resolve(type_key):
    if type_key in CONTENT:
        return CONTENT[type_key][0], False
    if type_key in SUBMISSIONS:
        return SUBMISSIONS[type_key][0], True
    return None, False


def snapshot_fields(obj):
    """قيم الحقول القابلة للتحرير بصيغة JSON-safe (نتجاهل ملفات الصور)."""
    out = {}
    for f in obj._meta.get_fields():
        if not isinstance(f, djm.Field):
            continue
        if f.name in HIDDEN or f.auto_created or not f.editable:
            continue
        if isinstance(f, (djm.ImageField, djm.FileField)):
            continue
        out[f.name] = getattr(obj, f.name)
    return out


def capture_snapshot(type_key, obj):
    """تخزين لقطة افتراضية لمرة واحدة (لا تُكتب فوق الموجودة)."""
    ContentSnapshot.objects.get_or_create(
        type_key=type_key, obj_id=obj.pk,
        defaults={"data": snapshot_fields(obj)},
    )


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def collection(request, type_key):
    Model, is_sub = _resolve(type_key)
    if Model is None:
        return Response({"detail": "نوع غير معروف."}, status=404)
    if not can(request.user, type_key, "view" if request.method == "GET" else "create"):
        return Response({"detail": "ليس لديك صلاحية لهذا القسم."}, status=403)
    Ser = _serializer_for(Model)

    if request.method == "GET":
        qs = Model.objects.all()
        if is_sub:
            qs = scope_queryset(request.user, type_key, qs)  # حساب الفرع ⇒ طلبات فرعه بس
        title_field = (SUBMISSIONS if is_sub else CONTENT)[type_key][1]
        group_by = CONTENT[type_key][2] if (not is_sub and len(CONTENT[type_key]) > 2) else None
        data = Ser(qs, many=True, context={"request": request}).data
        if is_sub and data and "assigned_to" in data[0]:
            # اسم الموظف المسؤول (بدل رقمه) للعرض في القوائم
            from django.contrib.auth import get_user_model
            ids = {d["assigned_to"] for d in data if d.get("assigned_to")}
            names = {u.pk: display_name(u) for u in get_user_model().objects.filter(pk__in=ids)}
            for d in data:
                d["assigned_name"] = names.get(d.get("assigned_to"), "")
        groups = None
        if group_by:
            try:
                f = Model._meta.get_field(group_by)
                if getattr(f, "choices", None):
                    groups = [{"value": c[0], "label": str(c[1])} for c in f.choices]
            except Exception:
                pass
        return Response({
            "items": data,
            "title_field": title_field,
            "group_by": group_by,
            "groups": groups,  # ترتيب/تسميات المجموعات إن وُجدت قوائم اختيار
            "readonly": is_sub,
            "count": qs.count(),
        })

    # POST (create) — للمحتوى فقط
    if is_sub:
        return Response({"detail": "غير مسموح."}, status=403)
    # «إعدادات الموقع» عنصر مفرد (singleton) — لا يُنشأ، يُعدَّل فقط، حتى لا يُستبدل بالخطأ
    if type_key == "site":
        return Response({"detail": "إعدادات الموقع عنصر واحد — عدّله بدل إنشاء عنصر جديد."}, status=400)
    data = request.data.copy() if hasattr(request.data, "copy") else dict(request.data)
    _autofill_identifiers(Model, data)
    ser = Ser(data=data, context={"request": request})
    ser.is_valid(raise_exception=True)
    try:
        with transaction.atomic():
            ser.save()
    except IntegrityError:
        return Response({"detail": "تعذّر الحفظ — قد يكون هناك عنصر بنفس المعرّف. حاول مجدداً."}, status=400)
    # التقط نسخة افتراضية للعنصر الجديد فور إنشائه حتى يتوفّر زر «استرجاع النسخة الافتراضية» دائماً
    try:
        capture_snapshot(type_key, ser.instance)
    except Exception:
        pass
    return Response(ser.data, status=status.HTTP_201_CREATED)


@api_view(["GET", "PUT", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def item(request, type_key, pk):
    Model, is_sub = _resolve(type_key)
    if Model is None:
        return Response({"detail": "نوع غير معروف."}, status=404)
    action = {"GET": "view", "DELETE": "delete"}.get(request.method, "edit")
    if not can(request.user, type_key, action):
        return Response({"detail": "ليس لديك صلاحية لهذا القسم."}, status=403)
    try:
        base_qs = scope_queryset(request.user, type_key, Model.objects.all()) if is_sub else Model.objects.all()
        obj = base_qs.get(pk=pk)
    except Model.DoesNotExist:
        return Response({"detail": "غير موجود."}, status=404)
    Ser = _serializer_for(Model)

    if request.method == "GET":
        data = Ser(obj, context={"request": request}).data
        if not is_sub:
            data["_has_default"] = ContentSnapshot.objects.filter(type_key=type_key, obj_id=pk).exists()
        return Response(data)
    if request.method == "DELETE":
        obj.delete()
        from .preview import clear_preview_draft
        clear_preview_draft(type_key, pk)  # لا تُبقِ مسودّة لعنصر محذوف
        return Response(status=status.HTTP_204_NO_CONTENT)
    if is_sub:
        return Response({"detail": "غير مسموح."}, status=403)
    ser = Ser(obj, data=request.data, partial=(request.method == "PATCH"), context={"request": request})
    ser.is_valid(raise_exception=True)
    try:
        with transaction.atomic():
            ser.save()
    except IntegrityError:
        return Response({"detail": "تعذّر الحفظ — قد يكون هناك تعارض في البيانات. حاول مجدداً."}, status=400)
    # بعد الحفظ الفعلي: احذف أي مسودّة معاينة قديمة حتى لا تُظهر المعاينة محتوى متجاوَزاً
    from .preview import clear_preview_draft
    clear_preview_draft(type_key, pk)
    return Response(ser.data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def upload(request):
    """رفع صورة عامّة (للمعارض) — تُخزَّن وتُرجِع رابطها العام."""
    if not can_upload(request.user):
        return Response({"detail": "ليس لديك صلاحية لهذا القسم."}, status=403)
    from django.core.files.storage import default_storage
    from PIL import Image as PILImage
    f = request.FILES.get("file")
    if not f:
        return Response({"detail": "لا يوجد ملف."}, status=400)
    # نقبل صورًا وفيديو (لمعرض الفرع). الفيديو حدّه أكبر ولا يُتحقَّق منه بـPIL.
    name = (f.name or "").lower()
    ctype = getattr(f, "content_type", "") or ""
    is_video = name.endswith((".mp4", ".webm", ".mov", ".ogg", ".m4v")) or ctype.startswith("video/")
    max_mb = 50
    if f.size > max_mb * 1024 * 1024:
        return Response({"detail": f"الحد الأقصى {max_mb} ميجابايت."}, status=400)
    # الفيديو: يُخزَّن كما هو
    if is_video:
        path = default_storage.save(f"content/{f.name}", f)
        _fix_content_type(path)
        return Response({"url": default_storage.url(path)})

    # الصورة: تحقّق من صلاحيتها
    try:
        PILImage.open(f).verify()
        f.seek(0)
        img = PILImage.open(f)
    except Exception:
        return Response({"detail": "الملف ليس صورة صالحة."}, status=400)

    # GIF متحرّك: خزّنه كما هو حتى لا نفقد الحركة
    if (img.format or "").upper() == "GIF" and getattr(img, "is_animated", False):
        f.seek(0)
        path = default_storage.save(f"content/{f.name}", f)
        _fix_content_type(path)
        return Response({"url": default_storage.url(path)})

    import os as _os
    from io import BytesIO

    from django.core.files.base import ContentFile
    from PIL import ImageOps

    # 1) نحتفظ بالأصل الكامل بلا أي معالجة (أرشيف)
    f.seek(0)
    orig_path = default_storage.save(f"content/originals/{f.name}", f)
    _fix_content_type(orig_path)

    # 2) نولّد نسخة ويب محسّنة: أقصى بُعد 2560px + WebP جودة عالية (بلا فرق مرئي، حجم أصغر بكثير)
    try:
        img = ImageOps.exif_transpose(img)  # صحّح الاتجاه من بيانات EXIF قبل التصغير
        MAX = 2560
        resample = getattr(PILImage, "Resampling", PILImage).LANCZOS
        if max(img.size) > MAX:
            img.thumbnail((MAX, MAX), resample)
        has_alpha = img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info)
        stem = _os.path.splitext(f.name)[0]
        buf = BytesIO()
        if has_alpha:
            # صور بشفافية (شعارات…): PNG محسّن يحافظ على الشفافية
            img.convert("RGBA").save(buf, format="PNG", optimize=True)
            ext = "png"
        else:
            img.convert("RGB").save(buf, format="WEBP", quality=90, method=6)
            ext = "webp"
        buf.seek(0)
        web_path = default_storage.save(f"content/{stem}.{ext}", ContentFile(buf.read()))
        _fix_content_type(web_path)
        return Response({"url": default_storage.url(web_path)})
    except Exception:
        # فشل التوليد لأي سبب — نقدّم الأصل حتى لا يفشل الرفع
        return Response({"url": default_storage.url(orig_path)})


def _fix_content_type(path: str) -> None:
    """يضبط نوع المحتوى للكائن المرفوع.

    MinIO يضع «binary/octet-stream» حين لا يصله نوع صريح، ما يجعل المتصفّح
    ينزّل الصورة بدل عرضها. نضبطه من امتداد الملف بعد الرفع.
    """
    import mimetypes

    from django.core.files.storage import default_storage

    ctype = mimetypes.guess_type(path)[0]
    if not ctype:
        return
    try:
        client = default_storage.connection.meta.client
        bucket = default_storage.bucket_name
        client.copy_object(
            Bucket=bucket, Key=path, CopySource={"Bucket": bucket, "Key": path},
            ContentType=ctype, MetadataDirective="REPLACE",
        )
    except Exception:
        pass  # تخزين محلي أو صلاحية ناقصة — لا نُفشل الرفع بسبب ذلك


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def schema(request, type_key):
    Model, is_sub = _resolve(type_key)
    if Model is None:
        return Response({"detail": "نوع غير معروف."}, status=404)
    if not can(request.user, type_key, "view"):
        return Response({"detail": "ليس لديك صلاحية لهذا القسم."}, status=403)
    # حقل التجميع (القسم) — يُحدَّد عند الإضافة من داخل مجموعته ويُخفى من المحرّر
    group_field = CONTENT[type_key][2] if (not is_sub and len(CONTENT[type_key]) > 2) else None
    return Response({"fields": _schema(Model), "readonly": is_sub, "group_field": group_field})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def reorder(request, type_key):
    """إعادة ترتيب العناصر: يأخذ قائمة المعرّفات بالترتيب الجديد ويضبط حقل order."""
    Model, is_sub = _resolve(type_key)
    if Model is None or is_sub:
        return Response({"detail": "غير مسموح."}, status=400)
    if not can(request.user, type_key, "edit"):
        return Response({"detail": "ليس لديك صلاحية لهذا القسم."}, status=403)
    if not any(f.name == "order" for f in Model._meta.get_fields() if isinstance(f, djm.Field)):
        return Response({"detail": "هذا النوع لا يدعم الترتيب."}, status=400)
    ids = request.data.get("ids", [])
    objs = {o.pk: o for o in Model.objects.filter(pk__in=ids)}
    for idx, pk in enumerate(ids):
        o = objs.get(pk)
        if o is not None and o.order != idx:
            o.order = idx
            o.save(update_fields=["order"])
    return Response({"ok": True})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def reset_default(request, type_key, pk):
    """استرجاع العنصر إلى نسخته الافتراضية (اللقطة المخزّنة)."""
    Model, is_sub = _resolve(type_key)
    if Model is None or is_sub:
        return Response({"detail": "غير مسموح."}, status=400)
    if not can(request.user, type_key, "edit"):
        return Response({"detail": "ليس لديك صلاحية لهذا القسم."}, status=403)
    try:
        obj = Model.objects.get(pk=pk)
    except Model.DoesNotExist:
        return Response({"detail": "غير موجود."}, status=404)
    try:
        snap = ContentSnapshot.objects.get(type_key=type_key, obj_id=pk)
    except ContentSnapshot.DoesNotExist:
        return Response({"detail": "لا توجد نسخة افتراضية محفوظة لهذا العنصر."}, status=404)
    for name, value in snap.data.items():
        setattr(obj, name, value)
    obj.save()
    return Response(_serializer_for(Model)(obj, context={"request": request}).data)
