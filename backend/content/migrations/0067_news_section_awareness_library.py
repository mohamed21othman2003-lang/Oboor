# تسمية قسم «articles» في لوحة التحكم: «المكتبة التوعوية» (نفس اسمه على الموقع).
# تغيير تسمية فقط — القيمة المخزّنة ("articles") لا تتغير، فلا تعديل على البيانات.
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("content", "0066_seed_admission_hero"),
    ]

    operations = [
        migrations.AlterField(
            model_name="newsarticle",
            name="section",
            field=models.CharField(
                "القسم",
                max_length=20,
                choices=[
                    ("workshops", "الورش التدريبية"),
                    ("center", "أخبار المراكز"),
                    ("events", "الفعاليات"),
                    ("articles", "المكتبة التوعوية"),
                ],
            ),
        ),
    ]
