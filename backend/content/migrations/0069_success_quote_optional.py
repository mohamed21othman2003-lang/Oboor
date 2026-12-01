# -*- coding: utf-8 -*-
# قصص «أبطال عبور»: تعليق ولي الأمر اختياري (بعض قصص العميل لسه من غير تعليق)
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("content", "0068_success_duration_optional"),
    ]

    operations = [
        migrations.AlterField(
            model_name="successstory",
            name="quote_ar",
            field=models.TextField(blank=True, verbose_name="الاقتباس (عربي)"),
        ),
    ]
