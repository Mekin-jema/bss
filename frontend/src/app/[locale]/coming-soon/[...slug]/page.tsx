import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Clock3 } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { ModeToggle } from "@/components/mode-toggle";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

const pageTitleKeys: Record<string, string> = {
  "catalog/product-specification": "sidebar.productSpecification",
  "catalog/product-family": "sidebar.productFamily",
  "catalog/approvals": "sidebar.approval",
  "catalog/product-offer-groups": "sidebar.offerGroup",
  "catalog/product-offer-price": "sidebar.offerPrice",
  "catalog/product-reference": "sidebar.productReference",
  "catalog/login-approvals": "sidebar.loginApproval",
  "playground/history": "sidebar.history",
  "playground/starred": "sidebar.starred",
  "playground/settings": "sidebar.playgroundSettings",
  "models/genesis": "sidebar.genesis",
  "models/explorer": "sidebar.explorer",
  "models/quantum": "sidebar.quantum",
  "documentation/introduction": "sidebar.introduction",
  "documentation/get-started": "sidebar.getStarted",
  "documentation/tutorials": "sidebar.tutorials",
  "documentation/changelog": "sidebar.changelog",
  "settings/general": "sidebar.general",
  "settings/team": "sidebar.team",
  "settings/billing": "sidebar.billing",
  "settings/limits": "sidebar.limits",
  "projects/design-engineering": "sidebar.projects.designEngineering",
  "projects/sales-marketing": "sidebar.projects.salesMarketing",
  "projects/travel": "sidebar.projects.travel",
};

export default async function ComingSoonPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string[] }>;
}) {
  const { locale, slug } = await params;
  const pageTitleKey = pageTitleKeys[slug.join("/")];
  if (!pageTitleKey) notFound();

  const t = await getTranslations({ locale, namespace: "catalog" });
  const sectionTitle = t(pageTitleKey);

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center justify-between gap-2 pr-4 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
          <div className="flex items-center gap-2 px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mr-2 data-vertical:h-4 data-vertical:self-auto"
            />
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem className="hidden md:block">
                  <BreadcrumbLink href={`/${locale}`}>
                    {t("brand")}
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="hidden md:block" />
                <BreadcrumbItem>
                  <BreadcrumbPage>{sectionTitle}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          <ModeToggle />
        </header>
        <main className="flex min-h-0 flex-1 items-center justify-center p-6 sm:p-10">
          <section className="w-full max-w-xl rounded-2xl border bg-card px-7 py-12 text-center shadow-sm sm:px-12">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Clock3 className="size-7" />
            </span>
            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {t("comingSoon.eyebrow")}
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              {t("comingSoon.title")}
            </h1>
            <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
              {t("comingSoon.description", { section: sectionTitle })}
            </p>
            <Link
              className="mt-7 inline-flex items-center rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
              href={`/${locale}/dashboard`}
            >
              {t("comingSoon.backToDashboard")}
            </Link>
          </section>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
