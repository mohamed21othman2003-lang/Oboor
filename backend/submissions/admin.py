from django.contrib import admin
from unfold.admin import ModelAdmin
from django.utils.html import format_html
from .models import ContactMessage, AdmissionRequest, AssessmentResult, JobApplication, Complaint, RequestActivity


@admin.register(ContactMessage)
class ContactMessageAdmin(ModelAdmin):
    list_display = ("name", "phone", "type", "branch", "created_at")
    list_filter = ("type", "branch", "created_at")
    search_fields = ("name", "phone", "email", "message")
    readonly_fields = ("created_at",)


@admin.register(AdmissionRequest)
class AdmissionRequestAdmin(ModelAdmin):
    list_display = ("child_name", "parent_name", "phone", "city", "branch", "created_at")
    list_filter = ("city", "branch", "gender", "created_at")
    search_fields = ("child_name", "parent_name", "phone", "email")
    readonly_fields = ("created_at",)


@admin.register(AssessmentResult)
class AssessmentResultAdmin(ModelAdmin):
    list_display = ("assessment", "child_name", "level", "score", "phone", "created_at")
    list_filter = ("assessment", "level", "created_at")
    search_fields = ("child_name", "parent_name", "phone", "email")
    readonly_fields = ("created_at", "answers", "score")


@admin.register(JobApplication)
class JobApplicationAdmin(ModelAdmin):
    list_display = ("name", "job", "phone", "city", "experience", "cv_link", "created_at")
    list_filter = ("job", "city", "experience", "created_at")
    search_fields = ("name", "phone", "email", "current_role")
    readonly_fields = ("created_at", "cv_link")

    @admin.display(description="السيرة الذاتية")
    def cv_link(self, obj):
        if obj.cv:
            return format_html('<a href="{}" target="_blank">تحميل</a>', obj.cv.url)
        return "—"


@admin.register(Complaint)
class ComplaintAdmin(ModelAdmin):
    list_display = ("ref", "name", "phone", "branch", "category", "status", "assigned_to", "created_at")
    list_filter = ("status", "category", "branch", "created_at")
    search_fields = ("ref", "name", "phone", "email", "message")
    readonly_fields = ("ref", "status", "category", "assigned_to", "closed_at", "updated_at", "created_at")


@admin.register(RequestActivity)
class RequestActivityAdmin(ModelAdmin):
    list_display = ("kind", "object_id", "action", "user_name", "created_at")
    list_filter = ("kind", "action")
    readonly_fields = [f.name for f in RequestActivity._meta.fields]
