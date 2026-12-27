import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

export default function HomePage() {
  const locale = useLocale();
  const t = useTranslations("landing");
  const dashboardHref = `/${locale}/dashboard`;

  return (
    <main className="min-h-screen overflow-hidden bg-[#f5f6f7] text-[#24312a]">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 sm:px-10">
        <Link className="text-xl font-bold tracking-tight text-[#07863b]" href={`/${locale}`}>
          {t("brand")}
        </Link>
        <Link
          className="rounded-lg px-4 py-2 text-sm font-semibold text-[#07863b] transition hover:bg-[#eaf6ed]"
          href={dashboardHref}
        >
          {t("dashboardLink")}
        </Link>
      </header>

      <section className="mx-auto grid min-h-[70vh] max-w-7xl items-center gap-12 px-6 py-16 sm:px-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="max-w-2xl">
          <p className="mb-5 text-sm font-semibold uppercase tracking-[0.18em] text-[#07863b]">
            {t("eyebrow")}
          </p>
          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
            {t("title")}
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-[#65716b] sm:text-lg">
            {t("description")}
          </p>
          <Link
            className="mt-8 inline-flex items-center rounded-lg bg-[#07863b] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#066f32]"
            href={dashboardHref}
          >
            {t("openDashboard")}
            <span aria-hidden="true" className="ml-2">→</span>
          </Link>
        </div>

        <div className="rounded-3xl border border-[#e5ebe7] bg-white p-6 shadow-[0_24px_70px_-40px_rgba(36,49,42,0.35)] sm:p-8">
          <div className="mb-8 flex items-center justify-between border-b border-[#edf0ee] pb-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#87918c]">
                {t("previewLabel")}
              </p>
              <h2 className="mt-1 text-lg font-semibold">{t("previewTitle")}</h2>
            </div>
            <span className="rounded-full bg-[#eaf6ed] px-3 py-1 text-xs font-semibold text-[#07863b]">
              {t("previewBadge")}
            </span>
          </div>
          <div className="space-y-4">
            {(["offers", "families", "insights"] as const).map((item, index) => (
              <div
                className="flex items-center gap-4 rounded-xl bg-[#f7f9f8] p-4"
                key={item}
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white text-sm font-bold text-[#07863b] shadow-sm">
                  0{index + 1}
                </span>
                <div>
                  <h3 className="font-semibold">{t(`features.${item}.title`)}</h3>
                  <p className="mt-1 text-sm leading-5 text-[#758078]">
                    {t(`features.${item}.description`)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
