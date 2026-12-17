"""اختبارات نظام المتابعة (ملاحظات خدمة العملاء — ديسمبر 2026)."""
from django.contrib.auth.models import Group, User
from django.test import TestCase
from rest_framework.test import APIClient

from content.m_branches import Branch
from content.m_staff import StaffProfile
from submissions.models import AdmissionRequest, AssessmentResult, Complaint, ContactMessage, RequestActivity


def _user(username, role=None, branch=None, superuser=False, name=""):
    u = User.objects.create_user(username, f"{username}@example.com", "Str0ng-pass-123", is_staff=True,
                                 is_superuser=superuser, first_name=name or username)
    if role:
        u.groups.add(Group.objects.get_or_create(name=role)[0])
    if branch:
        StaffProfile.objects.create(user=u, branch=branch)
    return u


def _client(u):
    c = APIClient()
    c.force_authenticate(u)
    return c


class PublicFormsTests(TestCase):
    def setUp(self):
        self.c = APIClient()

    def test_contact_gets_ref(self):
        r = self.c.post("/api/contact/", {"name": "أحمد", "phone": "0500000000", "branch": "فرع أ", "type": "خدمة", "message": "استفسار"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertTrue(r.data["ref"].startswith("MSG-"))
        self.assertEqual(ContactMessage.objects.get().status, "new")

    def test_complaint_type_goes_to_complaints(self):
        r = self.c.post("/api/contact/", {"name": "سارة", "phone": "0500000001", "branch": "فرع أ", "type": "حماية المستفيد", "message": "شكوى"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["section"], "complaint")
        self.assertTrue(r.data["ref"].startswith("CMP-"))
        self.assertEqual(Complaint.objects.count(), 1)
        self.assertEqual(ContactMessage.objects.count(), 0)
        # التكرار مرفوض في الشكاوى أيضًا
        r2 = self.c.post("/api/contact/", {"name": "سارة", "phone": "0500000001", "branch": "فرع أ", "type": "حماية المستفيد", "message": "شكوى"}, format="json")
        self.assertEqual(r2.status_code, 409)

    def test_arabic_digit_phone_is_normalized(self):
        r = self.c.post("/api/contact/", {"name": "نورة", "phone": "٠٥٠٠ ١٢٣ ٤٥٦", "branch": "فرع أ", "type": "خدمة", "message": "س"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(ContactMessage.objects.get().phone, "0500123456")

    def test_admission_new_fields(self):
        base = {"child_name": "ليان", "parent_name": "أبو ليان", "phone": "0500000002", "branch": "فرع أ",
                "heard_from": "إنستغرام", "service": "برنامج منطلق", "beneficiary_no": "B-77"}
        r = self.c.post("/api/admission/", {**base, "national_id": "123"}, format="json")
        self.assertEqual(r.status_code, 400)  # الهوية 10 أرقام
        r = self.c.post("/api/admission/", {**base, "national_id": "1012345678"}, format="json")
        self.assertEqual(r.status_code, 201)
        a = AdmissionRequest.objects.get()
        self.assertEqual((a.national_id, a.heard_from, a.service, a.beneficiary_no), ("1012345678", "إنستغرام", "برنامج منطلق", "B-77"))
        self.assertTrue(r.data["ref"].startswith("REG-"))

    def test_assessment_share_flag(self):
        r = self.c.post("/api/assessment/", {"assessment": "تقييم", "parent_name": "أم خالد", "phone": "0500000003", "branch": "فرع أ", "score": 5, "level": "medium"}, format="json")
        self.assertEqual(r.status_code, 201)
        token = r.data["share_token"]
        self.assertEqual(len(token), 32)
        self.assertEqual(self.c.post("/api/assessment/shared/", {"token": "x" * 32}, format="json").status_code, 404)
        r = self.c.post("/api/assessment/shared/", {"token": token, "target": "branch"}, format="json")
        self.assertTrue(r.data["first"])
        r = self.c.post("/api/assessment/shared/", {"token": token}, format="json")
        self.assertFalse(r.data["first"])  # المرة الثانية ما تتسجّلش تاني
        a = AssessmentResult.objects.get()
        self.assertIsNotNone(a.shared_at)
        self.assertEqual(RequestActivity.objects.filter(kind="assessment", action="shared").count(), 1)

    def test_repeated_assessment_returns_original_ref_and_token(self):
        body = {"assessment": "تقييم", "parent_name": "أم سلمى", "phone": "0500000013", "branch": "فرع أ", "score": 4, "level": "low"}
        first = self.c.post("/api/assessment/", body, format="json")
        again = self.c.post("/api/assessment/", body, format="json")
        self.assertEqual(again.status_code, 409)  # لا تُخزَّن نسخة ثانية
        self.assertEqual(again.data["ref"], first.data["ref"])
        self.assertEqual(again.data["share_token"], first.data["share_token"])
        self.assertEqual(AssessmentResult.objects.filter(phone="0500000013").count(), 1)
        # التكرار في الرسائل لا يكشف أي بيانات إضافية
        m = {"name": "س", "phone": "0500000014", "type": "خدمة", "message": "x"}
        self.c.post("/api/contact/", m, format="json")
        dup = self.c.post("/api/contact/", m, format="json")
        self.assertEqual(dup.status_code, 409)
        self.assertNotIn("ref", dup.data)


class TicketTests(TestCase):
    def setUp(self):
        self.b1 = Branch.objects.create(slug="b1", name_ar="مركز  فرع عبور الروضة", name_en="Rawdah", city_ar="الرياض")
        self.b2 = Branch.objects.create(slug="b2", name_ar="فرع جدة", name_en="Jeddah", city_ar="جدة")
        self.it = _user("it1", "it", name="مدير التقنية")
        self.cs = _user("cs1", "customer_service", name="منى")
        self.cs2 = _user("cs2", "customer_service", name="خالد")
        self.mkt = _user("mk1", "marketing")
        self.br1 = _user("br1", "branch", branch=self.b1, name="الروضة")
        self.msg = ContactMessage.objects.create(name="عميل", phone="0500000000", email="", branch="x", type="خدمة", message="m")
        self.adm1 = AdmissionRequest.objects.create(child_name="ط1", parent_name="و1", phone="1", branch="مركز فرع عبور الروضة")
        self.adm2 = AdmissionRequest.objects.create(child_name="ط2", parent_name="و2", phone="2", branch="فرع جدة")

    def test_cs_can_follow_up_and_actions_are_named(self):
        c = _client(self.cs)
        url = f"/api/cms/tickets/contact/{self.msg.pk}/"
        r = c.get(url)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["ref"], f"MSG-{self.msg.pk:05d}")
        self.assertIn(self.cs2.pk, [s["id"] for s in r.data["staff"]])
        self.assertNotIn(self.mkt.pk, [s["id"] for s in r.data["staff"]])
        self.assertEqual(c.post(url, {"action": "assign", "value": self.cs2.pk}, format="json").data["assigned_name"], "خالد")
        r = c.post(url, {"action": "reply", "channel": "whatsapp", "text": "تم التواصل وحل المشكلة"}, format="json")
        self.assertEqual(r.data["status"], "in_progress")  # أول رد ⇒ قيد المعالجة
        r = c.post(url, {"action": "status", "value": "closed"}, format="json")
        self.assertEqual(r.data["status"], "closed")
        self.assertIsNotNone(r.data["closed_at"])
        names = {a["user_name"] for a in r.data["activities"]}
        self.assertEqual(names, {"منى"})
        self.assertEqual([a["action"] for a in r.data["activities"]], ["assign", "reply", "status"])
        # إعادة الفتح تمسح تاريخ الإغلاق
        r = c.post(url, {"action": "status", "value": "in_progress"}, format="json")
        self.assertIsNone(r.data["closed_at"])
        # خدمة العملاء ما تقدرش تحذف
        self.assertEqual(c.delete(f"/api/cms/collections/contact/{self.msg.pk}/").status_code, 403)

    def test_archive_instead_of_delete(self):
        c = _client(self.cs)
        url = f"/api/cms/tickets/contact/{self.msg.pk}/"
        r = c.post(url, {"action": "note", "text": "داخلي"}, format="json")
        self.assertEqual(r.data["activities"][-1]["user_role"], "customer_service")
        r = c.post(url, {"action": "archive"}, format="json")
        self.assertIsNotNone(r.data["archived_at"])
        self.assertTrue(ContactMessage.objects.filter(pk=self.msg.pk).exists())  # الأرشفة لا تحذف
        # المؤرشف لا يُحسب ضمن «جديد» في عدّادات اللوحة
        dash = _client(self.it).get("/api/cms/stats/").data
        row = next(x for x in dash["submissions"] if x["key"] == "contact")
        self.assertEqual((row["count"], row["new"]), (1, 0))
        r = c.post(url, {"action": "unarchive"}, format="json")
        self.assertIsNone(r.data["archived_at"])
        self.assertEqual([a["action"] for a in r.data["activities"]], ["note", "archive", "unarchive"])
        self.assertEqual(_client(self.mkt).post(url, {"action": "archive"}, format="json").status_code, 403)

    def test_email_reply_without_email_is_refused(self):
        r = _client(self.cs).post(f"/api/cms/tickets/contact/{self.msg.pk}/", {"action": "reply", "channel": "email", "text": "رد"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(RequestActivity.objects.count(), 0)

    def test_complaint_category(self):
        comp = Complaint.objects.create(name="ع", phone="1", branch="x", message="m")
        c = _client(self.cs)
        url = f"/api/cms/tickets/complaint/{comp.pk}/"
        self.assertEqual(c.post(url, {"action": "category", "value": "staff"}, format="json").data["category"], "staff")
        self.assertEqual(c.post(url, {"action": "category", "value": "zzz"}, format="json").status_code, 400)
        self.assertEqual(c.post(f"/api/cms/tickets/contact/{self.msg.pk}/", {"action": "category", "value": "staff"}, format="json").status_code, 400)

    def test_marketing_cannot_follow_up(self):
        self.assertEqual(_client(self.mkt).get(f"/api/cms/tickets/contact/{self.msg.pk}/").status_code, 403)

    def test_branch_account_sees_only_its_branch(self):
        c = _client(self.br1)
        r = c.get("/api/cms/collections/admission/")
        self.assertEqual([i["id"] for i in r.data["items"]], [self.adm1.pk])  # مسافات زيادة في الاسم ما تأثّرش
        self.assertEqual(c.get(f"/api/cms/collections/admission/{self.adm2.pk}/").status_code, 404)
        self.assertEqual(c.get(f"/api/cms/tickets/admission/{self.adm2.pk}/").status_code, 404)
        self.assertEqual(c.get(f"/api/cms/tickets/admission/{self.adm1.pk}/").status_code, 200)
        self.assertEqual(c.get("/api/cms/collections/contact/").status_code, 403)
        self.assertEqual(c.get(f"/api/cms/tickets/contact/{self.msg.pk}/").status_code, 403)
        # الإسناد لزملاء الفرع بس
        r = c.post(f"/api/cms/tickets/admission/{self.adm1.pk}/", {"action": "assign", "value": self.cs.pk}, format="json")
        self.assertEqual(r.status_code, 400)
        stats = c.get("/api/cms/stats/").data
        self.assertEqual([s["key"] for s in stats["submissions"]], ["admission"])
        self.assertEqual(stats["submissions"][0]["count"], 1)

    def test_cs_sees_branch_staff_for_admission_of_that_branch(self):
        ids = [s["id"] for s in _client(self.cs).get(f"/api/cms/tickets/admission/{self.adm1.pk}/").data["staff"]]
        self.assertIn(self.br1.pk, ids)
        ids = [s["id"] for s in _client(self.cs).get(f"/api/cms/tickets/admission/{self.adm2.pk}/").data["staff"]]
        self.assertNotIn(self.br1.pk, ids)


class UsersApiTests(TestCase):
    def setUp(self):
        self.it = _user("it1", "it")
        self.cs = _user("cs1", "customer_service")
        self.b = Branch.objects.create(slug="b1", name_ar="فرع الروضة", city_ar="الرياض")

    def test_only_it(self):
        self.assertEqual(_client(self.cs).get("/api/cms/users/").status_code, 403)

    def test_create_and_edit(self):
        c = _client(self.it)
        r = c.post("/api/cms/users/", {"username": "cs.mona", "name": "منى", "email": "cs@hdc.com.sa", "role": "customer_service", "password": "Oboor-2026-x"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["role"], "customer_service")
        # إيميل مكرّر مرفوض
        r2 = c.post("/api/cms/users/", {"username": "x2", "name": "x", "email": "CS@hdc.com.sa", "role": "it", "password": "Oboor-2026-x"}, format="json")
        self.assertEqual(r2.status_code, 400)
        # حساب فرع لازم فرع
        r3 = c.post("/api/cms/users/", {"username": "br.rawdah", "name": "الروضة", "email": "r@hdc.edu.sa", "role": "branch", "password": "Oboor-2026-x"}, format="json")
        self.assertEqual(r3.status_code, 400)
        r3 = c.post("/api/cms/users/", {"username": "br.rawdah", "name": "الروضة", "email": "r@hdc.edu.sa", "role": "branch", "branch_id": self.b.pk, "password": "Oboor-2026-x"}, format="json")
        self.assertEqual((r3.data["role"], r3.data["branch_id"]), ("branch", self.b.pk))
        uid = r.data["id"]
        r = c.patch(f"/api/cms/users/{uid}/", {"role": "marketing", "is_active": False}, format="json")
        self.assertEqual((r.data["role"], r.data["is_active"]), ("marketing", False))
        u = User.objects.get(pk=uid)
        self.assertEqual(list(u.groups.values_list("name", flat=True)), ["marketing"])
        # لا يوقف نفسه
        self.assertEqual(c.patch(f"/api/cms/users/{self.it.pk}/", {"is_active": False}, format="json").status_code, 400)


class NotifyEmailTests(TestCase):
    """تنبيه الإيميل: رقم مرجعي + نوع الرسالة + رابط يفتح الطلب نفسه — دون الجوال أو نص الشكوى."""

    def test_complaint_alert_has_type_and_direct_link_without_private_data(self):
        from unittest import mock

        from django.core import mail
        from django.test import override_settings

        from content.m_email import EmailSettings

        cfg = EmailSettings.load()
        cfg.enabled, cfg.host, cfg.username, cfg.password = True, "smtp.example.com", "info@example.com", "x"
        cfg.notify_emails = "cs@example.com"
        cfg.save()
        locmem = mail.get_connection("django.core.mail.backends.locmem.EmailBackend")
        with override_settings(TESTING_NO_THREADS=True, FRONTEND_URL="https://site.test"), \
                mock.patch.object(EmailSettings, "build_connection", return_value=locmem):
            r = APIClient().post("/api/contact/", {"name": "سارة", "phone": "0500000009", "branch": "فرع أ",
                                                    "type": "حماية المستفيد", "message": "نص سري للشكوى"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(len(mail.outbox), 1)
        body = mail.outbox[0].body
        ref = r.data["ref"]
        self.assertIn(f"https://site.test/cms/submissions/complaint?ref={ref}", body)
        self.assertIn("نوع الرسالة: حماية المستفيد", body)
        self.assertNotIn("التصنيف", body)  # لم تُصنَّف بعد
        self.assertNotIn("نص سري", body)
        self.assertNotIn("0500000009", body)
