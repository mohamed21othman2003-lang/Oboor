"use client";

// المستخدمون والصلاحيات (فريق التقنية فقط) — حساب لكل موظف، مربوط بإيميل رسمي لاسترجاع كلمة المرور،
// وحسابات للفروع تشوف طلبات التسجيل الخاصة بفرعها بس.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import CustomSelect from "@/components/ui/Select";
import { cmsFetch } from "@/lib/cms/api";
import { useCmsLang } from "@/lib/cms/i18n";
import { useCmsUser } from "@/lib/cms/perms";

type Row = {
  id: number; username: string; name: string; display_name: string; email: string;
  role: string | null; role_label: string; role_label_en: string; is_superuser: boolean;
  branch_id: number | null; branch_name: string; is_active: boolean; last_login: string | null;
};
type Payload = {
  users: Row[];
  roles: { value: string; label: string; label_en: string }[];
  branches: { id: number; name: string; name_en: string; region?: string; region_en?: string; city?: string; city_en?: string }[];
};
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

// نسخ للحافظة، مع بديل للمتصفحات التي لا تتيح navigator.clipboard
async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* نجرّب البديل */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy");
    ta.remove(); return ok;
  } catch { return false; }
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
  const [copied, setCopied] = useState(false);
  const me = useCmsUser();
  const [delOpen, setDelOpen] = useState(false);
  const [delConfirm, setDelConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deletedName, setDeletedName] = useState("");
  const [q, setQ] = useState("");

  const load = () => cmsFetch<Payload>("/cms/users/").then(setData).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  const isOpen = !!form;
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      // Esc والقائمة المنسدلة مفتوحة يغلق القائمة فقط؛ وإلا يغلق النافذة
      if (e.key === "Escape" && !document.querySelector("[data-select-pop]")) setForm(null);
    };
    window.addEventListener("keydown", onKey); // window (لا document): ليتمكّن Esc داخل القائمة من إيقاف انتشاره قبل الوصول هنا
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [isOpen]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data?.users || []).filter((u) => !term || `${u.display_name} ${u.username} ${u.email} ${u.branch_name}`.toLowerCase().includes(term));
  }, [data, q]);

  const resetDel = () => { setDelOpen(false); setDelConfirm(""); };
  const openNew = () => { setFormErr(""); resetDel(); setForm({ name: "", username: "", email: "", role: "customer_service", branch_id: "", password: genPassword(), is_active: true }); };
  const openEdit = (u: Row) => { setFormErr(""); resetDel(); setForm({ id: u.id, name: u.name, username: u.username, email: u.email, role: u.role || "", branch_id: u.branch_id ? String(u.branch_id) : "", password: "", is_active: u.is_active, is_superuser: u.is_superuser }); };

  async function removeUser() {
    if (!form?.id) return;
    setDeleting(true); setFormErr("");
    try {
      await cmsFetch(`/cms/users/${form.id}/`, { method: "DELETE" });
      setDeletedName(form.name || form.username);
      setShownPw(null);
      setForm(null);
      resetDel();
      load();
    } catch (e) {
      setFormErr(e instanceof Error ? e.message : t("تعذّر حذف الحساب.", "Could not delete the account."));
    } finally {
      setDeleting(false);
    }
  }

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
      // يُعرض اسم المستخدم كما يُحفظ فعلياً (الخادم يزيل المسافات ويحوّله لحروف صغيرة)
      if (form.password) { setCopied(false); setShownPw({ username: form.username.trim().toLowerCase(), password: form.password }); }
      setForm(null);
      load();
    } catch (e) {
      setFormErr(e instanceof Error ? e.message : t("تعذّر الحفظ.", "Could not save."));
    } finally {
      setSaving(false);
    }
  }

  const branchOpts = useMemo(() => {
    const list = (data?.branches || []).map((b) => {
      const group = (en ? b.region_en || b.region : b.region) || (en ? b.city_en || b.city : b.city) || "";
      const city = en ? b.city_en || b.city : b.city;
      const label = en ? b.name_en || b.name : b.name;
      // المدينة تظهر تحت الاسم فقط إذا لم تكن جزءًا منه، وتبقى قابلة للبحث دائمًا
      const showCity = city && city !== group && !label.includes(city);
      return { value: String(b.id), label, group: group || undefined, hint: showCity ? city : undefined, keywords: [city, b.name, b.name_en].filter(Boolean).join(" ") };
    });
    const order = new Map<string, number>();
    list.forEach((o) => { if (!order.has(o.group || "")) order.set(o.group || "", order.size); });
    return list.sort((x, y) => (order.get(x.group || "") ?? 0) - (order.get(y.group || "") ?? 0));
  }, [data, en]);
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

      {deletedName && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-700 ring-1 ring-slate-200">
          <span>{t("تم حذف الحساب نهائيًا:", "The account was permanently deleted:")} <b>{deletedName}</b></span>
          <button onClick={() => setDeletedName("")} className="rounded-lg bg-white px-3 py-1 text-xs font-bold ring-1 ring-slate-200">{t("تم", "Done")}</button>
        </div>
      )}
      {shownPw && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 ring-1 ring-emerald-200">
          <span>{t("تم الحفظ. بلّغ الموظف ببيانات دخوله (تظهر مرة واحدة):", "Saved. Share these sign-in details with the employee (shown once):")} <b dir="ltr">{shownPw.username}</b> · <b dir="ltr" className="font-mono">{shownPw.password}</b></span>
          <div className="flex items-center gap-2">
            <button
              onClick={async () => { if (await copyText(shownPw.password)) { setCopied(true); setTimeout(() => setCopied(false), 2000); } }}
              className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
            >{copied ? t("تم النسخ ✓", "Copied ✓") : t("نسخ كلمة المرور", "Copy password")}</button>
            <button onClick={() => setShownPw(null)} className="rounded-lg bg-white px-3 py-1 text-xs font-bold ring-1 ring-emerald-200">{t("تم", "Done")}</button>
          </div>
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
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B2E33]/45 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={() => setForm(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-form-title"
            className="flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl ring-1 ring-black/5 motion-safe:animate-[fadeIn_0.15s_ease] sm:max-h-[90vh] sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* الرأس */}
            <div className="flex items-start gap-3 border-b border-line px-5 py-4 sm:px-6">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#1FA6A8]/10 text-[#0F6C73]" aria-hidden>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="10" cy="8" r="4" /><path d="M2 21c0-4 3.6-7 8-7s8 3 8 7" />{!form.id && <path d="M19 8v6M16 11h6" />}</svg>
              </span>
              <div className="min-w-0 flex-1">
                <h2 id="user-form-title" className="text-lg font-extrabold text-ink">{form.id ? t("تعديل مستخدم", "Edit user") : t("إضافة مستخدم", "Add user")}</h2>
                <p className="mt-0.5 text-xs text-ink-soft">{form.id ? <span dir="ltr">{form.username}</span> : t("أنشئ حسابًا خاصًا لموظف، وحدّد ما يمكنه الاطلاع عليه.", "Create a personal account and choose what it can access.")}</p>
              </div>
              <button type="button" onClick={() => setForm(null)} aria-label={t("إغلاق", "Close")} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-ink-soft transition-colors hover:bg-surface hover:text-ink">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>

            {/* المحتوى (يتمرّر وحده — الرأس والأزرار ثابتة) */}
            <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 py-5 [scrollbar-width:thin] sm:px-6">
              <section className="space-y-3">
                <h3 className="text-xs font-bold text-[#0F6C73]">{t("بيانات الموظف", "Employee details")}</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t("اسم الموظف", "Employee name")} help={t("يظهر في سجل المتابعة", "Shown in the activity log")}>
                    <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={input} placeholder={t("مثال: منى أحمد", "e.g. Mona Ahmed")} />
                  </Field>
                  <Field label={t("اسم المستخدم", "Username")} help={form.id ? t("لا يمكن تغييره", "Can't be changed") : t("للدخول — بالأحرف الإنجليزية", "For sign-in — English letters")}>
                    <input dir="ltr" value={form.username} disabled={!!form.id} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, "") })} className={`${input} disabled:bg-surface disabled:text-ink-soft`} placeholder="cs.mona" />
                  </Field>
                </div>
                <Field label={t("البريد الإلكتروني الرسمي", "Official email")} help={t("يُستخدم لاسترجاع كلمة المرور", "Used for password recovery")}>
                  <input dir="ltr" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={input} placeholder="name@hdc.com.sa" />
                </Field>
              </section>

              <section className="space-y-3">
                <h3 className="text-xs font-bold text-[#0F6C73]">{t("الدور والصلاحيات", "Role & access")}</h3>
                {form.is_superuser ? (
                  <p className="rounded-2xl bg-surface px-4 py-3 text-sm font-bold text-ink">{t("المدير العام — صلاحية كاملة دائمًا", "Super admin — always full access")}</p>
                ) : (
                  <div role="radiogroup" aria-label={t("الدور", "Role")} className="grid gap-2 sm:grid-cols-2">
                    {(data?.roles || []).map((r) => {
                      const on = form.role === r.value;
                      return (
                        <button
                          key={r.value}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => setForm({ ...form, role: r.value, branch_id: r.value === "branch" ? form.branch_id : "" })}
                          className={`relative rounded-2xl border p-3 text-start transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1FA6A8]/40 ${on ? "border-[#1FA6A8] bg-[#1FA6A8]/[0.06]" : "border-line hover:border-[#1FA6A8]/50 hover:bg-surface/60"}`}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-bold ${ROLE_TONE[r.value] || ""}`}>{en ? r.label_en : r.label}</span>
                            <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${on ? "border-[#1FA6A8] bg-[#1FA6A8] text-white" : "border-line"}`} aria-hidden>
                              {on && <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>}
                            </span>
                          </span>
                          <span className="mt-2 block text-[11.5px] leading-5 text-ink-soft">{(ROLE_HELP[r.value] || ["", ""])[en ? 1 : 0]}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {form.role === "branch" && !form.is_superuser && (
                  <Field plain label={t("الفرع", "Branch")} help={t("سيطّلع الحساب على طلبات هذا الفرع فقط", "The account will only see this branch's requests")}>
                    <CustomSelect
                      value={form.branch_id}
                      onChange={(v) => setForm({ ...form, branch_id: v })}
                      options={branchOpts}
                      placeholder={t("اختر الفرع", "Choose branch")}
                      searchable
                      searchPlaceholder={t("ابحث باسم الفرع أو المدينة…", "Search by branch or city…")}
                      emptyText={t("لا يوجد فرع بهذا الاسم", "No matching branch")}
                    />
                  </Field>
                )}
              </section>

              <section className="space-y-3">
                <h3 className="text-xs font-bold text-[#0F6C73]">{t("الدخول", "Sign-in")}</h3>
                <Field label={form.id ? t("كلمة مرور جديدة", "New password") : t("كلمة المرور المبدئية", "Initial password")} help={form.id ? t("اتركها فارغة إن لم ترغب في تغييرها", "Leave empty to keep the current one") : t("تظهر لك مرة واحدة بعد الحفظ لتبلّغ بها الموظف", "Shown once after saving so you can share it")}>
                  <div className="flex gap-2">
                    <input dir="ltr" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={`${input} font-mono`} />
                    <button type="button" onClick={() => setForm({ ...form, password: genPassword() })} className="shrink-0 rounded-xl border border-line px-3 text-xs font-bold text-[#0F6C73] hover:bg-surface">{t("توليد", "Generate")}</button>
                  </div>
                </Field>
                {form.id && (
                  <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line px-4 py-3">
                    <span>
                      <span className="block text-sm font-bold text-ink">{t("الحساب فعّال", "Account active")}</span>
                      <span className="block text-[11.5px] text-ink-soft">{t("إيقافه يمنع الدخول فورًا", "Turning it off blocks sign-in immediately")}</span>
                    </span>
                    <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="h-5 w-5 accent-[#1FA6A8]" />
                  </label>
                )}
              </section>

              {/* حذف نهائي — لا يظهر لحساب المدير العام ولا لحسابك أنت */}
              {form.id && !form.is_superuser && me?.username !== form.username && (
                <section id="user-del-zone" className="rounded-2xl border border-red-200 bg-red-50/40 px-4 py-3">
                  {!delOpen ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span>
                        <span className="block text-sm font-bold text-red-700">{t("حذف الحساب نهائيًا", "Delete account permanently")}</span>
                        <span className="block text-[11.5px] text-ink-soft">{t("لإيقاف الدخول مؤقتًا استخدم «الحساب فعّال» بدلًا من الحذف.", "To block sign-in temporarily, turn off “Account active” instead.")}</span>
                      </span>
                      <button type="button" onClick={() => { setDelOpen(true); requestAnimationFrame(() => document.getElementById("user-del-zone")?.scrollIntoView({ block: "end", behavior: "smooth" })); }} className="shrink-0 rounded-xl border border-red-300 bg-white px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50">{t("حذف الحساب", "Delete account")}</button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="text-sm font-bold text-red-700">{t("هل أنت متأكد؟ لا يمكن التراجع عن الحذف.", "Are you sure? This can't be undone.")}</p>
                      <p className="text-[12px] leading-relaxed text-ink-soft">{t("سيُحذف الحساب ولن يتمكن صاحبه من الدخول. الطلبات المسندة إليه تصبح غير مسندة، ويبقى اسمه في سجل المتابعة.", "The account is removed and can no longer sign in. Requests assigned to it become unassigned; its name stays in the activity log.")}</p>
                      <label className="block">
                        <span className="mb-1 block text-xs font-bold text-ink">{t("للتأكيد اكتب اسم المستخدم:", "To confirm, type the username:")} <b dir="ltr" className="font-mono">{form.username}</b></span>
                        <input dir="ltr" value={delConfirm} onChange={(e) => setDelConfirm(e.target.value)} className={`${input} font-mono`} autoComplete="off" />
                      </label>
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={resetDel} className="rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-ink-soft hover:bg-surface">{t("تراجع", "Cancel")}</button>
                        <button type="button" onClick={removeUser} disabled={deleting || delConfirm.trim().toLowerCase() !== form.username} className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-40">{deleting ? t("جارٍ الحذف…", "Deleting…") : t("حذف نهائي", "Delete permanently")}</button>
                      </div>
                    </div>
                  )}
                </section>
              )}
            </div>

            {/* الأزرار */}
            <div className="border-t border-line bg-surface/50 px-5 py-3.5 sm:px-6">
              {formErr && <p role="alert" className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600">{formErr}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setForm(null)} className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold text-ink-soft hover:bg-surface">{t("إلغاء", "Cancel")}</button>
                <button type="button" onClick={save} disabled={saving} className="min-w-[96px] rounded-xl bg-[#1FA6A8] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0F6C73] disabled:opacity-50">{saving ? t("جارٍ الحفظ…", "Saving…") : form.id ? t("حفظ التعديلات", "Save changes") : t("إضافة المستخدم", "Add user")}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// div بدل label لحقول القوائم المنسدلة: الـ label يعيد توجيه نقرة الاختيار لزر القائمة فيفتحها من جديد
function Field({ label, help, children, plain }: { label: string; help?: string; children: React.ReactNode; plain?: boolean }) {
  const Tag = plain ? "div" : "label";
  return (
    <Tag className="block">
      <span className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="text-xs font-bold text-ink">{label}</span>
        {help && <span className="text-[11px] text-ink-soft">{help}</span>}
      </span>
      {children}
    </Tag>
  );
}
