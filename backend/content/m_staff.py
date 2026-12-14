from django.conf import settings
from django.db import models


class StaffProfile(models.Model):
    """بيانات إضافية لمستخدم لوحة التحكم — أهمّها الفرع لحسابات الفروع.

    حساب الفرع (مجموعة «branch») يشوف طلبات التسجيل الخاصة بفرعه بس.
    """
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="staff_profile")
    branch = models.ForeignKey("content.Branch", verbose_name="الفرع", null=True, blank=True,
                               on_delete=models.SET_NULL, related_name="staff")

    class Meta:
        verbose_name = "بيانات موظف"
        verbose_name_plural = "بيانات الموظفين"

    def __str__(self):
        return f"{self.user} — {self.branch or '-'}"
