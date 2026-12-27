"use client"
import { useLocale, useTranslations } from "next-intl"
import { usePathname } from "next/navigation"
import {
  Atom,
  BadgeCheck,
  BookMarked,
  BookOpen,
  BookOpenText,
  Boxes,
  BotIcon,
  CircleHelp,
  ClipboardList,
  Compass,
  CreditCard,
  DollarSign,
  FolderKanban,
  Gauge,
  GraduationCap,
  History,
  Grid2X2,
  Layers,
  LayoutDashboard,
  Megaphone,
  Package,
  Plane,
  Rocket,
  Settings,
  Settings2,
  ShieldCheck,
  Sparkles,
  SquareTerminal,
  Star,
  Users,
} from "lucide-react"

import { NavMain } from "@/components/nav-main"
import { NavProjects } from "@/components/nav-projects"
import { NavUser } from "@/components/nav-user"
import { TeamSwitcher } from "@/components/team-switcher"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const locale = useLocale()
  const pathname = usePathname()
  const t = useTranslations("catalog")
  const dashboardUrl = `/${locale}/dashboard`
  const productOffersUrl = `/${locale}/product-offers`
  const productOfferGroupsUrl = `/${locale}/product-offer-groups`
  const productOfferPricesUrl = `/${locale}/product-offer-price`
  const comingSoonUrl = (slug: string) => `/${locale}/coming-soon/${slug}`
  const isOffersPage = pathname === productOffersUrl
  const isCatalogPage =
    isOffersPage ||
    pathname === productOfferGroupsUrl ||
    pathname === productOfferPricesUrl ||
    pathname.startsWith(comingSoonUrl("catalog") + "/")
  const isSectionActive = (section: string) =>
    pathname.startsWith(comingSoonUrl(section) + "/")
  const teams = [
    {
      name: t("sidebar.teams.enterprise"),
      logo: <FolderKanban />,
      plan: t("sidebar.teams.enterprisePlan"),
    },
    {
      name: t("sidebar.teams.startup"),
      logo: <Sparkles />,
      plan: t("sidebar.teams.startupPlan"),
    },
    {
      name: t("sidebar.teams.community"),
      logo: <Users />,
      plan: t("sidebar.teams.communityPlan"),
    },
  ]

  const navItems = [
    {
      title: t("sidebar.dashboard"),
      url: dashboardUrl,
      icon: <LayoutDashboard />,
      isActive: pathname === dashboardUrl,
    },
    {
      title: t("sidebar.productCatalog"),
      url: productOffersUrl,
      icon: <Grid2X2 />,
      isActive: isCatalogPage,
      items: [
        {
          title: t("sidebar.productOffer"),
          url: productOffersUrl,
          icon: <Package />,
        },
        {
          title: t("sidebar.productSpecification"),
          url: comingSoonUrl("catalog/product-specification"),
          icon: <ClipboardList />,
        },
        {
          title: t("sidebar.productFamily"),
          url: comingSoonUrl("catalog/product-family"),
          icon: <Boxes />,
        },
        {
          title: t("sidebar.approval"),
          url: comingSoonUrl("catalog/approvals"),
          icon: <BadgeCheck />,
        },
        {
          title: t("sidebar.offerGroup"),
          url: productOfferGroupsUrl,
          icon: <Layers />,
        },
        {
          title: t("sidebar.offerPrice"),
          url: productOfferPricesUrl,
          icon: <DollarSign />,
        },
      ],
    },
    {
      title: t("sidebar.productReference"),
      url: comingSoonUrl("catalog/product-reference"),
      icon: <BookMarked />,
      isActive: pathname === comingSoonUrl("catalog/product-reference"),
    },
    {
      title: t("sidebar.loginApproval"),
      url: comingSoonUrl("catalog/login-approvals"),
      icon: <ShieldCheck />,
      isActive: pathname === comingSoonUrl("catalog/login-approvals"),
    },
     {
      title: "Audit Info",
      url: comingSoonUrl("catalog/login-approvals"),
      icon: <ShieldCheck />,
      isActive: pathname === comingSoonUrl("catalog/login-approvals"),
    },
        {
      title: "Configuration",
      url: productOffersUrl,
      icon: <Grid2X2 />,
      isActive: isCatalogPage,
      items: [
        {
          title: t("sidebar.productOffer"),
          url: productOffersUrl,
          icon: <Package />,
        },
        {
          title: t("sidebar.productSpecification"),
          url: comingSoonUrl("catalog/product-specification"),
          icon: <ClipboardList />,
        },
        {
          title: t("sidebar.productFamily"),
          url: comingSoonUrl("catalog/product-family"),
          icon: <Boxes />,
        },
        {
          title: t("sidebar.approval"),
          url: comingSoonUrl("catalog/approvals"),
          icon: <BadgeCheck />,
        },
        {
          title: t("sidebar.offerGroup"),
          url: productOfferGroupsUrl,
          icon: <Layers />,
        },
        {
          title: t("sidebar.offerPrice"),
          url: productOfferPricesUrl,
          icon: <DollarSign />,
        },
      ],
    },
  ]

  const projects = [
    {
      name: t("sidebar.projects.designEngineering"),
      url: comingSoonUrl("projects/design-engineering"),
      icon: <FolderKanban />,
    },
    {
      name: t("sidebar.projects.salesMarketing"),
      url: comingSoonUrl("projects/sales-marketing"),
      icon: <Megaphone />,
    },
    {
      name: t("sidebar.projects.travel"),
      url: comingSoonUrl("projects/travel"),
      icon: <Plane />,
    },
  ]

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher teams={teams} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navItems} />
        <NavProjects projects={projects} />
      </SidebarContent>
      <SidebarFooter>
        <div className="flex items-center gap-2 px-2 py-2 text-xs text-muted-foreground">
          <CircleHelp className="size-4 shrink-0" />
          <span className="truncate">{t("sidebar.localCatalog")}</span>
        </div>
        <NavUser
          user={{
            name: t("brand"),
            email: t("sidebar.localCatalog"),
            avatar: "",
          }}
        />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
