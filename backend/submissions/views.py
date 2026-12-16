from django.utils import timezone
from rest_framework import generics
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import ContactMessage, AdmissionRequest, AssessmentResult, JobApplication, Complaint, RequestActivity
from .serializers import (
    ContactMessageSerializer, AdmissionRequestSerializer,
    AssessmentResultSerializer, JobApplicationSerializer, ComplaintSerializer,
)
from .dedup import DuplicateGuardMixin
from .notify import notify_new

# رسائل نموذج التواصل من النوع ده بتروح لقسم «الشكاوى» المستقل
COMPLAINT_TYPES = {"شكوى", "حماية المستفيد", "Complaint", "Beneficiary Protection"}


class NotifyMixin:
    notify_kind = None

    def perform_create(self, serializer):
        obj = serializer.save()
        if self.notify_kind:
            notify_new(self.notify_kind, obj)


class ComplaintCreate(NotifyMixin, DuplicateGuardMixin, generics.CreateAPIView):
    queryset = Complaint.objects.all()
    serializer_class = ComplaintSerializer
    dedup_fields = ["name", "phone", "email", "branch", "type", "message"]
    notify_kind = "complaint"


class ContactCreate(NotifyMixin, DuplicateGuardMixin, generics.CreateAPIView):
    queryset = ContactMessage.objects.all()
    serializer_class = ContactMessageSerializer
    dedup_fields = ["name", "phone", "email", "branch", "type", "message"]
    notify_kind = "contact"

    def create(self, request, *args, **kwargs):
        if str(request.data.get("type") or "").strip() in COMPLAINT_TYPES:
            view = ComplaintCreate()
            view.request, view.args, view.kwargs, view.format_kwarg = request, args, kwargs, None
            resp = view.create(request, *args, **kwargs)
            if isinstance(resp.data, dict):
                resp.data["section"] = "complaint"
            return resp
        return super().create(request, *args, **kwargs)


class AdmissionCreate(NotifyMixin, DuplicateGuardMixin, generics.CreateAPIView):
    queryset = AdmissionRequest.objects.all()
    serializer_class = AdmissionRequestSerializer
    dedup_fields = ["child_name", "child_age", "gender", "city", "branch",
                    "parent_name", "phone", "email", "case_type", "notes"]
    notify_kind = "admission"


class AssessmentCreate(DuplicateGuardMixin, generics.CreateAPIView):
    queryset = AssessmentResult.objects.all()
    serializer_class = AssessmentResultSerializer
    # نُدرِج النتيجة (score/level) حتى لا يُرفَض إعادة التقييم بإجابات مختلفة
    dedup_fields = ["assessment", "assessment_slug", "parent_name", "phone",
                    "email", "child_name", "age", "gender", "city", "branch",
                    "score", "level"]

    def duplicate_extra(self, existing):
        # ولي الأمر أعاد نفس التقييم بنفس الإجابات: نرجّع رقم النتيجة الأصلية ورمز مشاركتها
        # حتى يظهر له الرقم المرجعي ويُسجَّل «تمت المشاركة» عند ضغطه زر واتساب.
        return {"ref": existing.ref, "share_token": existing.share_token}


class CareerCreate(DuplicateGuardMixin, generics.CreateAPIView):
    queryset = JobApplication.objects.all()
    serializer_class = JobApplicationSerializer
    # نتجاهل ملف السيرة الذاتية في المقارنة — التطابق على بيانات المتقدّم
    dedup_fields = ["job", "name", "phone", "email", "city", "branch",
                    "current_role", "experience", "about"]


@api_view(["POST"])
@permission_classes([AllowAny])
def assessment_shared(request):
    """ولي الأمر ضغط «شارك النتيجة عبر واتساب» ⇒ مؤشر «تمت المشاركة» في لوحة التحكم."""
    token = str(request.data.get("token") or "").strip()
    target = str(request.data.get("target") or "branch").strip()[:60]
    if len(token) < 16:
        return Response({"detail": "invalid"}, status=400)
    obj = AssessmentResult.objects.filter(share_token=token).first()
    if obj is None:
        return Response({"detail": "not found"}, status=404)
    first = obj.shared_at is None
    if first:
        obj.shared_at = timezone.now()
        obj.shared_to = target
        obj.updated_at = obj.shared_at
        obj.save(update_fields=["shared_at", "shared_to", "updated_at"])
        RequestActivity.objects.create(
            kind="assessment", object_id=obj.pk, user=None, user_name="ولي الأمر",
            action="shared", text="", meta={"target": target},
        )
    return Response({"ok": True, "first": first})
