"use client";

// المستخدمون والصلاحيات (فريق التقنية فقط) — حساب لكل موظف، مربوط بإيميل رسمي لاسترجاع كلمة المرور،
// وحسابات للفروع تشوف طلبات التسجيل الخاصة بفرعها بس.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import CustomSelect from "@/components/ui/Select";
import { cmsFetch } from "@/lib/cms/api";
import { useCmsLang } from "@/lib/cms/i18n";

type Row = {
  id: number; username: string; name: string; display_name: string; email: string;
  role: string | null; role_label: string; role_label_en: string; is_superuser: boolean;
  branch_id: number | null; branch_name: string; is_active: boolean; last_login: string | null;
};
type Payload = { users: Row[]; roles: { value: string; label: string; label_en: string }[]; branches: { id: number; name: string; name_en: string }[] };
type Form = { id?: number; name: string; username: string; email: string; role: string; branch_id: string; password: string; is_active: boolean; is_superuser?: boolean };

const ROLE_HELP: Record<string, [string, string]> = {
  it: ["صلاحية كاملة على كل الأقسام + إدارة المستخدمين والإعدادات.", "Full access to every section + users and settings."],
  customer_service: ["متابعة رسائل التواصل والشكاوى وطلبات التسجيل ونتائج التقييم: تغيير الحالة، الإسناد، الرد، الملاحظات (بدون حذف).", "Follow up contact messages, complaints, registrations and assessment results: status, assignment, replies, notes (no delete)."],
  marketing: ["إدارة محتوى الموقع (نصوص، صور، أخبار، برامج…) بدون بيانات العملاء.", "Manage site content (text, images, news, programs…) without customer data."],
  branch: ["يطّلع على طلبات التسجيل الخاصة بفرعه فقط ويتابعها.", "Sees and follows up only its own branch's registration requests."],
};
const ROLE_TONE: Record<string, string> = {
  it: "bg-[#0F6C73]/10 text-[#0F6C73]",
  customer_service: "bg-sky-50 text-sky-700",
  marketing: "bg-violet-50 text-violet-700",
  branch: "bg-amber-50 text-amber-700",
};

// كلمة مرور مبدئية سهلة القراءة (نفس صيغة الحسابات الحالية: oboor + 6 أرقام من 2–9)
function genPassword() {
  const digits = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => String(2 + (b % 8))).join("");
  return `oboor${digits}`;
}

export default function UsersPage() {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const t = (ar: string, e: string) => (en ? e : ar);
  const [data, setData] = useState<Payload | null>(null);
  const [err, setErr] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState("");
  const [shownPw, setShownPw] = useState<{ username: string; password: string } | null>(null);
  const [q, setQ] = useState("");

  const load = () => cmsFetch<Payload>("/cms/users/").then(setData).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data?.users || []).filter((u) => !term || `${u.display_name} ${u.username} ${u.email} ${u.branch_name}`.toLowerCase().includes(term));
  }, [data, q]);

  const openNew = () => { setFormErr(""); setForm({ name: "", username: "", email: "", role: "customer_service", branch_id: "", password: genPassword(), is_active: true }); };
  const openEdit = (u: Row) => { setFormErr(""); setForm({ id: u.id, name: u.name, username: u.username, email: u.email, role: u.role || "", branch_id: u.branch_id ? String(u.branch_id) : "", password: "", is_active: u.is_active, is_superuser: u.is_superuser }); };

  async function save() {
    if (!form) return;
    setSaving(true); setFormErr("");
    const body: Record<string, unknown> = { name: form.name, email: form.email, role: form.role, branch_id: form.branch_id ? Number(form.branch_id) : null };
    if (form.password) body.password = form.password;
    try {
      if (form.id) {
        body.is_active = form.is_active;
        await cmsFetch(`/cms/users/${form.id}/`, { method: "PATCH", body: JSON.stringify(body) });
      } else {
        body.username = form.username;
        await cmsFetch("/cms/users/", { method: "POST", body: JSON.stringify(body) });
      }
      if (form.password) setShownPw({ username: form.username, password: form.password });
      setForm(null);
      load();
    } catch (e) {
      setFormErr(e instanceof Error ? e.message : t("تعذّر الحفظ.", "Could not save."));
    } finally {
      setSaving(false);
    }
  }

  const roleOpts = (data?.roles || []).map((r) => ({ value: r.value, label: en ? r.label_en : r.label }));
  const branchOpts = (data?.branches || []).map((b) => ({ value: String(b.id), label: en ? b.name_en || b.name : b.name }));
  const input = "w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-[#1FA6A8] focus:ring-2 focus:ring-[#1FA6A8]/20";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/cms" className="text-xs font-semibold text-[#0F6C73] hover:text-[#1FA6A8]">{t("← لوحة التحكّم", "← Dashboard")}</Link>
          <h1 className="mt-1 text-2xl font-extrabold text-ink">{t("المستخدمون والصلاحيات", "Users & Permissions")}</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-soft">{t("حساب خاص لكل موظف — يظهر اسمه على كل رد أو إجراء على الطلبات. كل حساب مرتبط ببريد إلكتروني رسمي ليتمكّن صاحبه من استرجاع كلمة المرور بنفسه عبر «نسيت كلمة المرور».", "A personal account for every employee — every reply or action shows their name. Each account is linked to an official email so they can recover their password via “Forgot password”.")}</p>
        </div>
        <button onClick={openNew} className="inline-flex items-center gap-1.5 rounded-xl bg-[#1FA6A8] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#0F6C73]">+ {t("إضافة مستخدم", "Add user")}</button>
      </div>

      {shownPw && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 ring-1 ring-emerald-200">
          <span>{t("تم الحفظ. بلّغ الموظف ببيانات دخوله (تظهر مرة واحدة):", "Saved. Share these sign-in details with the employee (shown once):")} <b dir="ltr">{shownPw.username}</b> · <b dir="ltr" className="font-mono">{shownPw.password}</b></span>
          <button onClick={() => setShownPw(null)} className="rounded-lg bg-white px-3 py-1 text-xs font-bold ring-1 ring-emerald-200">{t("تم", "Done")}</button>
        </div>
      )}
      {err && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{err}</p>}

      {/* شرح الأدوار */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(data?.roles || []).map((r) => (
          <div key={r.value} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-line">
            <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-bold ${ROLE_TONE[r.value] || ""}`}>{en ? r.label_en : r.label}</span>
            <p className="mt-2 text-xs leading-6 text-ink-soft">{(ROLE_HELP[r.value] || ["", ""])[en ? 1 : 0]}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-line bg-white shadow-sm">
        <div className="border-b border-line p-3">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("ابحث بالاسم أو الإيميل أو الفرع…", "Search by name, email or branch…")} className={`${input} bg-surface/60`} />
        </div>
        {!data ? <p className="p-6 text-center text-sm text-ink-soft">{t("جارٍ التحميل…", "Loading…")}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface text-xs text-ink-soft">
                <tr>
                  <th className="px-4 py-3 text-start font-bold">{t("الموظف", "Employee")}</th>
                  <th className="px-4 py-3 text-start font-bold">{t("الإيميل الرسمي", "Official email")}</th>
                  <th className="px-4 py-3 text-center font-bold">{t("الدور", "Role")}</th>
                  <th className="px-4 py-3 text-center font-bold">{t("الحالة", "Status")}</th>
                  <th className="px-4 py-3 text-center font-bold">{t("آخر دخول", "Last sign-in")}</th>
                  <th className="px-4 py-3 text-center font-bold">{t("تعديل", "Edit")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id} className={`border-t border-line ${u.is_active ? "" : "opacity-60"}`}>
                    <td className="px-4 py-3">
                      <p className="font-bold text-ink">{u.display_name}</p>
                      <p dir="ltr" className="text-end text-xs text-ink-soft rtl:text-start">{u.username}</p>
                    </td>
                    <td className="px-4 py-3">{u.email ? <span dir="ltr" className="text-xs">{u.email}</span> : <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">{t("بدون إيميل — لا يمكن استرجاع كلمة المرور", "No email — password can't be recovered")}</span>}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-bold ${ROLE_TONE[u.role || ""] || "bg-slate-100 text-slate-600"}`}>{en ? u.role_label_en : u.role_label}</span>
                      {u.branch_name && <p className="mt-1 text-[11px] text-ink-soft">{u.branch_name}</p>}
                    </td>
                    <td className="px-4 py-3 text-center">{u.is_active ? <span className="text-xs font-bold text-emerald-700">{t("فعّال", "Active")}</span> : <span className="text-xs font-bold text-slate-500">{t("موقوف", "Disabled")}</span>}</td>
                    <td className="px-4 py-3 text-center text-xs text-ink-soft">{u.last_login ? new Date(u.last_login).toLocaleDateString(en ? "en-GB" : "ar-EG") : "—"}</td>
                    <td className="px-4 py-3 text-center"><button onClick={() => openEdit(u)} className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold text-[#0F6C73] hover:bg-surface">{t("تعديل", "Edit")}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* نافذة إضافة/تعديل */}
      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setForm(null)}>
          <div className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-extrabold text-ink">{form.id ? t("تعديل مستخدم", "Edit user") : t("إضافة مستخدم", "Add user")}</h2>
            <div className="mt-4 grid gap-3">
              <label className="block"><span className="mb-1 block text-xs font-bold text-ink-soft">{t("اسم الموظف (يظهر في سجل المتابعة)", "Employee name (shown in the activity log)")}</span>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={input} placeholder={t("مثال: منى أحمد", "e.g. Mona Ahmed")} /></label>
              <label className="block"><span className="mb-1 block text-xs font-bold text-ink-soft">{t("اسم المستخدم (للدخول — بالإنجليزي)", "Username (for sign-in — English)")}</span>
                <input dir="ltr" value={form.username} disabled={!!form.id} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, "") })} className={`${input} disabled:bg-surface disabled:text-ink-soft`} placeholder="cs.mona" /></label>
              <label className="block"><span className="mb-1 block text-xs font-bold text-ink-soft">{t("الإيميل الرسمي (لاسترجاع كلمة المرور)", "Official email (for password recovery)")}</span>
                <input dir="ltr" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={input} placeholder="name@hdc.com.sa" /></label>
              <label className="block"><span className="mb-1 block text-xs font-bold text-ink-soft">{t("الدور", "Role")}</span>
                {form.is_superuser ? <p className="text-sm font-bold text-ink">{t("المدير العام — صلاحية كاملة دائمًا", "Super admin — always full access")}</p>
                  : <CustomSelect value={form.role} onChange={(v) => setForm({ ...form, role: v })} options={roleOpts} placeholder={t("اختر الدور", "Choose role")} />}
                {form.role && !form.is_superuser && <p className="mt-1 text-[11px] text-ink-soft">{(ROLE_HELP[form.role] || ["", ""])[en ? 1 : 0]}</p>}
              </label>
              {form.role === "branch" && !form.is_superuser && (
                <label className="block"><span className="mb-1 block text-xs font-bold text-ink-soft">{t("الفرع", "Branch")}</span>
                  <CustomSelect value={form.branch_id} onChange={(v) => setForm({ ...form, branch_id: v })} options={branchOpts} placeholder={t("اختر الفرع", "Choose branch")} /></label>
              )}
              <label className="block"><span className="mb-1 block text-xs font-bold text-ink-soft">{form.id ? t("كلمة مرور جديدة (اتركها فارغة إن لم ترغب في تغييرها)", "New password (leave empty to keep)") : t("كلمة المرور المبدئية", "Initial password")}</span>
                <div className="flex gap-2">
                  <input dir="ltr" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={`${input} font-mono`} />
                  <button type="button" onClick={() => setForm({ ...form, password: genPassword() })} className="shrink-0 rounded-xl border border-line px-3 text-xs font-bold text-[#0F6C73] hover:bg-surface">{t("توليد", "Generate")}</button>
                </div>
              </label>
              {form.id && (
                <label className="flex items-center gap-2 text-sm font-bold text-ink">
                  <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="h-4 w-4 accent-[#1FA6A8]" />
                  {t("الحساب فعّال (إلغاء التحديد يوقف دخوله فورًا)", "Account active (unchecking signs them out immediately)")}
                </label>
              )}
            </div>
            {formErr && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">{formErr}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setForm(null)} className="rounded-xl border border-line px-4 py-2 text-sm font-bold text-ink-soft hover:bg-surface">{t("إلغاء", "Cancel")}</button>
              <button onClick={save} disabled={saving} className="rounded-xl bg-[#1FA6A8] px-5 py-2 text-sm font-bold text-white hover:bg-[#0F6C73] disabled:opacity-50">{saving ? "…" : t("حفظ", "Save")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
