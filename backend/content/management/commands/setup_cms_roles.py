# -*- coding: utf-8 -*-
"""إنشاء مجموعات الصلاحيات الثلاث + مستخدم لكل إدارة (IT / خدمة العملاء / التسويق).

    python manage.py setup_cms_roles                 # ينشئ المجموعات والمستخدمين الناقصين فقط
    python manage.py setup_cms_roles --reset-passwords   # يولّد كلمات مرور جديدة للمستخدمين الثلاثة

آمن للتكرار: لا يغيّر كلمة مرور مستخدم موجود إلا مع --reset-passwords.
كلمات المرور الجديدة تُطبع مرة واحدة فقط — احفظها في مكان آمن وسلّمها لكل إدارة.
تفاصيل الصلاحيات في content/cms_roles.py.
"""
import secrets
import string

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand

from content.cms_roles import ROLE_CS, ROLE_IT, ROLE_MKT

USERS = [
    ("oboor.it", "فريق تقنية المعلومات", ROLE_IT),
    ("oboor.cs", "فريق خدمة العملاء", ROLE_CS),
    ("oboor.marketing", "فريق التسويق", ROLE_MKT),
]


def _password(n=16):
    alphabet = string.ascii_letters + string.digits + "@#%+=!"
    while True:
        pw = "".join(secrets.choice(alphabet) for _ in range(n))
        if any(c.isdigit() for c in pw) and any(c.isupper() for c in pw) and any(c.islower() for c in pw):
            return pw


class Command(BaseCommand):
    help = "Create CMS role groups (it / customer_service / marketing) and one user per role."

    def add_arguments(self, parser):
        parser.add_argument("--reset-passwords", action="store_true")

    def handle(self, *args, **opts):
        User = get_user_model()
        for g in (ROLE_IT, ROLE_CS, ROLE_MKT):
            Group.objects.get_or_create(name=g)
        for username, name, role in USERS:
            user, created = User.objects.get_or_create(username=username)
            user.first_name = name
            user.is_staff = True          # شرط الدخول للوحة
            user.is_superuser = False     # الصلاحيات من المجموعة فقط
            user.is_active = True
            pw = None
            if created or opts["reset_passwords"]:
                pw = _password()
                user.set_password(pw)
            user.save()
            user.groups.set([Group.objects.get(name=role)])
            state = "created" if created else "updated"
            self.stdout.write(f"{username}\t{role}\t{state}\t{pw or '(password unchanged)'}")
