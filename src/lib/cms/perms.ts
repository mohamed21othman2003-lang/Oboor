"use client";

// صلاحيات لوحة الـCMS حسب الإدارة (IT / خدمة العملاء / التسويق).
// السيرفر هو اللي بيمنع فعليًا (backend/content/cms_roles.py) — هنا بنخفي من الواجهة اللي مش مسموح بس.
import { useEffect, useState } from "react";
import type { CmsUser } from "@/lib/cms/api";

const KEY = "oboor_cms_user";
const EVT = "oboor-cms-user";

export function getStoredUser(): CmsUser | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as CmsUser) : null;
  } catch {
    return null;
  }
}

export function storeUser(u: CmsUser) {
  try {
    localStorage.setItem(KEY, JSON.stringify(u));
  } catch {}
  window.dispatchEvent(new Event(EVT));
}

export function useCmsUser(): CmsUser | null {
  const [u, setU] = useState<CmsUser | null>(null);
  useEffect(() => {
    const sync = () => setU(getStoredUser());
    sync();
    window.addEventListener(EVT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return u;
}

// جلسة قديمة (قبل الصلاحيات) مفيهاش perms ⇒ نسمح لحد ما /cms/me يرجع البيانات الجديدة
export function canView(u: CmsUser | null, type: string): boolean {
  if (!u?.perms) return true;
  return u.perms.view.includes(type);
}
export function canEdit(u: CmsUser | null, type: string): boolean {
  if (!u?.perms) return true;
  return u.perms.edit.includes(type);
}
export function canDelete(u: CmsUser | null, type: string): boolean {
  if (!u?.perms) return true;
  return u.perms.delete.includes(type);
}

// هل الصفحة دي مسموحة للمستخدم؟ (بتتستخدم لفلترة القائمة الجانبية ولحماية الصفحات)
export function canOpen(u: CmsUser | null, href: string): boolean {
  if (!u?.perms) return true;
  const [path, query = ""] = href.split("?");
  const p = u.perms;
  if (path === "/cms" || path.startsWith("/cms/account") || path.startsWith("/cms/guide")) return true;
  if (path.startsWith("/cms/analytics")) return p.analytics;
  if (path.startsWith("/cms/settings")) return p.settings;
  if (path.startsWith("/cms/users")) return !!p.users;
  let m = path.match(/^\/cms\/submissions\/([^/]+)/);
  if (m) return p.view.includes(m[1]);
  m = path.match(/^\/cms\/content\/([^/]+)/);
  if (m) return p.view.includes(m[1]);
  if (path.startsWith("/cms/home") || path.startsWith("/cms/contact")) return p.view.includes("sections");
  if (path.startsWith("/cms/assessment")) return p.view.includes("assessment-cards");
  void query;
  return true;
}
