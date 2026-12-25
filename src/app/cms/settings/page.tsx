"use client";

import { useEffect, useState } from "react";
import { listCollection } from "@/lib/cms/api";
import CollectionEditor from "@/components/cms/CollectionEditor";
import PageChrome from "@/components/cms/PageChrome";
import { useCmsLang } from "@/lib/cms/i18n";

export default function SettingsPage() {
  const { lang } = useCmsLang();
  const en = lang === "en";
  const t = (ar: string, e: string) => (en ? e : ar);
  const [id, setId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listCollection("site")
      .then((d) => setId(d.items[0] ? String(d.items[0].id) : "new"))
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>;
  if (!id) return <p className="text-ink-soft">{t("جارٍ التحميل…", "Loading…")}</p>;
  return (
    <div className="space-y-5">
      <CollectionEditor type="site" id={id} />
      {/* نصوص مشتركة تظهر في كل الصفحات (أزرار شريط التواصل السفلي + صفحة «غير موجودة») */}
      <PageChrome
        page="site"
        anchor="site-texts"
        title={["نصوص مشتركة في كل الصفحات", "Texts shared by all pages"]}
        subtitle={["أزرار شريط التواصل أسفل الصفحات، وصفحة «الصفحة غير موجودة»", "The bottom contact bar buttons, and the “Page not found” page"]}
      />
    </div>
  );
}
