"use client";

// لوحة متابعة الطلب (نظام التذاكر): الرقم المرجعي، الحالة، الموظف المسؤول، التصنيف،
// مدة الإغلاق، الرد على العميل، الملاحظات الداخلية، وسجل كل الإجراءات باسم الموظف.
import { useEffect, useState } from "react";
import CustomSelect from "@/components/ui/Select";
import { useCmsLang } from "@/lib/cms/i18n";
import {
  getTicket, ticketAction, statusLabel, categoryLabel, durationText, STATUS_META,
  type Ticket, type TicketKind, type Activity,
} from "@/lib/cms/tickets";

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
    if (channel === "whatsapp" && tk?.phone) {
      const d = tk.phone.replace(/\D/g, "");
      const wa = /^05\d{8}$/.test(d) ? `966${d.slice(1)}` : /^5\d{8}$/.test(d) ? `966${d}` : d;
      window.open(`https://wa.me/${wa}?text=${encodeURIComponent(body)}`, "_blank", "noopener");
    }
    const okMsg = channel === "email" ? t("تم إرسال الرد بالبريد وتسجيله", "Reply emailed and logged") : t("تم تسجيل الرد", "Reply logged");
    if (await act({ action: "reply", channel, text: body }, okMsg)) setText("");
  }

  if (err && !tk) return <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{err}</p>;
  if (!tk) return <div className="rounded-xl border border-line bg-surface/40 p-4 text-center text-xs text-ink-soft">{t("جارٍ تحميل بيانات المتابعة…", "Loading follow-up…")}</div>;

  const finished = !!tk.closed_at;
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
        <span className="text-[11px] font-semibold text-ink-soft">
          {finished
            ? `${t("مدة الإغلاق:", "Time to close:")} ${durationText(tk.duration_hours, en)}`
            : `${t("مفتوح منذ", "Open for")} ${durationText(tk.duration_hours, en)}`}
        </span>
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
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder={tab === "note"
              ? t("ملاحظة تظهر للفريق فقط (مثال: تم التواصل وطلب الاتصال بعد العصر)…", "A note only the team sees…")
              : t(`اكتب ردك على ${customerName || "العميل"}…`, `Write your reply to ${customerName || "the customer"}…`)}
            className="w-full resize-y rounded-lg border border-line bg-surface/40 px-3 py-2 text-sm text-ink outline-none focus:border-[#1FA6A8] focus:bg-white"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {tab === "reply" && <div className="w-[230px]"><CustomSelect value={channel} onChange={setChannel} options={channelOpts} placeholder="" /></div>}
            <button type="button" disabled={busy || !text.trim()} onClick={submitText} className="ms-auto rounded-xl bg-[#1FA6A8] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0F6C73] disabled:opacity-50">
              {busy ? "…" : tab === "note" ? t("حفظ الملاحظة", "Save note") : channel === "email" ? t("إرسال الرد", "Send reply") : t("تسجيل الرد", "Log reply")}
            </button>
          </div>
          {tab === "reply" && !tk.can_email && (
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
  }
  const dot = a.action === "reply" ? "bg-[#1FA6A8]" : a.action === "note" ? "bg-amber-400" : a.action === "shared" ? "bg-emerald-500" : "bg-slate-300";
  return (
    <li className="flex gap-2.5 rounded-lg bg-white px-3 py-2 ring-1 ring-line">
      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot}`} />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-ink"><b>{a.user_name === "ولي الأمر" ? t("ولي الأمر", "The parent") : a.user_name || t("النظام", "System")}</b> {line}</p>
        {a.text && <p className="mt-1 whitespace-pre-wrap break-words rounded-md bg-surface/60 px-2 py-1.5 text-xs leading-relaxed text-ink">{a.text}</p>}
        <p className="mt-0.5 text-[10px] text-ink-soft">{when(a.created_at, en)}</p>
      </div>
    </li>
  );
}
