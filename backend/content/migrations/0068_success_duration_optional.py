# -*- coding: utf-8 -*-
# قصص «أبطال عبور»: مدة العلاج اختيارية (قصص العميل الحقيقية مش دايمًا فيها مدة)
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("content", "0067_news_section_awareness_library"),
    ]

    operations = [
        migrations.AlterField(
            model_name="successstory",
            name="duration_label_ar",
            field=models.CharField(blank=True, max_length=300, verbose_name="شارة المدة (عربي)"),
        ),
        migrations.AlterField(
            model_name="successstory",
            name="meta_duration_ar",
            field=models.CharField(blank=True, max_length=300, verbose_name="مدة العلاج (عربي)"),
        ),
    ]
