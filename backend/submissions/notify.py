"""تنبيه بالإيميل بكل طلب جديد (للإيميل الرسمي لفريق التقنية/خدمة العملاء).

يُضبط من لوحة التحكم: «حسابي ← إعدادات البريد ← إيميلات التنبيه». لو مش مضبوط ⇒ لا شيء.
الإرسال في thread منفصل عشان ما يأخّرش رد النموذج على الزائر، وأي فشل بيتجاهل بهدوء.
"""
import logging
import threading

from django.conf import settings

log = logging.getLogger(__name__)

TITLES = {
    "contact": "رسالة تواصل جديدة",
    "complaint": "شكوى جديدة",
    "admission": "طلب تسجيل جديد",
}
PATHS = {"contact": "contact", "complaint": "complaint", "admission": "admission"}


def _send(subject, body, recipients):
    from django.core.mail import EmailMessage
    from content.m_email import EmailSettings
    try:
        cfg = EmailSettings.load()
        EmailMessage(subject, body, cfg.sender, recipients, connection=cfg.build_connection()).send(fail_silently=False)
    except Exception as e:  # التنبيه ثانوي — ما يكسرش استلام الطلب
        log.warning("notify failed: %s", e)


def notify_new(kind, obj):
    try:
        from content.m_email import EmailSettings
        cfg = EmailSettings.load()
        recipients = cfg.notify_list()
        if not (cfg.is_ready() and recipients):
            return
        title = TITLES.get(kind, "طلب جديد")
        who = getattr(obj, "name", "") or getattr(obj, "parent_name", "")
        base = getattr(settings, "FRONTEND_URL", "").rstrip("/")
        body = (
            f"{title} على موقع عبور.\n\n"
            f"الرقم المرجعي: {obj.ref}\n"
            f"الاسم: {who}\n"
            f"الفرع: {getattr(obj, 'branch', '') or '-'}\n\n"
            f"لمتابعته افتح لوحة التحكم: {base}/cms/submissions/{PATHS.get(kind, kind)}\n"
        )
        # بيانات العميل الحساسة (الجوال/نص الرسالة) لا تُرسل بالإيميل — تُعرض داخل اللوحة فقط
        if getattr(settings, "TESTING_NO_THREADS", False):
            _send(f"{title} — {obj.ref}", body, recipients)
        else:
            threading.Thread(target=_send, args=(f"{title} — {obj.ref}", body, recipients), daemon=True).start()
    except Exception as e:
        log.warning("notify skipped: %s", e)
