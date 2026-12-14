from django.db import migrations

# الصور الافتراضية اللي اتزرعت في 0048 (صور تصميم مش صور الفروع الحقيقية).
# بطلب العميل (2026-12-14): نشيلها من معرض كل فرع، والفرع اللي ملوش صور حقيقية
# يتخفي قسم الصور في صفحته لحد ما يرفعوا صوره من الـCMS. الصور الحقيقية مش بتتلمس.
DEFAULT_PREFIX = "/figma/branch-gallery/"
DEFAULT_GALLERY = [f"{DEFAULT_PREFIX}b{i}.jpg" for i in range(1, 9)]


def _is_default(item):
    return isinstance(item, str) and item.startswith(DEFAULT_PREFIX)


def clear(apps, schema_editor):
    Branch = apps.get_model("content", "Branch")
    for b in Branch.objects.all():
        gallery = list(b.gallery or [])
        kept = [g for g in gallery if not _is_default(g)]
        if kept != gallery:
            b.gallery = kept
            b.save(update_fields=["gallery"])


def restore(apps, schema_editor):
    # الرجوع: نرجّع الصور الافتراضية للفروع اللي معرضها فاضي بس (زي 0048)
    Branch = apps.get_model("content", "Branch")
    for b in Branch.objects.all():
        if not b.gallery:
            b.gallery = list(DEFAULT_GALLERY)
            b.save(update_fields=["gallery"])


class Migration(migrations.Migration):

    dependencies = [
        ("content", "0069_success_quote_optional"),
    ]

    operations = [
        migrations.RunPython(clear, restore),
    ]
