import { NextResponse } from "next/server";
import { addSubmission } from "@/lib/server/store";
import { forwardJsonData } from "@/lib/server/django";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { parentName, phone } = body ?? {};
    // كل حقول بيانات التواصل إجبارية (حارس خادمي نهائي)
    const required: Record<string, unknown> = {
      parentName, phone, email: body?.email, childName: body?.childName,
      age: body?.age, gender: body?.gender, city: body?.city, branch: body?.branch,
    };
    if (Object.values(required).some((val) => !String(val || "").trim())) {
      return NextResponse.json({ ok: false, error: "الرجاء تعبئة جميع الحقول الإلزامية." }, { status: 400 });
    }
    const { outcome, data: res } = await forwardJsonData("assessment", {
      assessment: body.assessment || "", assessment_slug: body.assessmentSlug || "",
      level: body.level || "", score: body.score || 0, answers: body.answers || [],
      parent_name: parentName, phone, email: body.email || "", child_name: body.childName || "",
      age: body.age || "", gender: body.gender || "", city: body.city || "", branch: body.branch || "",
    });
    // نفس التقييم بنفس الإجابات أُرسل من قبل ⇒ نعيد استخدام النتيجة الأصلية (رقمها ورمز مشاركتها)
    if (outcome === "duplicate" && res?.ref) return NextResponse.json({ ok: true, ref: res.ref, shareToken: res.share_token || "" });
    if (outcome === "duplicate") return NextResponse.json({ ok: false, duplicate: true, error: "تم إرسال هذا الطلب مسبقاً بالفعل." }, { status: 409 });
    if (outcome === "ok") return NextResponse.json({ ok: true, ref: res.ref || "", shareToken: res.share_token || "" });
    const entry = await addSubmission("assessment", body);
    return NextResponse.json({ ok: true, id: entry.id });
  } catch {
    return NextResponse.json({ ok: false, error: "خطأ في الخادم" }, { status: 500 });
  }
}
