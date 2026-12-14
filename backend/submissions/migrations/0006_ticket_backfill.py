"""تعبئة بيانات نظام التذاكر للسجلات القديمة.

1) رقم مرجعي لكل سجل قديم (MSG / REG / ASM) + «آخر تحديث» = تاريخ الإنشاء.
2) رمز مشاركة لنتائج التقييم القديمة.
3) رسائل التواصل من نوع الشكوى («شكوى» / «حماية المستفيد») تنتقل لقسم الشكاوى المستقل
   بنفس بياناتها وتاريخها (والعكس عند التراجع).
"""
import secrets

from django.db import migrations

COMPLAINT_TYPES = ("شكوى", "حماية المستفيد", "Complaint", "Beneficiary Protection")
MOVED_FIELDS = ("name", "phone", "email", "branch", "type", "message")


def _refs(Model, prefix):
    for obj in Model.objects.all().only("pk", "ref", "created_at"):
        changes = {}
        if not obj.ref:
            changes["ref"] = f"{prefix}-{obj.pk:05d}"
        changes["updated_at"] = obj.created_at
        Model.objects.filter(pk=obj.pk).update(**changes)


def forwards(apps, schema_editor):
    Contact = apps.get_model("submissions", "ContactMessage")
    Admission = apps.get_model("submissions", "AdmissionRequest")
    Assessment = apps.get_model("submissions", "AssessmentResult")
    Complaint = apps.get_model("submissions", "Complaint")

    # نقل الشكاوى أولاً (قبل ترقيم الرسائل)
    for msg in Contact.objects.filter(type__in=COMPLAINT_TYPES).order_by("created_at"):
        c = Complaint.objects.create(**{f: getattr(msg, f) for f in MOVED_FIELDS})
        Complaint.objects.filter(pk=c.pk).update(
            created_at=msg.created_at, updated_at=msg.created_at, ref=f"CMP-{c.pk:05d}",
        )
        msg.delete()

    _refs(Contact, "MSG")
    _refs(Admission, "REG")
    _refs(Assessment, "ASM")
    for a in Assessment.objects.filter(share_token=""):
        Assessment.objects.filter(pk=a.pk).update(share_token=secrets.token_hex(16))


def backwards(apps, schema_editor):
    Contact = apps.get_model("submissions", "ContactMessage")
    Complaint = apps.get_model("submissions", "Complaint")
    for c in Complaint.objects.all().order_by("created_at"):
        m = Contact.objects.create(**{f: getattr(c, f) for f in MOVED_FIELDS})
        Contact.objects.filter(pk=m.pk).update(created_at=c.created_at)
        c.delete()


class Migration(migrations.Migration):
    dependencies = [
        ("submissions", "0005_admissionrequest_assigned_to_and_more"),
    ]

    operations = [migrations.RunPython(forwards, backwards)]
