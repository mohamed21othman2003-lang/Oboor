import { NextResponse } from "next/server";
import { forwardJsonData } from "@/lib/server/django";

// ولي الأمر ضغط «شارك النتيجة عبر واتساب» ⇒ نسجّل «تمت المشاركة» في لوحة التحكم.
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const token = String(body?.token || "").trim();
    if (token.length < 16) return NextResponse.json({ ok: false }, { status: 400 });
    const { outcome } = await forwardJsonData("assessment/shared", { token, target: String(body?.target || "branch").slice(0, 60) });
    return NextResponse.json({ ok: outcome === "ok" });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
