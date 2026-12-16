# -*- coding: utf-8 -*-
"""عنوان قسم بدء التقييم (فوق خيارات التقييم) — كان ثابتًا في الكود، أصبح قابلًا للتعديل من لوحة التحكم.
النص حسب طلب العميل (ديسمبر 2026): «ابدأ التقييم الآن» بدل «ابدأ تقييم طفلك الآن»."""
from django.db import migrations

ROW = dict(
    page="assessment", block="hero", key="wizard_heading", order=4,
    title_ar="ابدأ التقييم الآن", title_en="Start the Assessment Now",
    text_ar="يستغرق التقييم أقل من ٣ دقائق ونتيجته فورية.",
    text_en="The assessment takes less than 3 minutes and the result is instant.",
)


def seed(apps, schema_editor):
    SectionItem = apps.get_model("content", "SectionItem")
    SectionItem.objects.get_or_create(page=ROW["page"], block=ROW["block"], key=ROW["key"], defaults=ROW)


def unseed(apps, schema_editor):
    apps.get_model("content", "SectionItem").objects.filter(page="assessment", block="hero", key="wizard_heading").delete()


class Migration(migrations.Migration):
    dependencies = [("content", "0071_emailsettings_notify_emails_staffprofile")]
    operations = [migrations.RunPython(seed, unseed)]
