"""واجهة برمجية للـCMS المخصّص: تسجيل دخول + المستخدم الحالي + إحصائيات اللوحة."""
from django.contrib.auth import authenticate
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes, authentication_classes, throttle_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle


# حدّ محاولات تسجيل الدخول بالـIP (المتصفح يستدعي Django مباشرةً فالحدّ فعّال ضد التخمين)
class LoginRateThrottle(AnonRateThrottle):
    scope = "login"

from content.cms_roles import can, role_of, permissions_payload, scope_queryset
from submissions.models import ContactMessage, AdmissionRequest, JobApplication, AssessmentResult, Complaint
from content.models import (
    NewsArticle, ProgramDetail, ClinicalService, Technique, Branch,
    Specialist, JobOpening, SuccessStory, AssessmentCard,
    HeroSlide, StatItem, FeatureItem, GalleryImage, ServiceCard, SectionItem, SiteSettings,
)


def _user_payload(user):
    return {
        "username": user.username,
        "name": (user.get_full_name() or user.username),
        "email": user.email,
        "is_staff": user.is_staff,
        **permissions_payload(user),
    }


@api_view(["POST"])
@permission_classes([AllowAny])
@authentication_classes([])
@throttle_classes([LoginRateThrottle])
def login(request):
    username = (request.data.get("username") or "").strip()
    password = request.data.get("password") or ""
    user = authenticate(username=username, password=password)
    if not user or not user.is_staff or role_of(user) is None:
        return Response({"detail": "بيانات الدخول غير صحيحة أو لا تملك صلاحية الدخول."}, status=status.HTTP_401_UNAUTHORIZED)
    token, _ = Token.objects.get_or_create(user=user)
    return Response({"token": token.key, "user": _user_payload(user)})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def me(request):
    return Response({"user": _user_payload(request.user)})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def stats(request):
    u0 = request.user

    def _cnt(key, Model):
        qs = scope_queryset(u0, key, Model.objects.all())
        row = {"count": qs.count()}
        if any(f.name == "status" for f in Model._meta.get_fields()):
            live = qs.filter(archived_at__isnull=True)  # المؤرشف لا يُحسب ضمن المفتوح/الجديد
            row["open"] = live.exclude(status__in=["closed", "booked", "not_booked"]).count()
            row["new"] = live.filter(status="new").count()
        return row

    submissions = [
        {"key": "contact", "label": "رسائل التواصل", "icon": "mail", **_cnt("contact", ContactMessage)},
        {"key": "complaint", "label": "الشكاوى", "icon": "alert", **_cnt("complaint", Complaint)},
        {"key": "admission", "label": "طلبات الالتحاق", "icon": "user-plus", **_cnt("admission", AdmissionRequest)},
        {"key": "career", "label": "طلبات التوظيف", "icon": "briefcase", **_cnt("career", JobApplication)},
        {"key": "assessment", "label": "نتائج التقييم", "icon": "clipboard", **_cnt("assessment", AssessmentResult)},
    ]
    content = [
        {"key": "news", "label": "الأخبار والمقالات", "count": NewsArticle.objects.count()},
        {"key": "programs", "label": "البرامج التأهيلية", "count": ProgramDetail.objects.count()},
        {"key": "services", "label": "الخدمات العيادية", "count": ClinicalService.objects.count()},
        {"key": "techniques", "label": "التقنيات", "count": Technique.objects.count()},
        {"key": "branches", "label": "الفروع", "count": Branch.objects.count()},
        {"key": "specialists", "label": "الأخصائيون", "count": Specialist.objects.count()},
        {"key": "success", "label": "قصص النجاح", "count": SuccessStory.objects.count()},
        {"key": "careers", "label": "الوظائف", "count": JobOpening.objects.count()},
        {"key": "assessment-cards", "label": "بطاقات التقييم", "count": AssessmentCard.objects.count()},
    ]
    home = [
        {"key": "hero", "label": "شرائح الهيرو", "count": HeroSlide.objects.count()},
        {"key": "stats", "label": "أرقام الإنجاز", "count": StatItem.objects.count()},
        {"key": "features", "label": "مميزات «لماذا عبور»", "count": FeatureItem.objects.count()},
        {"key": "gallery", "label": "صور المعرض", "count": GalleryImage.objects.count()},
        {"key": "service-cards", "label": "بطاقات الخدمات", "count": ServiceCard.objects.count()},
        {"key": "sections", "label": "عناصر أقسام الصفحات", "count": SectionItem.objects.count()},
    ]
    # كل مستخدم يشوف أرقام الأقسام المسموحة له بس
    u = request.user
    submissions = [s for s in submissions if can(u, s["key"], "view")]
    content = [c for c in content if can(u, c["key"], "view")]
    home = [h for h in home if can(u, h["key"], "view")]
    return Response({
        "submissions": submissions,
        "content": content,
        "home": home,
        "totals": {
            "submissions": sum(s["count"] for s in submissions),
            "content": sum(c["count"] for c in content) + sum(h["count"] for h in home),
            "site_configured": SiteSettings.objects.exists(),
        },
    })
