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
  const comingSoonUrl = (slug: string) => `/${locale}/coming-soon/${slug}`
  const isOffersPage = pathname === productOffersUrl
  const isCatalogPage =
    isOffersPage || pathname.startsWith(comingSoonUrl("catalog") + "/")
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
          url: comingSoonUrl("catalog/product-offer-groups"),
          icon: <Layers />,
        },
        {
          title: t("sidebar.offerPrice"),
          url: comingSoonUrl("catalog/product-offer-price"),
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
      title: t("sidebar.playground"),
      url: comingSoonUrl("playground/history"),
      icon: <SquareTerminal />,
      isActive: isSectionActive("playground"),
      items: [
        {
          title: t("sidebar.history"),
          url: comingSoonUrl("playground/history"),
          icon: <History />,
        },
        {
          title: t("sidebar.starred"),
          url: comingSoonUrl("playground/starred"),
          icon: <Star />,
        },
        {
          title: t("sidebar.playgroundSettings"),
          url: comingSoonUrl("playground/settings"),
          icon: <Settings />,
        },
      ],
    },
    {
      title: t("sidebar.models"),
      url: comingSoonUrl("models/genesis"),
      icon: <BotIcon />,
      isActive: isSectionActive("models"),
      items: [
        {
          title: t("sidebar.genesis"),
          url: comingSoonUrl("models/genesis"),
          icon: <Atom />,
        },
        {
          title: t("sidebar.explorer"),
          url: comingSoonUrl("models/explorer"),
          icon: <Compass />,
        },
        {
          title: t("sidebar.quantum"),
          url: comingSoonUrl("models/quantum"),
          icon: <Sparkles />,
        },
      ],
    },
    {
      title: t("sidebar.documentation"),
      url: comingSoonUrl("documentation/introduction"),
      icon: <BookOpen />,
      isActive: isSectionActive("documentation"),
      items: [
        {
          title: t("sidebar.introduction"),
          url: comingSoonUrl("documentation/introduction"),
          icon: <BookOpenText />,
        },
        {
          title: t("sidebar.getStarted"),
          url: comingSoonUrl("documentation/get-started"),
          icon: <Rocket />,
        },
        {
          title: t("sidebar.tutorials"),
          url: comingSoonUrl("documentation/tutorials"),
          icon: <GraduationCap />,
        },
        {
          title: t("sidebar.changelog"),
          url: comingSoonUrl("documentation/changelog"),
          icon: <History />,
        },
      ],
    },
    {
      title: t("sidebar.configuration"),
      url: comingSoonUrl("settings/general"),
      icon: <Settings2 />,
      isActive: isSectionActive("settings"),
      items: [
        {
          title: t("sidebar.general"),
          url: comingSoonUrl("settings/general"),
          icon: <Settings />,
        },
        {
          title: t("sidebar.team"),
          url: comingSoonUrl("settings/team"),
          icon: <Users />,
        },
        {
          title: t("sidebar.billing"),
          url: comingSoonUrl("settings/billing"),
          icon: <CreditCard />,
        },
        {
          title: t("sidebar.limits"),
          url: comingSoonUrl("settings/limits"),
          icon: <Gauge />,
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
