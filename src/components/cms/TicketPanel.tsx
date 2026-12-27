"use client";

// لوحة متابعة الطلب (نظام التذاكر): الرقم المرجعي، الحالة، الموظف المسؤول، التصنيف،
// مدة الإغلاق، الرد على العميل، الملاحظات الداخلية، وسجل كل الإجراءات باسم الموظف.
import { useEffect, useState } from "react";
import CustomSelect from "@/components/ui/Select";
import AutoGrowTextarea from "@/components/cms/AutoGrowTextarea";
import { useCmsLang } from "@/lib/cms/i18n";
import {
  getTicket, ticketAction, statusLabel, categoryLabel, durationText, STATUS_META, REPLY_SLA_HOURS, roleShort,
  type Ticket, type TicketKind, type Activity,
} from "@/lib/cms/tickets";
import { waNumber } from "@/lib/validate";

const WA_ICON = <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.5 15.3L2 22l4.8-1.5A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-1.7-.1-.4-.1-.9-.3-1.6-.6-2.7-1.2-4.5-4-4.6-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 .9-2.2c.2-.2.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.1.1.3 0 .5l-.4.5-.3.3c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.6-.1l.7-.9c.2-.2.4-.2.6-.1l1.8.9c.2.1.4.2.5.3.1.2.1.7-.1 1.1z" /></svg>;
const CLOCK_ICON = <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
const LOCK_ICON = <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;

const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function when(iso: string, en: boolean) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const h = d.getHours(), h12 = h % 12 === 0 ? 12 : h % 12;
  return `${d.getDate()} ${(en ? MONTHS_EN : MONTHS_AR)[d.getMonth()]} · ${h12}:${String(d.getMinutes()).padStart(2, "0")} ${en ? (h < 12 ? "AM" : "PM") : (h < 12 ? "ص" : "م")}`;
}

export function StatusPill({ kind, status, small }: { kind: string; status: string; small?: boolean }) {
  const { lang } = useCmsLang();
  const m = STATUS_META[status] ?? STATUS_META.new;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-bold ring-1 ${m.cls} ${small ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
      {statusLabel(kind, status, lang === "en")}
    </span>
  );
}

export default function TicketPanel({
  kind, id, canHandle, onChange, customerName,
}: {
  kind: TicketKind;
  id: number;
  canHandle: boolean;
  onChange?: (t: Ticket) => void;
  customerName?: string;
}) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const t = (ar: string, e: string) => (en ? e : ar);

  const [tk, setTk] = useState<Ticket | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"reply" | "note">("reply");
  const [text, setText] = useState("");
  const [channel, setChannel] = useState("whatsapp");
  const [flash, setFlash] = useState("");

  // اللوحة بتتعمل من جديد لكل طلب (key) ⇒ تحميل مرة واحدة بدون تصفير الحالة هنا
  useEffect(() => {
    let alive = true;
    getTicket(kind, id)
      .then((d) => { if (!alive) return; setTk(d); setChannel(d.can_email ? "email" : "whatsapp"); })
      .catch((e) => { if (alive) setErr(e.message); });
    return () => { alive = false; };
  }, [kind, id]);

  async function act(body: Record<string, unknown>, ok?: string) {
    setBusy(true); setErr("");
    try {
      const d = await ticketAction(kind, id, body);
      setTk(d);
      onChange?.(d);
      if (ok) { setFlash(ok); setTimeout(() => setFlash(""), 2500); }
      return true;
    } catch (e) {
      setErr(e instanceof Error ? e.message : t("تعذّر الحفظ.", "Could not save."));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submitText() {
    const body = text.trim();
    if (!body) return;
    if (tab === "note") {
      if (await act({ action: "note", text: body }, t("تم حفظ الملاحظة", "Note saved"))) setText("");
      return;
    }
    // واتساب: نفتح المحادثة بالنص جاهز، ونسجّل الرد في السجل
    const wa = waNumber(tk?.phone || "");
    if (channel === "whatsapp" && wa) {
      window.open(`https://wa.me/${wa}?text=${encodeURIComponent(body)}`, "_blank", "noopener");
    }
    const okMsg = channel === "email" ? t("تم إرسال الرد بالبريد وتسجيله", "Reply emailed and logged") : t("تم تسجيل الرد", "Reply logged");
    if (await act({ action: "reply", channel, text: body }, okMsg)) setText("");
  }

  if (err && !tk) return <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{err}</p>;
  if (!tk) return <div className="rounded-xl border border-line bg-surface/40 p-4 text-center text-xs text-ink-soft">{t("جارٍ تحميل بيانات المتابعة…", "Loading follow-up…")}</div>;

  const finished = !!tk.closed_at;
  // تجاوز مهلة الرد: الطلب ما زال مفتوحًا بعد 48 ساعة من استلامه
  const overdue = !finished && tk.duration_hours >= REPLY_SLA_HOURS;
  const waReply = tab === "reply" && channel === "whatsapp" && !!waNumber(tk.phone);
  // الحسابات المشتركة اسمها هو اسم الفريق نفسه («فريق خدمة العملاء») — نعرض الاسم مرة واحدة بدل «الاسم · الفريق»
  const core = (l: string) => l.replace(/\s*\(.*?\)\s*/g, "").trim();
  const staffOpts = [{ value: "", label: t("— غير مُسند —", "— Unassigned —") }, ...tk.staff.map((s) => {
    const role = en ? s.role_label_en : s.role_label;
    const sameAsTeam = [s.role_label, s.role_label_en].some((l) => core(l) && s.name.includes(core(l)));
    return { value: String(s.id), label: sameAsTeam ? role : `${s.name} · ${role}` };
  })];
  const statusOpts = tk.statuses.map((s) => ({ value: s.value, label: statusLabel(kind, s.value, en) }));
  const channelOpts = [
    ...(tk.can_email ? [{ value: "email", label: t("إرسال بالبريد الإلكتروني", "Send by email") }] : []),
    { value: "whatsapp", label: t("واتساب (يفتح المحادثة)", "WhatsApp (opens chat)") },
    { value: "phone", label: t("تم الرد باتصال هاتفي", "Replied by phone call") },
    { value: "other", label: t("طريقة أخرى", "Other") },
  ];

  return (
    <div className="space-y-4 rounded-2xl border border-[#1FA6A8]/25 bg-[#1FA6A8]/[0.03] p-4">
      {/* رأس: الرقم المرجعي + الحالة + المدة */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-ink-soft">{t("المتابعة", "Follow-up")}</span>
          <span dir="ltr" className="rounded-lg bg-white px-2 py-0.5 font-mono text-xs font-extrabold text-[#0F6C73] ring-1 ring-line">{tk.ref}</span>
          <StatusPill kind={kind} status={tk.status} />
        </div>
        {finished ? (
          <span className="text-[11px] font-semibold text-ink-soft">{t("مدة الإغلاق:", "Time to close:")} {durationText(tk.duration_hours, en)}</span>
        ) : overdue ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 ring-1 ring-red-200">
            {CLOCK_ICON}{t("مفتوح منذ", "Open for")} {durationText(tk.duration_hours, en)} · {t(`تجاوز مهلة الرد (${REPLY_SLA_HOURS} ساعة)`, `Past the ${REPLY_SLA_HOURS}-hour reply time`)}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-ink-soft">{CLOCK_ICON}{t("مفتوح منذ", "Open for")} {durationText(tk.duration_hours, en)}</span>
        )}
      </div>

      {/* مؤشر «تمت المشاركة» لنتائج التقييم */}
      {kind === "assessment" && (
        tk.shared_at ? (
          <div className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800 ring-1 ring-emerald-200">
            <span className="mt-0.5">✓</span>
            <span><b>{t("تمت المشاركة", "Shared")}</b> — {t("شارك ولي الأمر النتيجة عبر واتساب", "The parent shared the result on WhatsApp")} {tk.shared_to === "unified" ? t("مع الرقم الموحد", "with the unified number") : t("مع الفرع", "with the branch")} · {when(tk.shared_at, en)}. {t("تحقّق من حجز الموعد.", "Check that an appointment was booked.")}</span>
          </div>
        ) : (
          <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-800 ring-1 ring-amber-200">
            <span className="mt-0.5">!</span>
            <span><b>{t("لم تتم المشاركة بعد", "Not shared yet")}</b> — {t("تواصل مع ولي الأمر لتشجيعه على حجز موعد التقييم.", "Contact the parent to encourage them to book the assessment.")}</span>
          </div>
        )
      )}

      {/* أدوات المتابعة */}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-[11px] font-bold text-ink-soft">{kind === "assessment" ? t("حالة المتابعة", "Follow-up status") : t("الحالة", "Status")}</span>
          {canHandle
            ? <CustomSelect value={tk.status} onChange={(v) => v !== tk.status && act({ action: "status", value: v }, t("تم تحديث الحالة", "Status updated"))} options={statusOpts} placeholder="" />
            : <StatusPill kind={kind} status={tk.status} />}
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-bold text-ink-soft">{t("الموظف المسؤول", "Assigned to")}</span>
          {canHandle
            ? <CustomSelect value={tk.assigned_to ? String(tk.assigned_to) : ""} onChange={(v) => act({ action: "assign", value: v ? Number(v) : null }, t("تم الإسناد", "Assigned"))} options={staffOpts} placeholder={t("— غير مُسند —", "— Unassigned —")} />
            : <p className="text-sm font-bold text-ink">{tk.assigned_name || t("غير مُسند", "Unassigned")}</p>}
        </label>
        {kind === "complaint" && (
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-[11px] font-bold text-ink-soft">{t("تصنيف الشكوى", "Complaint category")}</span>
            {canHandle
              ? <CustomSelect value={tk.category || ""} onChange={(v) => act({ action: "category", value: v }, t("تم التصنيف", "Categorized"))} options={[{ value: "", label: t("— غير مصنّفة —", "— Unclassified —") }, ...(tk.categories || []).map((c) => ({ value: c.value, label: categoryLabel(c.value, en) }))]} placeholder={t("اختر التصنيف", "Choose category")} />
              : <p className="text-sm font-bold text-ink">{categoryLabel(tk.category || "", en)}</p>}
          </label>
        )}
      </div>

      {/* الرد / الملاحظة */}
      {canHandle && (
        <div className="rounded-xl border border-line bg-white p-3">
          <div className="mb-2 flex gap-1.5">
            {([["reply", t("رد على العميل", "Reply to customer")], ["note", t("ملاحظة داخلية", "Internal note")]] as const).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${tab === k ? "bg-[#0F6C73] text-white" : "bg-surface text-ink-soft hover:text-ink"}`}>{l}</button>
            ))}
          </div>
          <AutoGrowTextarea
            value={text}
            onChange={setText}
            minRows={3}
            maxLength={2000}
            placeholder={tab === "note"
              ? t("ملاحظة تظهر للفريق فقط (مثال: تم التواصل وطلب الاتصال بعد العصر)…", "A note only the team sees…")
              : t(`اكتب ردك على ${customerName || "العميل"}…`, `Write your reply to ${customerName || "the customer"}…`)}
            className="w-full rounded-lg border border-line bg-surface/40 px-3 py-2 text-sm text-ink outline-none focus:border-[#1FA6A8] focus:bg-white"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {tab === "reply" && <div className="w-[230px]"><CustomSelect value={channel} onChange={setChannel} options={channelOpts} placeholder="" /></div>}
            <button type="button" disabled={busy || !text.trim()} onClick={submitText} className={`ms-auto inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition-colors disabled:opacity-50 ${waReply ? "bg-[#25D366] hover:bg-[#1da851]" : tab === "note" ? "bg-amber-500 hover:bg-amber-600" : "bg-[#1FA6A8] hover:bg-[#0F6C73]"}`}>
              {busy ? "…" : <>{waReply && WA_ICON}{tab === "note" ? t("حفظ الملاحظة", "Save note") : channel === "email" ? t("إرسال الرد", "Send reply") : waReply ? t("فتح واتساب وتسجيل الرد", "Open WhatsApp & log reply") : t("تسجيل الرد", "Log reply")}</>}
            </button>
          </div>
          {waReply && <p className="mt-2 text-[11px] text-ink-soft">{t("يُفتح واتساب بنص ردك، ويُسجَّل الرد في السجل تلقائيًا باسمك.", "WhatsApp opens with your reply text, and the reply is logged under your name automatically.")}</p>}
          {tab === "note" && <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">{LOCK_ICON}{t("الملاحظة الداخلية لا تصل للعميل — تظهر للفريق فقط.", "Internal notes never reach the customer — only the team sees them.")}</p>}
          {tab === "reply" && !tk.can_email && !waReply && (
            <p className="mt-2 text-[11px] text-ink-soft">{tk.email ? t("الرد بالبريد غير متاح حاليًا — إعدادات البريد غير مفعّلة.", "Email replies are unavailable — email settings are not enabled.") : t("العميل لم يُدخل بريدًا إلكترونيًا — استخدم واتساب أو الاتصال، ثم سجّل الرد هنا.", "No email on file — use WhatsApp or a call, then log the reply here.")}</p>
          )}
        </div>
      )}

      {flash && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">{flash}</p>}
      {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">{err}</p>}

      {/* سجل المتابعة */}
      <div>
        <p className="mb-2 text-[11px] font-bold text-ink-soft">{t("سجل المتابعة", "Activity log")} ({tk.activities.length})</p>
        {tk.activities.length === 0 ? (
          <p className="rounded-lg bg-white px-3 py-3 text-center text-xs text-ink-soft ring-1 ring-line">{t("لا توجد إجراءات بعد.", "No activity yet.")}</p>
        ) : (
          <ol className="space-y-2">
            {[...tk.activities].reverse().map((a) => <ActivityRow key={a.id} a={a} kind={kind} />)}
          </ol>
        )}
      </div>
    </div>
  );
}

function ActivityRow({ a, kind }: { a: Activity; kind: string }) {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const t = (ar: string, e: string) => (en ? e : ar);
  let line = "";
  switch (a.action) {
    case "status": line = `${t("غيّر الحالة إلى", "changed status to")} «${statusLabel(kind, a.meta.new, en)}»`; break;
    case "assign": line = a.meta.new ? `${t("أسند الطلب إلى", "assigned to")} ${a.meta.new}` : t("ألغى الإسناد", "unassigned"); break;
    case "category": line = `${t("صنّف الشكوى:", "categorized as")} ${categoryLabel(a.meta.new, en)}`; break;
    case "note": line = t("أضاف ملاحظة داخلية", "added an internal note"); break;
    case "reply": line = `${t("ردّ على العميل", "replied to the customer")} (${a.meta.channel === "email" ? t("بالبريد", "email") : a.meta.channel === "whatsapp" ? t("واتساب", "WhatsApp") : a.meta.channel === "phone" ? t("اتصال", "call") : t("أخرى", "other")})`; break;
    case "shared": line = t("شارك نتيجة التقييم عبر واتساب", "shared the assessment result on WhatsApp"); break;
    case "archive": line = t("أرشف الطلب", "archived the request"); break;
    case "unarchive": line = t("ألغى الأرشفة", "restored from archive"); break;
  }
  const isNote = a.action === "note";
  const dot = a.action === "reply" ? "bg-[#1FA6A8]" : isNote ? "bg-amber-400" : a.action === "shared" ? "bg-emerald-500" : "bg-slate-300";
  const who = a.user_name === "ولي الأمر" ? t("ولي الأمر", "The parent") : a.user_name || t("النظام", "System");
  // الدور بجوار الاسم — إلا لو الاسم نفسه اسم الفريق (حساب مشترك) فلا نكرّره
  const role = roleShort(a.user_role, en);
  const showRole = role && !who.includes(roleShort(a.user_role, false)) && !who.toLowerCase().includes(roleShort(a.user_role, true).toLowerCase());
  return (
    <li className={`flex gap-2.5 rounded-lg px-3 py-2 ring-1 ${isNote ? "bg-amber-50 ring-amber-200" : "bg-white ring-line"}`}>
      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot}`} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-ink">
          <b>{who}</b>
          {showRole && <span className="text-[10px] text-ink-soft">· {role}</span>}
          <span>{line}</span>
          {isNote && <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-300">{LOCK_ICON}{t("داخلي — لا يراه العميل", "Internal — not visible to the customer")}</span>}
        </p>
        {a.text && <p className={`mt-1 whitespace-pre-wrap break-words rounded-md px-2 py-1.5 text-xs leading-relaxed text-ink ${isNote ? "bg-amber-100/70" : "bg-surface/60"}`}>{a.text}</p>}
        <p className="mt-0.5 text-[10px] text-ink-soft">{when(a.created_at, en)}</p>
      </div>
    </li>
  );
}
