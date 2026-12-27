import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ModeToggle } from "@/components/mode-toggle";

export default function HomePage() {
  const locale = useLocale();
  const t = useTranslations("landing");
  const dashboardHref = `/${locale}/dashboard`;

  return (
    <main className="min-h-screen overflow-hidden bg-background text-foreground">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 sm:px-10">
        <Link className="text-xl font-bold tracking-tight text-primary" href={`/${locale}`}>
          {t("brand")}
        </Link>
        <div className="flex items-center gap-3">
          <ModeToggle />
          <Link
            className="rounded-lg px-4 py-2 text-sm font-semibold text-primary transition hover:bg-muted"
            href={dashboardHref}
          >
            {t("dashboardLink")}
          </Link>
        </div>
      </header>

      <section className="mx-auto grid min-h-[70vh] max-w-7xl items-center gap-12 px-6 py-16 sm:px-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="max-w-2xl">
          <p className="mb-5 text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("eyebrow")}
          </p>
          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
            {t("title")}
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
            {t("description")}
          </p>
          <Link
            className="mt-8 inline-flex items-center rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
            href={dashboardHref}
          >
            {t("openDashboard")}
            <span aria-hidden="true" className="ml-2">→</span>
          </Link>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 shadow-xl sm:p-8">
          <div className="mb-8 flex items-center justify-between border-b border-border pb-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {t("previewLabel")}
              </p>
              <h2 className="mt-1 text-lg font-semibold">{t("previewTitle")}</h2>
            </div>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {t("previewBadge")}
            </span>
          </div>
          <div className="space-y-4">
            {(["offers", "families", "insights"] as const).map((item, index) => (
              <div
                className="flex items-center gap-4 rounded-xl bg-muted p-4"
                key={item}
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-background text-sm font-bold text-primary shadow-sm">
                  0{index + 1}
                </span>
                <div>
                  <h3 className="font-semibold">{t(`features.${item}.title`)}</h3>
                  <p className="mt-1 text-sm leading-5 text-muted-foreground">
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
