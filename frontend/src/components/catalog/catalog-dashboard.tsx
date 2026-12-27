"use client";

import {
  ArrowUpRight,
  Activity,
  Bell,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  FileChartColumn,
  FileText,
  Grid2X2,
  Home,
  LayoutDashboard,
  Menu,
  Package,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  createProductOffer,
  deleteProductOffer,
  extractOffers,
  offerField,
  offerId,
  searchProductOffers,
  updateProductOffer,
  type CatalogFilters,
  type JsonValue,
  type ProductOfferInput,
} from "@/lib/catalog-api";
import {
  fetchProductOfferGroups,
  type ProductOfferGroup,
} from "@/lib/product-offer-groups";
import {
  createEligibleOfferSubGroup,
  deleteEligibleOfferSubGroup,
  fetchEligibleOfferSubGroups,
  updateEligibleOfferSubGroup,
  type EligibleOfferSubGroup,
  type EligibleOfferSubGroupInput,
} from "@/lib/eligible-offer-subgroups";
import { fetchProductOfferPrices } from "@/lib/product-offer-prices";
import { useProductOffers } from "@/hooks/use-product-offers";
import { OfferDetail } from "./offer-detail";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { SearchInput } from "@/components/ui/search-input";
import { ModeToggle } from "@/components/mode-toggle";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const EMPTY_FILTERS: CatalogFilters = {
  family: "",
  customerType: "",
  productOfferGroup: "",
  productOfferSubGroup: "",
  partnerName: "",
  offerId: "",
  externalOfferId: "",
};

export function CatalogDashboard({
  embedded = false,
  view,
}: Readonly<{ embedded?: boolean; view?: "dashboard" | "offers" }> = {}) {
  const locale = useLocale();
  const t = useTranslations("catalog");
  const queryClient = useQueryClient();
  const [internalSection, setInternalSection] = useState<"dashboard" | "offers">("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(true);
  const [draft, setDraft] = useState<CatalogFilters>(EMPTY_FILTERS);
  const [filters, setFilters] = useState<CatalogFilters>(EMPTY_FILTERS);
  const [search, setSearch] = useState("");
  const [advancedFilterOpen, setAdvancedFilterOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(8);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<Record<string, JsonValue> | null>(null);
  const [duplicatingOffer, setDuplicatingOffer] = useState(false);
  const query = useProductOffers({ ...filters, search: search.trim() || undefined });
  const allOffersQuery = useProductOffers({});
  const groupsQuery = useQuery({
    queryKey: ["catalog", "product-offer-groups"],
    queryFn: () => fetchProductOfferGroups({}),
    staleTime: 30_000,
  });
  const saveMutation = useMutation({
    mutationFn: ({ id, values }: { id?: string; values: ProductOfferInput }) =>
      id ? updateProductOffer(id, values) : createProductOffer(values),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["catalog", "product-offers"] });
      if (isRecord(result.payload) && typeof result.payload.id === "string") {
        setSelectedId(result.payload.id);
      }
      setEditorOpen(false);
      setEditingOffer(null);
      setDuplicatingOffer(false);
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteProductOffer,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["catalog", "product-offers"] });
      setSelectedId(null);
    },
  });
  const offers = useMemo(
    () => (query.data ? extractOffers(query.data.payload) : []),
    [query.data],
  );
  const allOffers = useMemo(
    () => (allOffersQuery.data ? extractOffers(allOffersQuery.data.payload) : offers),
    [allOffersQuery.data, offers],
  );
  const matchedOffers = useMemo(() => {
    return searchProductOffers(offers, search).filter((offer) => {
      const criteria: Array<[string | undefined, string[], boolean]> = [
        [filters.customerType, ["customerType"], false],
        [filters.productOfferGroup, ["productOfferGroup", "poGroup", "groupName"], false],
        [filters.productOfferSubGroup, ["poSubGroup", "productOfferSubGroup", "subGroup"], false],
        [filters.partnerName, ["partnerName"], false],
        [filters.offerId, ["offerId", "offerID", "offerCode"], true],
        [filters.externalOfferId, ["externalOfferId", "externalId"], true],
      ];
      return criteria.every(([value, fields, exact]) => {
        if (!value) return true;
        const actual = offerField(offer, fields).toLocaleLowerCase();
        const expected = value.toLocaleLowerCase();
        return exact ? actual === expected : actual.includes(expected);
      });
    });
  }, [offers, search, filters]);
  const visibleOffers = matchedOffers.slice(page * pageSize, (page + 1) * pageSize);
  const selectedOffer =
    offers.find((offer, index) => offerId(offer, index) === selectedId) ??
    visibleOffers[0] ??
    null;
  const totalOffers = offers.length;
  const familyCounts = useMemo(() => {
    const counts = new Map<string, number>();
    offers.forEach((offer) => {
      const family = offerField(offer, ["productFamily", "family", "familyName"]);
      if (family) counts.set(family, (counts.get(family) ?? 0) + 1);
    });
    return Array.from(counts, ([name, count]) => ({ name, count })).slice(0, 9);
  }, [offers]);
  const statusCounts = useMemo(() => {
    const counts = new Map<string, number>();
    offers.forEach((offer) => {
      const status = offerField(offer, ["status", "poStatus", "lifecycleStatus"]);
      if (status) counts.set(status, (counts.get(status) ?? 0) + 1);
    });
    return Array.from(counts, ([name, count]) => ({ name, count })).slice(0, 8);
  }, [offers]);
  const activeOfferCount = useMemo(
    () =>
      offers.filter(
        (offer) =>
          offerField(offer, ["status", "poStatus", "lifecycleStatus"]).toLocaleLowerCase() ===
          "active",
      ).length,
    [offers],
  );
  const section = view ?? internalSection;

  function applyFilters() {
    setPage(0);
    setSelectedId(null);
    setFilters({ ...draft, offerId: filters.offerId, externalOfferId: filters.externalOfferId });
    setInternalSection("offers");
  }

  function clearFilters() {
    setDraft(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    setAdvancedFilterOpen(false);
    setPage(0);
    setSelectedId(null);
    setInternalSection("offers");
  }

  function applyAdvancedFilters() {
    setFilters((current) => ({
      ...current,
      offerId: draft.offerId?.trim() ?? "",
      externalOfferId: draft.externalOfferId?.trim() ?? "",
    }));
    setAdvancedFilterOpen(false);
    setPage(0);
    setSelectedId(null);
  }

  function showDashboard() {
    setInternalSection("dashboard");
    setSidebarOpen(false);
  }

  function showOffers() {
    setInternalSection("offers");
    setSidebarOpen(false);
  }

  function openCreate() {
    saveMutation.reset();
    setEditingOffer(null);
    setDuplicatingOffer(false);
    setEditorOpen(true);
  }

  function openEdit() {
    if (!selectedOffer) return;
    saveMutation.reset();
    setEditingOffer(selectedOffer);
    setDuplicatingOffer(false);
    setEditorOpen(true);
  }

  function openDuplicate() {
    if (!selectedOffer) return;
    saveMutation.reset();
    const duplicate = { ...selectedOffer };
    for (const key of ["offerId", "offerID", "externalId", "externalOfferId", "offerCode"]) {
      delete duplicate[key];
    }
    const attributes =
      selectedOffer.attributes && isRecord(selectedOffer.attributes)
        ? { ...selectedOffer.attributes }
        : {};
    for (const key of ["offerId", "offerID", "externalId", "externalOfferId", "offerCode"]) {
      delete attributes[key];
    }
    setEditingOffer({
      ...duplicate,
      name: `${offerField(selectedOffer, ["name", "poName"])} (Copy)`,
      status: "Draft",
      attributes,
    });
    setDuplicatingOffer(true);
    setEditorOpen(true);
  }

  function confirmDelete() {
    if (!selectedOffer) return;
    const name = offerField(selectedOffer, ["name"]);
    if (window.confirm(t("offers.confirmDelete", { name }))) {
      deleteMutation.mutate(offerId(selectedOffer, 0));
    }
  }

  const stats = [
    {
      label: t("stats.offers"),
      value: query.isSuccess ? totalOffers.toLocaleString() : "—",
      note: t("stats.localRecords"),
      color: "green",
      icon: <Package size={17} />,
    },
    {
      label: t("stats.activeOffers"),
      value: query.isSuccess ? activeOfferCount.toLocaleString() : "—",
      note: query.isSuccess ? t("stats.localRecords") : t("stats.waiting"),
      color: "blue",
      icon: <Activity size={17} />,
    },
    {
      label: t("stats.families"),
      value: query.isSuccess ? familyCounts.length.toLocaleString() : "—",
      note: t("stats.statusSummary"),
      color: "yellow",
      icon: <Grid2X2 size={17} />,
    },
    {
      label: t("stats.statuses"),
      value: query.isSuccess ? statusCounts.length.toLocaleString() : "—",
      note: t("stats.statusSummary"),
      color: "purple",
      icon: <ShieldCheck size={17} />,
    },
  ];
  const Main = embedded ? "div" : "main";

  return (
    <div className={embedded ? "catalog-dashboard-embedded" : "portal-shell"}>
      {!embedded && sidebarOpen && (
        <button
          aria-label={t("sidebar.close")}
          className="mobile-backdrop"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      {!embedded && (
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <span />
          </span>
          <span className="brand-name">{t("brand")}</span>
          <span className="brand-locale">ኢትዮጵያ</span>
        </div>
        <nav className="side-nav" aria-label={t("sidebar.navigation")}>
          <button
            className={`nav-item ${section === "dashboard" ? "nav-active" : ""}`}
            onClick={showDashboard}
          >
            <LayoutDashboard size={17} />
            <span>{t("sidebar.dashboard")}</span>
          </button>
          <Link className="nav-item no-underline" href={`/${locale}`}>
            <Home size={17} />
            <span>{t("sidebar.home")}</span>
          </Link>
          <button
            aria-expanded={catalogOpen}
            className={`nav-item ${section === "offers" ? "nav-active" : ""}`}
            onClick={() => {
              setCatalogOpen((open) => !open);
              showOffers();
            }}
          >
            <Grid2X2 size={17} />
            <span>{t("sidebar.productCatalog")}</span>
            {catalogOpen ? <ChevronDown className="nav-tail" size={16} /> : <ChevronRight className="nav-tail" size={16} />}
          </button>
          {catalogOpen && (
            <div className="nav-submenu">
              <button className="nav-subitem nav-subitem-active" onClick={showOffers}>
                <span className="nav-subline" />
                {t("sidebar.productOffer")}
              </button>
              <span className="nav-subitem nav-disabled">{t("sidebar.productSpecification")}</span>
              <span className="nav-subitem nav-disabled">{t("sidebar.productFamily")}</span>
              <span className="nav-subitem nav-disabled">{t("sidebar.approval")}</span>
              <span className="nav-subitem nav-disabled">{t("sidebar.offerGroup")}</span>
            </div>
          )}
          <span className="nav-item nav-muted nav-disabled">
            <FileChartColumn size={17} />
            <span>{t("sidebar.productReference")}</span>
            <ChevronRight className="nav-tail" size={16} />
          </span>
          <span className="nav-item nav-muted nav-disabled">
            <ShieldCheck size={17} />
            <span>{t("sidebar.loginApproval")}</span>
          </span>
          <span className="nav-item nav-muted nav-disabled">
            <FileText size={17} />
            <span>{t("sidebar.auditInfo")}</span>
          </span>
          <span className="nav-item nav-muted nav-disabled">
            <Settings size={17} />
            <span>{t("sidebar.configuration")}</span>
            <ChevronRight className="nav-tail" size={16} />
          </span>
          <span className="nav-item nav-muted nav-disabled">
            <SlidersHorizontal size={17} />
            <span>{t("sidebar.provider")}</span>
            <ChevronRight className="nav-tail" size={16} />
          </span>
        </nav>
        <div className="sidebar-bottom">
          <CircleHelp size={15} />
          <span>{t("sidebar.localCatalog")}</span>
        </div>
      </aside>
      )}

      <Main className="main-area">
        {!embedded && (
        <header className="topbar">
          <button
            aria-label={t("sidebar.open")}
            className="icon-button mobile-menu"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={20} />
          </button>
          <h1>{section === "dashboard" ? t("dashboard.title") : t("offers.title")}</h1>
          <div className="topbar-actions">
            <button aria-label={t("header.notifications")} className="icon-button" disabled title={t("header.sampleControl")}>
              <Bell size={17} />
            </button>
            <button
              aria-label={t("header.refresh")}
              className={`icon-button ${query.isFetching ? "spinning" : ""}`}
              onClick={() => void query.refetch()}
            >
              <RefreshCw size={18} />
            </button>
            <button aria-label={t("header.user")} className="icon-button user-button" disabled title={t("header.sampleControl")}>
              <UserRound size={17} />
            </button>
            <ModeToggle className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white" />
          </div>
        </header>
        )}

        <div className="content-area">
          {section === "dashboard" && (
            <>
              <section className="dashboard-hero">
                <div className="dashboard-hero-copy">
                  <span className="dashboard-eyebrow">
                    <Activity size={14} />
                    {t("dashboard.overview")}
                  </span>
                  <h2>{t("dashboard.headline")}</h2>
                  <p>{t("dashboard.description")}</p>
                  <Link className="dashboard-hero-link" href={`/${locale}/product-offers`}>
                    {t("dashboard.viewOffers")}
                    <ArrowUpRight size={16} />
                  </Link>
                </div>
                <div className="dashboard-hero-art" aria-hidden="true">
                  <div className="dashboard-orbit dashboard-orbit-outer" />
                  <div className="dashboard-orbit dashboard-orbit-inner" />
                  <span className="dashboard-hero-mark"><Package size={30} /></span>
                  <span className="dashboard-spark dashboard-spark-one" />
                  <span className="dashboard-spark dashboard-spark-two" />
                </div>
                <div className="dashboard-hero-meta">
                  <span className="dashboard-live-dot" />
                  <span>{t("dashboard.dateRange")}</span>
                </div>
              </section>

              <section aria-label={t("dashboard.summary")} className="stats-grid dashboard-stats-grid">
                {stats.map((stat) => (
                  <article className={`stat-card stat-${stat.color}`} key={stat.label}>
                    <div className="stat-top">
                      <span>{stat.label}</span>
                      <span className="stat-icon">{stat.icon}</span>
                    </div>
                    <strong>{stat.value}</strong>
                    <small>{stat.note}</small>
                  </article>
                ))}
              </section>
            </>
          )}

          {section === "dashboard" && (
            <section aria-label={t("dashboard.charts")} className="charts-grid">
              <article className="panel chart-card dashboard-chart-card">
                <div className="panel-heading">
                  <div>
                    <h2>{t("charts.offersByFamily")}</h2>
                    <p>{t("charts.localRecords")}</p>
                  </div>
                  <button className="more-button" aria-label={t("charts.options")} disabled title={t("header.sampleControl")}>···</button>
                </div>
                {familyCounts.length ? (
                  <div className="chart-area">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={familyCounts} margin={{ top: 8, right: 12, left: -20, bottom: 10 }}>
                        <CartesianGrid stroke="#edf0ee" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#7b8580" }} interval={0} angle={-26} textAnchor="end" height={62} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#87918c" }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#13a857" radius={[4, 4, 0, 0]} maxBarSize={34} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <ChartEmpty text={query.isError ? t("states.chartError") : t("states.noFamilyData")} />
                )}
              </article>
              <article className="panel chart-card dashboard-chart-card">
                <div className="panel-heading">
                  <div>
                    <h2>{t("charts.offerStatus")}</h2>
                    <p>{t("charts.localRecords")}</p>
                  </div>
                  <button className="more-button" aria-label={t("charts.options")} disabled title={t("header.sampleControl")}>···</button>
                </div>
                {statusCounts.length ? (
                  <div className="chart-area">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={statusCounts} margin={{ top: 8, right: 12, left: -20, bottom: 10 }}>
                        <CartesianGrid stroke="#edf0ee" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#7b8580" }} interval={0} angle={-18} textAnchor="end" height={50} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#87918c" }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#f3b800" radius={[4, 4, 0, 0]} maxBarSize={34} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <ChartEmpty text={query.isError ? t("states.chartError") : t("states.noStatusData")} />
                )}
              </article>
            </section>
          )}

          {section === "offers" && <section className="panel catalog-panel" id="offers">
            <div className="catalog-heading">
              <div>
                <div className="section-title-row">
                  <h2>{t("offers.title")}</h2>
                  <span className="live-tag"><span />{t("offers.localTag")}</span>
                </div>
                <p>{t("offers.subtitle")}</p>
              </div>
              <div className="catalog-heading-actions">
                <Button
                  className="subtle-button"
                  onClick={() => void query.refetch()}
                  size="sm"
                  variant="outline"
                >
                  <RefreshCw size={14} className={query.isFetching ? "spinning" : ""} />
                  {t("offers.refresh")}
                </Button>
              </div>
            </div>

            <div className="filters-box product-offer-filters">
              <FilterSelect
                label={t("filters.customerType")}
                onChange={(value) => setDraft({ ...draft, customerType: value })}
                options={uniqueOfferValues(offers, ["customerType"], ["Enterprise", "Residential"])}
                value={draft.customerType ?? ""}
              />
              <FilterSelect
                label={t("filters.productFamily")}
                onChange={(value) => setDraft({ ...draft, family: value })}
                options={Array.from(new Set([
                  ...uniqueOfferValues(offers, ["productFamily", "family", "familyName"]),
                  ...(groupsQuery.data ?? []).map((group) => group.productFamily ?? ""),
                ])).filter(Boolean).sort()}
                value={draft.family ?? ""}
              />
              <FilterSelect
                label={t("filters.productOfferGroup")}
                onChange={(value) => setDraft({ ...draft, productOfferGroup: value })}
                options={(groupsQuery.data ?? []).map((group) => group.name)}
                value={draft.productOfferGroup ?? ""}
              />
              <FilterSelect
                label={t("filters.productOfferSubGroup")}
                onChange={(value) => setDraft({ ...draft, productOfferSubGroup: value })}
                options={uniqueOfferValues(
                  offers,
                  ["poSubGroup", "productOfferSubGroup", "subGroup"],
                  ["Subgroup1", "Subgroup2"],
                )}
                value={draft.productOfferSubGroup ?? ""}
              />
              <FilterSelect
                label={t("filters.partnerName")}
                onChange={(value) => setDraft({ ...draft, partnerName: value })}
                options={uniqueOfferValues(offers, ["partnerName"])}
                value={draft.partnerName ?? ""}
              />
              <div className="filter-actions">
                <Button className="clear-button" onClick={clearFilters} size="sm" variant="outline">
                  {t("filters.clear")}
                </Button>
                <Button className="apply-button" onClick={applyFilters} size="sm">
                  {t("filters.apply")}
                </Button>
              </div>
            </div>
            <div className="advanced-filter-toggle">
              <Button
                onClick={() => setAdvancedFilterOpen((open) => !open)}
                size="sm"
                variant="outline"
              >
                <SlidersHorizontal size={14} />
                {t("offers.advancedFilter")}
              </Button>
            </div>
            {advancedFilterOpen && (
              <div className="advanced-filter-panel">
                <FilterInput
                  label={t("filters.offerId")}
                  onChange={(value) => setDraft({ ...draft, offerId: value })}
                  placeholder={t("filters.enterId")}
                  value={draft.offerId ?? ""}
                />
                <FilterInput
                  label={t("filters.externalOfferId")}
                  onChange={(value) => setDraft({ ...draft, externalOfferId: value })}
                  placeholder={t("filters.enterId")}
                  value={draft.externalOfferId ?? ""}
                />
                <div className="filter-actions">
                  <Button
                    className="clear-button"
                    onClick={() => {
                      setDraft((current) => ({ ...current, offerId: "", externalOfferId: "" }));
                      setFilters((current) => ({ ...current, offerId: "", externalOfferId: "" }));
                    }}
                    size="sm"
                    variant="outline"
                  >
                    {t("filters.clearAdvanced")}
                  </Button>
                  <Button className="apply-button" onClick={applyAdvancedFilters} size="sm">
                    {t("filters.apply")}
                  </Button>
                </div>
              </div>
            )}

            {(query.isError || saveMutation.isError || deleteMutation.isError) && (
              <div className="error-banner" role="alert">
                <span>
                  {query.isError
                    ? query.error.message
                    : saveMutation.error?.message ?? deleteMutation.error?.message}
                </span>
                {query.isError && <button onClick={() => void query.refetch()}>{t("states.retry")}</button>}
              </div>
            )}

            <div className="catalog-body">
              <div className="offer-list">
                <div className="offer-list-toolbar">
                  <span className="list-count">
                    {t("offers.allOffers")} <b>{query.isSuccess ? totalOffers : "—"}</b>
                  </span>
                  <SearchInput
                    onChange={(value) => {
                      setSearch(value);
                      setPage(0);
                      setSelectedId(null);
                    }}
                    placeholder={t("offers.search")}
                    value={search}
                  />
                  <Button onClick={openCreate} size="sm" variant="outline">
                    <Plus size={14} />
                    {t("offers.create")}
                  </Button>
                </div>

                {query.isLoading ? (
                  <div className="state-box"><span className="loader" />{t("states.loading")}</div>
                ) : query.isError ? (
                  <div className="state-box">{t("states.loadFailed")}</div>
                ) : visibleOffers.length === 0 ? (
                  <div className="state-box">{t("states.noOffers")}</div>
                ) : (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("table.offerId")}</TableHead>
                          <TableHead>{t("table.externalOfferId")}</TableHead>
                          <TableHead>{t("table.offer")}</TableHead>
                          <TableHead>{t("table.family")}</TableHead>
                          <TableHead>{t("table.status")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {visibleOffers.map((offer) => {
                          const originalIndex = offers.indexOf(offer);
                          const id = offerId(offer, originalIndex);
                          const code = offerField(offer, ["offerId", "offerID", "offerCode", "id"]);
                          const externalCode = offerField(offer, ["externalOfferId", "externalId"]);
                          const name = offerField(offer, ["name", "poName", "productOfferingName", "productName"]);
                          const family = offerField(offer, ["productFamily", "family", "familyName"]);
                          const status = offerField(offer, ["status", "poStatus", "lifecycleStatus"]);
                          const rowSelected =
                            id === (selectedId ?? offerId(visibleOffers[0], offers.indexOf(visibleOffers[0])));
                          return (
                            <TableRow
                              aria-selected={rowSelected}
                              className={rowSelected ? "ui-table-row-selected" : undefined}
                              key={`${id}-${originalIndex}`}
                              onClick={() => setSelectedId(id)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault();
                                  setSelectedId(id);
                                }
                              }}
                              tabIndex={0}
                            >
                              <TableCell>{code || "—"}</TableCell>
                              <TableCell>{externalCode || "—"}</TableCell>
                              <TableCell className="offer-name-cell">
                                {name || t("offers.unnamed")}
                              </TableCell>
                              <TableCell>{family || t("offers.familyUnavailable")}</TableCell>
                              <TableCell>
                                {status ? (
                                  <span
                                    className={`status-chip ${status.toLowerCase() === "active" ? "status-active" : "status-neutral"}`}
                                  >
                                    {status}
                                  </span>
                                ) : (
                                  "—"
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                    <div className="table-pagination-row">
                      <label className="page-size-control">
                        <span>{t("offers.rowsPerPage")}</span>
                        <Select
                          onValueChange={(value) => {
                            setPageSize(Number(value));
                            setPage(0);
                            setSelectedId(null);
                          }}
                          value={String(pageSize)}
                        >
                          <SelectTrigger
                            aria-label={t("offers.rowsPerPage")}
                            className="page-size-select"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[8, 16, 32].map((size) => (
                              <SelectItem key={size} value={String(size)}>
                                {size}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </label>
                      <PaginationBar
                        label={t("offers.pagination")}
                        nextLabel={t("offers.next")}
                        onPage={(nextPage) => {
                          setPage(nextPage);
                          setSelectedId(null);
                        }}
                        page={page}
                        pageSize={pageSize}
                        previousLabel={t("offers.previous")}
                        rangeLabel={t("offers.pageRange", {
                          start: page * pageSize + 1,
                          end: Math.min(matchedOffers.length, (page + 1) * pageSize),
                          total: matchedOffers.length,
                        })}
                        total={matchedOffers.length}
                      />
                    </div>
                  </>
                )}
              </div>

              <OfferDetail
                deleting={deleteMutation.isPending}
                offer={selectedOffer}
                onDuplicate={openDuplicate}
                onDelete={confirmDelete}
                onEdit={openEdit}
              />
            </div>
          </section>}
          <footer className="page-footer">
            <span>{t("footer.disclaimer")}</span>
            <span>{t("footer.source")}</span>
          </footer>
        </div>
      </Main>
      <Dialog
        onOpenChange={(open) => {
          setEditorOpen(open);
          if (!open) {
            setEditingOffer(null);
            setDuplicatingOffer(false);
          }
        }}
        open={editorOpen}
      >
        <DialogContent className="offer-editor-dialog">
          <DialogHeader>
            <DialogTitle>
              {t(duplicatingOffer ? "editor.duplicateTitle" : editingOffer ? "editor.editTitle" : "editor.createTitle")}
            </DialogTitle>
            <DialogDescription>{t("editor.description")}</DialogDescription>
          </DialogHeader>
          <OfferEditor
            key={editingOffer ? `${duplicatingOffer ? "duplicate-" : ""}${offerId(editingOffer, 0)}` : "new"}
            defaultGroupName={
              offerField(editingOffer ?? {}, ["productOfferGroup", "poGroup"]) ||
              filters.productOfferGroup ||
              groupsQuery.data?.[0]?.name ||
              ""
            }
            offer={editingOffer}
            offerGroups={groupsQuery.data ?? []}
            offerNames={allOffers.map((offer) => offerField(offer, ["name", "poName"])).filter(Boolean)}
            productSpecificationOptions={Array.from(new Set(
              allOffers.map((offer) => offerField(offer, ["productSpecification"])).filter(Boolean),
            ))}
            onCancel={() => setEditorOpen(false)}
            onSave={(values) => saveMutation.mutateAsync({
              id: editingOffer && !duplicatingOffer ? offerId(editingOffer, 0) : undefined,
              values,
            })}
            saving={saveMutation.isPending}
          />
          {saveMutation.isError && <p className="form-error" role="alert">{saveMutation.error.message}</p>}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FilterInput({
  label,
  value,
  placeholder,
  onChange,
}: Readonly<{
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}>) {
  return (
    <label className="filter-field">
      <span>{label}</span>
      <Input
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        value={value}
      />
    </label>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: Readonly<{
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}>) {
  const t = useTranslations("catalog");
  return (
    <label className="filter-field">
      <span>{label}</span>
      <select
        aria-label={label}
        className="offer-filter-select"
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option value="">{t("filters.any")}</option>
        {options.map((option) => (
          <option key={option} value={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

function uniqueOfferValues(
  offers: Record<string, JsonValue>[],
  candidates: string[],
  examples: string[] = [],
): string[] {
  return Array.from(new Set([
    ...examples,
    ...offers.map((offer) => offerField(offer, candidates)).filter(Boolean),
  ])).sort((left, right) => left.localeCompare(right));
}

type EligibleProductForm = {
  poName: string;
  minQty: string;
  maxQty: string;
};

type EligibleSubGroupForm = {
  id?: string;
  name: string;
  poType: string;
  minQty: string;
  maxQty: string;
  products: EligibleProductForm[];
};

type EligibleOfferForm = {
  groupName: string;
  poType: string;
  minQty: string;
  maxQty: string;
  eligibilityType: string;
  groupType: string;
  hasSubGroup: boolean;
  subGroups: EligibleSubGroupForm[];
  products: EligibleProductForm[];
};

type AvailabilityIfCondition = {
  parameter: string;
  value: string;
};

type OfferAvailabilityForm = {
  conditions: AvailabilityIfCondition[];
  isAvailable: boolean;
  disclaimer: string;
  offerPreference: string;
  startDate: string;
  preferredOffer: boolean;
  endDate: string;
  sortingPreference: string;
};

type ProductOfferPriceForm = {
  priceId?: string;
  priceMode: string;
  priceCategory: string;
  priceName: string;
  price: string;
};

const CONTEXT_PARAMETER_OPTIONS = [
  "Biller Profile",
  "CSR Location",
  "Service Type",
  "Bandwidth",
];
const CONTEXT_PARAMETER_VALUES: Record<string, string[]> = {
  "Biller Profile": ["Atheeb Invoice", "Atheed Statement"],
  "Service Type": ["FWALTE"],
  Bandwidth: ["50Mbps"],
};

function emptyEligibleOffer(): EligibleOfferForm {
  return {
    groupName: "",
    poType: "",
    minQty: "",
    maxQty: "",
    eligibilityType: "",
    groupType: "",
    hasSubGroup: false,
    subGroups: [],
    products: [{ poName: "", minQty: "", maxQty: "" }],
  };
}

function emptySubGroup(): EligibleSubGroupForm {
  return {
    name: "",
    poType: "",
    minQty: "",
    maxQty: "",
    products: [{ poName: "", minQty: "", maxQty: "" }],
  };
}

function emptyAvailabilityCondition(): AvailabilityIfCondition {
  return { parameter: "", value: "" };
}

function emptyAvailability(): OfferAvailabilityForm {
  return {
    conditions: [emptyAvailabilityCondition()],
    isAvailable: true,
    disclaimer: "",
    offerPreference: "",
    startDate: new Date().toISOString().slice(0, 10),
    preferredOffer: false,
    endDate: "",
    sortingPreference: "",
  };
}

function emptyProductOfferPrice(): ProductOfferPriceForm {
  return { priceMode: "", priceCategory: "", priceName: "", price: "" };
}

function readEligibleOffers(value: JsonValue | undefined): EligibleOfferForm[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((item) => {
    const products = Array.isArray(item.products) ? item.products.filter(isRecord) : [];
    return {
      groupName: typeof item.groupName === "string" ? item.groupName : "",
      poType: typeof item.poType === "string" ? item.poType : "",
      minQty: typeof item.minQty === "string" || typeof item.minQty === "number" ? String(item.minQty) : "",
      maxQty: typeof item.maxQty === "string" || typeof item.maxQty === "number" ? String(item.maxQty) : "",
      eligibilityType: typeof item.eligibilityType === "string" ? item.eligibilityType : "",
      groupType: typeof item.groupType === "string" ? item.groupType : "",
      hasSubGroup: item.hasSubGroup === true,
      subGroups: Array.isArray(item.subGroups)
        ? item.subGroups.filter(isRecord).map((subGroup) => ({
            ...(typeof subGroup.id === "string" ? { id: subGroup.id } : {}),
            name: typeof subGroup.name === "string" ? subGroup.name : "",
            poType: typeof subGroup.poType === "string" ? subGroup.poType : "",
            minQty:
              typeof subGroup.minQty === "string" || typeof subGroup.minQty === "number"
                ? String(subGroup.minQty)
                : "",
            maxQty:
              typeof subGroup.maxQty === "string" || typeof subGroup.maxQty === "number"
                ? String(subGroup.maxQty)
                : "",
            products: Array.isArray(subGroup.products)
              ? subGroup.products.filter(isRecord).map((product) => ({
                  poName: typeof product.poName === "string" ? product.poName : "",
                  minQty:
                    typeof product.minQty === "string" || typeof product.minQty === "number"
                      ? String(product.minQty)
                      : "",
                  maxQty:
                    typeof product.maxQty === "string" || typeof product.maxQty === "number"
                      ? String(product.maxQty)
                      : "",
                }))
              : [],
          }))
        : [],
      products: products.map((product) => ({
        poName: typeof product.poName === "string" ? product.poName : "",
        minQty:
          typeof product.minQty === "string" || typeof product.minQty === "number"
            ? String(product.minQty)
            : "",
        maxQty:
          typeof product.maxQty === "string" || typeof product.maxQty === "number"
            ? String(product.maxQty)
            : "",
      })),
    };
  });
}

function readAvailability(value: JsonValue | undefined): OfferAvailabilityForm[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((item) => ({
    conditions: Array.isArray(item.conditions)
      ? item.conditions.filter(isRecord).map((condition) => ({
          parameter: typeof condition.parameter === "string" ? condition.parameter : "",
          value: typeof condition.value === "string" ? condition.value : "",
        }))
      : [],
    isAvailable: item.isAvailable !== false,
    disclaimer: typeof item.disclaimer === "string" ? item.disclaimer : "",
    offerPreference: typeof item.offerPreference === "string" ? item.offerPreference : "",
    startDate: typeof item.startDate === "string" ? item.startDate : "",
    preferredOffer: item.preferredOffer === true,
    endDate: typeof item.endDate === "string" ? item.endDate : "",
    sortingPreference:
      typeof item.sortingPreference === "string" || typeof item.sortingPreference === "number"
        ? String(item.sortingPreference)
        : "",
  }));
}

function readProductOfferPrices(value: JsonValue | undefined): ProductOfferPriceForm[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((item) => ({
    ...(typeof item.priceId === "string" ? { priceId: item.priceId } : {}),
    priceMode: typeof item.priceMode === "string" ? item.priceMode : "",
    priceCategory: typeof item.priceCategory === "string" ? item.priceCategory : "",
    priceName: typeof item.priceName === "string" ? item.priceName : "",
    price:
      typeof item.price === "number" || typeof item.price === "string"
        ? String(item.price)
        : "",
  }));
}

function quantityValue(value: string): number | null {
  const trimmed = value.trim();
  return trimmed ? Number(trimmed) : null;
}

function subGroupFormFromSaved(value: EligibleOfferSubGroup): EligibleSubGroupForm {
  return {
    id: value.id,
    name: value.name,
    poType: value.poType,
    minQty: value.minQty === null ? "" : String(value.minQty),
    maxQty: value.maxQty === null ? "" : String(value.maxQty),
    products: value.products.map((product) => ({
      poName: product.poName,
      minQty: product.minQty === null ? "" : String(product.minQty),
      maxQty: product.maxQty === null ? "" : String(product.maxQty),
    })),
  };
}

function isValidQuantityRange(minimum: string, maximum: string): boolean {
  return !minimum.trim() || !maximum.trim() || Number(minimum) <= Number(maximum);
}

function serializeEligibleOffers(eligibleOffers: EligibleOfferForm[]): JsonValue[] {
  return eligibleOffers.map((eligible) => ({
    groupName: eligible.groupName,
    poType: eligible.poType,
    minQty: quantityValue(eligible.minQty),
    maxQty: quantityValue(eligible.maxQty),
    eligibilityType: eligible.eligibilityType,
    groupType: eligible.groupType,
    hasSubGroup: eligible.hasSubGroup,
    subGroups: eligible.subGroups.map((subGroup) => ({
      ...(subGroup.id ? { id: subGroup.id } : {}),
      name: subGroup.name,
      poType: subGroup.poType,
      minQty: quantityValue(subGroup.minQty),
      maxQty: quantityValue(subGroup.maxQty),
      products: subGroup.products.map((product) => ({
        poName: product.poName,
        minQty: quantityValue(product.minQty),
        maxQty: quantityValue(product.maxQty),
      })),
    })),
    products: eligible.products.map((product) => ({
      poName: product.poName,
      minQty: quantityValue(product.minQty),
      maxQty: quantityValue(product.maxQty),
    })),
  }));
}

function serializeAvailability(conditions: OfferAvailabilityForm[]): JsonValue[] {
  return conditions.map((condition) => ({
    conditions: condition.conditions.map((item) => ({
      parameter: item.parameter,
      value: item.value,
    })),
    isAvailable: condition.isAvailable,
    disclaimer: condition.disclaimer,
    offerPreference: condition.offerPreference,
    startDate: condition.startDate,
    preferredOffer: condition.preferredOffer,
    endDate: condition.endDate,
    sortingPreference: quantityValue(condition.sortingPreference),
  }));
}

function serializeProductOfferPrices(prices: ProductOfferPriceForm[]): JsonValue[] {
  return prices.map((price) => ({
    ...(price.priceId ? { priceId: price.priceId } : {}),
    priceMode: price.priceMode,
    priceCategory: price.priceCategory,
    priceName: price.priceName,
    price: quantityValue(price.price),
  }));
}

async function fileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("The selected image could not be read."));
    };
    reader.onerror = () => reject(new Error("The selected image could not be read."));
    reader.readAsDataURL(file);
  });
}

function OfferEditor({
  offer,
  offerGroups,
  offerNames,
  productSpecificationOptions,
  defaultGroupName,
  onSave,
  onCancel,
  saving,
}: Readonly<{
  offer: Record<string, JsonValue> | null;
  offerGroups: ProductOfferGroup[];
  offerNames: string[];
  productSpecificationOptions: string[];
  defaultGroupName: string;
  onSave: (values: ProductOfferInput) => Promise<unknown>;
  onCancel: () => void;
  saving: boolean;
}>) {
  const locale = useLocale();
  const t = useTranslations("catalog");
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const attributes = offer && isRecord(offer.attributes) ? offer.attributes : {};
  const [productSpecificationName, setProductSpecificationName] = useState(
    offerField(offer ?? {}, ["productSpecification"]),
  );
  const [eligibleOffers, setEligibleOffers] = useState<EligibleOfferForm[]>(
    () => readEligibleOffers(attributes.eligibleOffers),
  );
  const [eligibleEditorIndex, setEligibleEditorIndex] = useState<number | null>(null);
  const [subGroupEditor, setSubGroupEditor] = useState<{
    eligibleIndex: number;
    subGroupIndex: number | null;
  } | null>(null);
  const [subGroupDraft, setSubGroupDraft] = useState<EligibleSubGroupForm>(emptySubGroup());
  const [subGroupError, setSubGroupError] = useState<string | null>(null);
  const [availabilityConditions, setAvailabilityConditions] = useState<OfferAvailabilityForm[]>(
    () => readAvailability(attributes.offerAvailability),
  );
  const [availabilityEditorIndex, setAvailabilityEditorIndex] = useState<number | null>(null);
  const [availabilityDraft, setAvailabilityDraft] = useState<OfferAvailabilityForm>(emptyAvailability());
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [productOfferPrices, setProductOfferPrices] = useState<ProductOfferPriceForm[]>(
    () => readProductOfferPrices(attributes.productOfferPrices),
  );
  const [priceEditorIndex, setPriceEditorIndex] = useState<number | null>(null);
  const [priceDraft, setPriceDraft] = useState<ProductOfferPriceForm>(emptyProductOfferPrice());
  const [priceError, setPriceError] = useState<string | null>(null);
  const [approvalAction, setApprovalAction] = useState(
    offerField(offer ?? {}, ["status"]).toLocaleLowerCase() === "intermediate"
      ? "Intermediate"
      : "Direct Approve",
  );
  const [actionDialogOpen, setActionDialogOpen] = useState(false);
  const [pendingOfferValues, setPendingOfferValues] = useState<ProductOfferInput | null>(null);
  const subGroupsQuery = useQuery({
    queryKey: ["catalog", "eligible-offer-subgroups"],
    queryFn: fetchEligibleOfferSubGroups,
    staleTime: 30_000,
  });
  const priceCatalogQuery = useQuery({
    queryKey: ["catalog", "product-offer-prices"],
    queryFn: fetchProductOfferPrices,
    staleTime: 30_000,
  });
  const priceOptions = priceCatalogQuery.data ?? [];
  const saveSubGroupMutation = useMutation({
    mutationFn: ({ id, input }: { id?: string; input: EligibleOfferSubGroupInput }) =>
      id ? updateEligibleOfferSubGroup(id, input) : createEligibleOfferSubGroup(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["catalog", "eligible-offer-subgroups"] }),
  });
  const deleteSubGroupMutation = useMutation({
    mutationFn: deleteEligibleOfferSubGroup,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["catalog", "eligible-offer-subgroups"] }),
  });
  const groupName =
    offerField(offer ?? {}, ["productOfferGroup", "poGroup"]) ||
    defaultGroupName ||
    offerGroups[0]?.name ||
    "";
  const reusableSubGroups = useMemo(() => {
    return (subGroupsQuery.data ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      poType: item.poType,
      minQty: item.minQty === null ? "" : String(item.minQty),
      maxQty: item.maxQty === null ? "" : String(item.maxQty),
      products: item.products.map((product) => ({
        poName: product.poName,
        minQty: product.minQty === null ? "" : String(product.minQty),
        maxQty: product.maxQty === null ? "" : String(product.maxQty),
      })),
    }));
  }, [subGroupsQuery.data]);
  const specificationDetails = isRecord(attributes.productSpecificationDetails)
    ? attributes.productSpecificationDetails
    : {};
  const specificationParameters = Array.isArray(specificationDetails.parameters)
    ? specificationDetails.parameters
    : [];
  const specificationCharacteristics = Array.isArray(specificationDetails.characteristics)
    ? specificationDetails.characteristics.filter(isRecord)
    : [];

  async function saveSubGroup() {
    if (!subGroupEditor) return;
    if (!subGroupDraft.name.trim() || !subGroupDraft.poType) {
      setSubGroupError(t("editor.requiredSubGroupFields"));
      return;
    }
    if (
      !isValidQuantityRange(subGroupDraft.minQty, subGroupDraft.maxQty) ||
      subGroupDraft.products.some((product) => !isValidQuantityRange(product.minQty, product.maxQty))
    ) {
      setSubGroupError(t("editor.invalidQtyRange"));
      return;
    }
    if (
      eligibleOffers[subGroupEditor.eligibleIndex]?.subGroups.some((item, index) =>
        index !== subGroupEditor.subGroupIndex &&
        item.name.trim().toLocaleLowerCase() === subGroupDraft.name.trim().toLocaleLowerCase()
      )
    ) {
      setSubGroupError(t("editor.subGroupAlreadyAdded"));
      return;
    }
    const input: EligibleOfferSubGroupInput = {
      name: subGroupDraft.name.trim(),
      poType: subGroupDraft.poType,
      minQty: quantityValue(subGroupDraft.minQty),
      maxQty: quantityValue(subGroupDraft.maxQty),
      products: subGroupDraft.products
        .filter((product) => product.poName.trim())
        .map((product) => ({
          poName: product.poName.trim(),
          minQty: quantityValue(product.minQty),
          maxQty: quantityValue(product.maxQty),
        })),
    };
    try {
      const saved = await saveSubGroupMutation.mutateAsync({ id: subGroupDraft.id, input });
      const value = subGroupFormFromSaved(saved);
      setEligibleOffers((current) =>
        current.map((eligible, index) => {
          if (index !== subGroupEditor.eligibleIndex) return eligible;
          const subGroups = [...eligible.subGroups];
          if (subGroupEditor.subGroupIndex === null) subGroups.push(value);
          else subGroups[subGroupEditor.subGroupIndex] = value;
          return { ...eligible, subGroups };
        }),
      );
      setSubGroupEditor(null);
      setSubGroupError(null);
    } catch (saveError) {
      setSubGroupError(
        saveError instanceof Error ? saveError.message : t("editor.saveSubGroupFailed"),
      );
    }
  }

  function saveAvailabilityCondition() {
    if (
      !availabilityDraft.conditions.length ||
      availabilityDraft.conditions.some((condition) => !condition.parameter || !condition.value) ||
      !availabilityDraft.startDate
    ) {
      setAvailabilityError(t("editor.requiredConditionFields"));
      return;
    }
    if (
      availabilityDraft.endDate &&
      availabilityDraft.endDate < availabilityDraft.startDate
    ) {
      setAvailabilityError(t("editor.invalidConditionDateRange"));
      return;
    }
    setAvailabilityConditions((current) => {
      const next = [...current];
      if (availabilityEditorIndex === null || availabilityEditorIndex < 0) {
        next.push(availabilityDraft);
      } else {
        next[availabilityEditorIndex] = availabilityDraft;
      }
      return next;
    });
    setAvailabilityEditorIndex(null);
    setAvailabilityError(null);
  }

  function saveProductOfferPrice() {
    if (
      !priceDraft.priceMode ||
      !priceDraft.priceCategory ||
      !priceDraft.priceName.trim() ||
      !priceDraft.priceId ||
      !priceDraft.price.trim() ||
      !Number.isFinite(Number(priceDraft.price)) ||
      Number(priceDraft.price) < 0
    ) {
      setPriceError(t("editor.requiredPopFields"));
      return;
    }
    setProductOfferPrices((current) => {
      const next = [...current];
      if (priceEditorIndex === null || priceEditorIndex < 0) next.push(priceDraft);
      else next[priceEditorIndex] = priceDraft;
      return next;
    });
    setPriceEditorIndex(null);
    setPriceError(null);
  }

  function saveEligibleOffer(index: number) {
    const eligible = eligibleOffers[index];
    if (!eligible) return;
    if (!eligible.groupName.trim() || !eligible.poType || !eligible.eligibilityType) {
      setError(t("editor.requiredEligibleFields"));
      return;
    }
    if (
      !isValidQuantityRange(eligible.minQty, eligible.maxQty) ||
      eligible.products.some((product) => !isValidQuantityRange(product.minQty, product.maxQty))
    ) {
      setError(t("editor.invalidQtyRange"));
      return;
    }
    if (subGroupEditor?.eligibleIndex === index) {
      setError(t("editor.saveSubGroupBeforeEligible"));
      return;
    }
    setError(null);
    setEligibleEditorIndex(null);
  }

  async function submitByAction() {
    if (!pendingOfferValues) return;
    const startDate = pendingOfferValues.attributes.startDate;
    const today = new Date().toISOString().slice(0, 10);
    const status =
      approvalAction === "Intermediate"
        ? "Intermediate"
        : typeof startDate === "string" && startDate > today
          ? "Scheduled"
          : "Active";
    try {
      await onSave({ ...pendingOfferValues, status });
      setActionDialogOpen(false);
      setPendingOfferValues(null);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t("editor.saveFailed"));
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (eligibleEditorIndex !== null) {
      setError(t("editor.saveEligibleBeforeNext"));
      return;
    }
    if (availabilityEditorIndex !== null) {
      setError(t("editor.saveConditionBeforeNext"));
      return;
    }
    if (priceEditorIndex !== null) {
      setError(t("editor.savePopBeforeNext"));
      return;
    }
    if (step < 4) {
      setStep((current) => current + 1);
      return;
    }
    if (eligibleOffers.some((eligible) =>
      !isValidQuantityRange(eligible.minQty, eligible.maxQty) ||
      eligible.products.some((product) => !isValidQuantityRange(product.minQty, product.maxQty)) ||
      eligible.subGroups.some((subGroup) =>
        !isValidQuantityRange(subGroup.minQty, subGroup.maxQty) ||
        subGroup.products.some((product) => !isValidQuantityRange(product.minQty, product.maxQty))
      )
    )) {
      setError(t("editor.invalidQtyRange"));
      return;
    }
    const form = new FormData(event.currentTarget);
    let parsedAttributes: unknown;
    try {
      parsedAttributes = JSON.parse(String(form.get("attributes") || "{}"));
    } catch {
      setError(t("editor.invalidAttributes"));
      return;
    }
    if (!isRecord(parsedAttributes)) {
      setError(t("editor.attributesObject"));
      return;
    }
    const managedFields = [
      "offerId",
      "offerID",
      "externalId",
      "externalOfferId",
      "offerCode",
      "poGroup",
      "productOfferGroup",
      "poSubGroup",
      "customerType",
      "partnerName",
      "billingDescription",
      "upcDescription",
      "marketingDescription",
      "productSpecification",
      "poImage",
      "contract",
      "startDate",
      "endDate",
      "isSellable",
      "offerPriority",
      "versionChangeNote",
      "status",
      "eligibleOffers",
      "offerAvailability",
      "productOfferPrices",
    ];
    for (const field of managedFields) {
      delete parsedAttributes[field];
    }
    const fieldAttributes: Record<string, JsonValue> = {
      offerId: String(form.get("offerId") ?? "").trim(),
      externalOfferId: String(form.get("externalOfferId") ?? "").trim(),
      productOfferGroup: String(form.get("productOfferGroup") ?? "").trim(),
      poGroup: String(form.get("productOfferGroup") ?? "").trim(),
      poSubGroup: String(form.get("poSubGroup") ?? "").trim(),
      customerType: String(form.get("customerType") ?? "").trim(),
      partnerName: String(form.get("partnerName") ?? "").trim(),
      upcDescription: String(form.get("upcDescription") ?? "").trim(),
      billingDescription: String(form.get("billingDescription") ?? "").trim(),
      marketingDescription: String(form.get("marketingDescription") ?? "").trim(),
      productSpecification: String(form.get("productSpecification") ?? "").trim(),
      contract: String(form.get("contract") ?? "").trim(),
      startDate: String(form.get("startDate") ?? "").trim(),
      isSellable: String(form.get("isSellable") ?? "no") === "yes",
      offerPriority: String(form.get("offerPriority") ?? "").trim(),
      versionChangeNote: String(form.get("versionChangeNote") ?? "").trim(),
      eligibleOffers: serializeEligibleOffers(eligibleOffers),
      offerAvailability: serializeAvailability(availabilityConditions),
      productOfferPrices: serializeProductOfferPrices(productOfferPrices),
    };
    const selectedImage = form.get("poImage");
    if (selectedImage instanceof File && selectedImage.size > 2_000_000) {
      setError(t("editor.imageTooLarge"));
      return;
    }
    if (selectedImage instanceof File && selectedImage.size > 0) {
      try {
        fieldAttributes.poImage = await fileAsDataUrl(selectedImage);
      } catch (imageError) {
        setError(imageError instanceof Error ? imageError.message : t("editor.imageReadFailed"));
        return;
      }
    } else if (typeof attributes.poImage === "string") {
      fieldAttributes.poImage = attributes.poImage;
    }
    for (const [field, value] of Object.entries(fieldAttributes)) {
      if (
        typeof value === "boolean" ||
        (typeof value === "string" && value) ||
        (Array.isArray(value) && value.length > 0)
      ) {
        parsedAttributes[field] = value;
      }
    }
    const rawPrice = productOfferPrices.find((item) => item.price)?.price ??
      offerField(offer ?? {}, ["price"]);
    const values: ProductOfferInput = {
      name: String(form.get("name") ?? "").trim(),
      productFamily: String(form.get("productFamily") ?? "").trim() || null,
      status: approvalAction === "Intermediate" ? "Intermediate" : "Active",
      price: rawPrice ? Number(rawPrice) : null,
      description: String(form.get("description") ?? "").trim() || null,
      attributes: parsedAttributes,
    };
    setPendingOfferValues(values);
    setActionDialogOpen(true);
  }

  return (
    <form className="offer-editor-form" onSubmit={(event) => void submit(event)}>
      <nav aria-label={t("editor.wizardSteps")} className="offer-wizard-tabs">
        <button aria-current={step === 0 ? "step" : undefined} onClick={() => setStep(0)} type="button">
          {t("editor.basicInfo")}
        </button>
        <button aria-current={step === 1 ? "step" : undefined} onClick={() => setStep(1)} type="button">
          {t("editor.eligibleOffers")}
        </button>
        <button aria-current={step === 2 ? "step" : undefined} onClick={() => setStep(2)} type="button">
          {t("editor.availability")}
        </button>
        <button aria-current={step === 3 ? "step" : undefined} onClick={() => setStep(3)} type="button">
          {t("editor.productOfferPrice")}
        </button>
        <button aria-current={step === 4 ? "step" : undefined} onClick={() => setStep(4)} type="button">
          {t("editor.productCharacteristics")}
        </button>
      </nav>
      <section className="offer-wizard-section" hidden={step !== 0}>
        <h3>{t("editor.basicDetails")}</h3>
        <div className="editor-grid offer-basic-grid">
          <label className="editor-field">
            <span>{t("editor.name")} *</span>
            <Input
              autoFocus
              defaultValue={offerField(offer ?? {}, ["name", "poName"])}
              maxLength={160}
              name="name"
              required
            />
          </label>
          <label className="editor-field">
            <span>{t("editor.group")}</span>
            <select defaultValue={groupName} name="productOfferGroup" required>
              <option value="">{t("filters.any")}</option>
              {offerGroups.map((group) => (
                <option key={group.id} value={group.name}>{group.name}</option>
              ))}
              {groupName && !offerGroups.some((group) => group.name === groupName) && (
                <option value={groupName}>{groupName}</option>
              )}
            </select>
          </label>
          <label className="editor-field">
            <span>{t("editor.subGroup")}</span>
            <select
              defaultValue={offerField(offer ?? {}, ["poSubGroup"])}
              name="poSubGroup"
            >
              <option value="">{t("filters.any")}</option>
              {["Subgroup1", "Subgroup2"].map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="editor-field">
            <span>{t("editor.family")}</span>
            <Input
              defaultValue={
                offerField(offer ?? {}, ["productFamily"]) ||
                offerGroups.find((group) => group.name === groupName)?.productFamily ||
                ""
              }
              maxLength={120}
              name="productFamily"
            />
          </label>
          <label className="editor-field">
            <span>{t("editor.offerId")} *</span>
            <Input
              defaultValue={offerField(offer ?? {}, ["offerId", "offerID", "offerCode"])}
              maxLength={80}
              name="offerId"
              required
            />
          </label>
          <label className="editor-field">
            <span>{t("editor.externalOfferId")}</span>
            <Input
              defaultValue={offerField(offer ?? {}, ["externalOfferId", "externalId"])}
              maxLength={80}
              name="externalOfferId"
            />
          </label>
          <label className="editor-field">
            <span>{t("editor.billingDescription")}</span>
            <textarea
              className="editor-textarea"
              defaultValue={offerField(offer ?? {}, ["billingDescription"])}
              maxLength={500}
              name="billingDescription"
              rows={2}
            />
          </label>
          <label className="editor-field">
            <span>{t("editor.upcDescription")}</span>
            <textarea
              className="editor-textarea"
              defaultValue={offerField(offer ?? {}, ["upcDescription"])}
              maxLength={500}
              name="upcDescription"
              rows={2}
            />
          </label>
          <label className="editor-field">
            <span>{t("editor.marketingDescription")}</span>
            <textarea
              className="editor-textarea"
              defaultValue={offerField(offer ?? {}, ["marketingDescription"])}
              maxLength={500}
              name="marketingDescription"
              rows={2}
            />
          </label>
          <label className="editor-field">
            <span>{t("editor.productSpecification")}</span>
            <Input
              list="product-specification-options"
              name="productSpecification"
              onChange={(event) => setProductSpecificationName(event.target.value)}
              required
              value={productSpecificationName}
            />
            <datalist id="product-specification-options">
              {Array.from(new Set([
                ...productSpecificationOptions,
                offerField(offer ?? {}, ["productSpecification"]),
              ].filter(Boolean))).map((item) => <option key={item} value={item} />)}
            </datalist>
          </label>
          <label className="editor-field">
            <span>{t("editor.productImage")}</span>
            <Input accept="image/*" name="poImage" type="file" />
            {typeof attributes.poImage === "string" && (
              <small>{t("editor.imageAlreadySaved")}</small>
            )}
          </label>
        </div>
        <h3>{t("editor.additionalDetails")}</h3>
        <div className="editor-grid offer-basic-grid">
          <label className="editor-field">
            <span>{t("editor.contract")}</span>
            <select
              defaultValue={offerField(offer ?? {}, ["contract"])}
              name="contract"
            >
              <option value="">{t("filters.any")}</option>
              {["1 Year Contract", "2 Year Contract"].map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="editor-field">
            <span>{t("editor.startDate")} *</span>
            <Input
              defaultValue={offerField(offer ?? {}, ["startDate"]) || new Date().toISOString().slice(0, 10)}
              name="startDate"
              required
              type="date"
            />
          </label>
          <label className="editor-field">
            <span>{t("editor.endDate")}</span>
            <Input defaultValue={offerField(offer ?? {}, ["endDate"])} disabled type="date" />
          </label>
          <label className="editor-field">
            <span>{t("editor.sellable")}</span>
            <select
              defaultValue={offerField(offer ?? {}, ["isSellable"]) === "true" ? "yes" : "no"}
              name="isSellable"
            >
              <option value="no">{t("editor.no")}</option>
              <option value="yes">{t("editor.yes")}</option>
            </select>
          </label>
          <label className="editor-field">
            <span>{t("editor.offerPriority")}</span>
            <Input
              defaultValue={offerField(offer ?? {}, ["offerPriority"])}
              min="0"
              name="offerPriority"
              type="number"
            />
          </label>
          <label className="editor-field">
            <span>{t("editor.versionChangeNote")}</span>
            <textarea
              className="editor-textarea"
              defaultValue={offerField(offer ?? {}, ["versionChangeNote"])}
              name="versionChangeNote"
              rows={2}
            />
          </label>
          <label className="editor-field">
            <span>{t("editor.descriptionLabel")}</span>
            <textarea
              className="editor-textarea"
              defaultValue={offerField(offer ?? {}, ["description"])}
              maxLength={4000}
              name="description"
              rows={2}
            />
          </label>
        </div>
      </section>
      <section className="offer-wizard-section" hidden={step !== 1}>
        <div className="eligible-offer-heading">
          <div>
            <h3>{t("editor.eligibleOffers")}</h3>
            <p>{t("editor.eligibleOffersCount", { count: eligibleOffers.length })}</p>
          </div>
          <Button
            onClick={() => {
              const nextIndex = eligibleOffers.length;
              setEligibleOffers((current) => [...current, emptyEligibleOffer()]);
              setEligibleEditorIndex(nextIndex);
            }}
            type="button"
          >
            <Plus size={14} />
            {t("editor.addEligibleOffer")}
          </Button>
        </div>
        <div className="eligible-table-wrap">
          <table className="availability-table">
            <thead>
              <tr>
                <th>{t("editor.groupName")}</th>
                <th>{t("editor.subGroup")}</th>
                <th>{t("editor.poType")}</th>
                <th>{t("editor.minimumQty")}</th>
                <th>{t("editor.maximumQty")}</th>
                <th>{t("editor.eligibilityType")}</th>
                <th>{t("editor.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {eligibleOffers.map((eligible, index) => (
                <tr key={`eligible-summary-${index}`}>
                  <td>{eligible.groupName || "—"}</td>
                  <td>{eligible.subGroups.map((item) => item.name).join(", ") || "—"}</td>
                  <td>{eligible.poType || "—"}</td>
                  <td>{eligible.minQty || "—"}</td>
                  <td>{eligible.maxQty || "—"}</td>
                  <td>{eligible.eligibilityType || "—"}</td>
                  <td>
                    <div className="availability-actions">
                      <Button
                        onClick={() => setEligibleEditorIndex(index)}
                        type="button"
                        variant="outline"
                      >
                        {t("editor.modify")}
                      </Button>
                      <Button
                        onClick={() => {
                          setEligibleOffers((current) => current.filter((_, rowIndex) => rowIndex !== index));
                          setEligibleEditorIndex((current) =>
                            current === index ? null : current !== null && current > index ? current - 1 : current,
                          );
                        }}
                        type="button"
                        variant="outline"
                      >
                        {t("editor.delete")}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {eligibleOffers.length === 0 && (
          <p className="eligible-offers-empty">{t("editor.noEligibleOffers")}</p>
        )}
        {eligibleOffers.map((eligible, groupIndex) => eligibleEditorIndex === groupIndex ? (
          <section className="eligible-offer-card" key={`eligible-${groupIndex}`}>
            <div className="eligible-offer-grid">
              <label className="editor-field">
                <span>{t("editor.groupName")}</span>
                <Input
                  onChange={(event) => setEligibleOffers((current) => current.map((item, index) =>
                    index === groupIndex ? { ...item, groupName: event.target.value } : item))}
                  required
                  value={eligible.groupName}
                />
              </label>
              <label className="editor-field">
                <span>{t("editor.poType")}</span>
                <select
                  onChange={(event) => setEligibleOffers((current) => current.map((item, index) =>
                    index === groupIndex ? { ...item, poType: event.target.value } : item))}
                  required
                  value={eligible.poType}
                >
                  <option value="">{t("filters.any")}</option>
                  {["Base", "Add-on"].map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <QuantityInput
                label={t("editor.minimumQty")}
                onChange={(value) => setEligibleOffers((current) => current.map((item, index) =>
                  index === groupIndex ? { ...item, minQty: value } : item))}
                value={eligible.minQty}
              />
              <QuantityInput
                label={t("editor.maximumQty")}
                onChange={(value) => setEligibleOffers((current) => current.map((item, index) =>
                  index === groupIndex ? { ...item, maxQty: value } : item))}
                value={eligible.maxQty}
              />
              <label className="editor-field">
                <span>{t("editor.eligibilityType")}</span>
                <select
                  onChange={(event) => setEligibleOffers((current) => current.map((item, index) =>
                    index === groupIndex ? { ...item, eligibilityType: event.target.value } : item))}
                  required
                  value={eligible.eligibilityType}
                >
                  <option value="">{t("filters.any")}</option>
                  {["Allowed Upgrades", "Allowed Downgrades"].map((item) =>
                    <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label className="editor-field">
                <span>{t("editor.groupType")}</span>
                <select
                  onChange={(event) => setEligibleOffers((current) => current.map((item, index) =>
                    index === groupIndex ? { ...item, groupType: event.target.value } : item))}
                  value={eligible.groupType}
                >
                  <option value="">{t("filters.any")}</option>
                  <option value="Serving Type">Serving Type</option>
                </select>
              </label>
              <label className="editor-field">
                <span>{t("editor.subGroup")}</span>
                <select
                  onChange={(event) => setEligibleOffers((current) => current.map((item, index) =>
                    index === groupIndex ? { ...item, hasSubGroup: event.target.value === "yes" } : item))}
                  value={eligible.hasSubGroup ? "yes" : "no"}
                >
                  <option value="no">{t("editor.no")}</option>
                  <option value="yes">{t("editor.yes")}</option>
                </select>
              </label>
              <Button
                className="eligible-offer-remove"
                onClick={() => {
                  setEligibleOffers((current) => current.filter((_, index) => index !== groupIndex));
                  setEligibleEditorIndex(null);
                }}
                type="button"
                variant="outline"
              >
                {t("editor.removeEligibleOffer")}
              </Button>
            </div>
            {eligible.hasSubGroup && (
              <div className="eligible-subgroup-layout">
                <div className="eligible-subgroup-list">
                  <div className="eligible-subgroup-heading">
                    <span>{t("editor.newSubGroup")}</span>
                    <Button
                      aria-label={t("editor.addSubGroup")}
                      onClick={() => {
                        setSubGroupDraft(emptySubGroup());
                        setSubGroupError(null);
                        setSubGroupEditor({ eligibleIndex: groupIndex, subGroupIndex: null });
                      }}
                      type="button"
                      variant="outline"
                    >
                      <Plus size={14} />
                    </Button>
                  </div>
                  <label className="editor-field">
                    <span>{t("editor.savedSubGroups")}</span>
                    <select
                      onChange={(event) => {
                        const selected = reusableSubGroups.find((item) => item.id === event.target.value);
                        if (!selected) return;
                        if (eligible.subGroups.some((item) =>
                          item.name.toLocaleLowerCase() === selected.name.toLocaleLowerCase()
                        )) {
                          setSubGroupError(t("editor.subGroupAlreadyAdded"));
                          return;
                        }
                        setEligibleOffers((current) => current.map((item, index) =>
                          index === groupIndex
                            ? { ...item, subGroups: [...item.subGroups, selected] }
                            : item));
                        setSubGroupError(null);
                      }}
                      value=""
                    >
                      <option value="">{t("filters.any")}</option>
                      {reusableSubGroups.map((item) => (
                        <option key={item.id} value={item.id}>{item.name}</option>
                      ))}
                    </select>
                  </label>
                  {subGroupsQuery.isError && (
                    <p className="form-error" role="alert">
                      {subGroupsQuery.error.message}
                    </p>
                  )}
                  {subGroupError && <p className="form-error" role="alert">{subGroupError}</p>}
                  {eligible.subGroups.map((subGroup, subGroupIndex) => (
                    <div className="eligible-subgroup-row" key={`${subGroup.name}-${subGroupIndex}`}>
                      <span>{subGroup.name}</span>
                      <div>
                        <Button
                          onClick={() => {
                            setSubGroupDraft(subGroup);
                            setSubGroupError(null);
                            setSubGroupEditor({ eligibleIndex: groupIndex, subGroupIndex });
                          }}
                          type="button"
                          variant="outline"
                        >
                          {t("editor.modifySubGroup")}
                        </Button>
                        <Button
                          disabled={deleteSubGroupMutation.isPending}
                          onClick={async () => {
                            if (
                              subGroup.id &&
                              !window.confirm(t("editor.confirmDeleteSubGroup", { name: subGroup.name }))
                            ) return;
                            try {
                              if (subGroup.id) {
                                await deleteSubGroupMutation.mutateAsync(subGroup.id);
                              }
                              setEligibleOffers((current) => current.map((item, index) =>
                                index === groupIndex
                                  ? { ...item, subGroups: item.subGroups.filter((_, rowIndex) => rowIndex !== subGroupIndex) }
                                  : item));
                              if (
                                subGroupEditor?.eligibleIndex === groupIndex &&
                                subGroupEditor.subGroupIndex === subGroupIndex
                              ) setSubGroupEditor(null);
                              setSubGroupError(null);
                            } catch (deleteError) {
                              setSubGroupError(
                                deleteError instanceof Error
                                  ? deleteError.message
                                  : t("editor.deleteSubGroupFailed"),
                              );
                            }
                          }}
                          type="button"
                          variant="outline"
                        >
                          {t("editor.deleteSubGroup")}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
                {subGroupEditor?.eligibleIndex === groupIndex && (
                  <div className="eligible-subgroup-editor">
                    <div className="eligible-subgroup-heading">
                      <span>{t("editor.subGroupDetails")}</span>
                      <Button
                        disabled={saveSubGroupMutation.isPending}
                        onClick={() => void saveSubGroup()}
                        type="button"
                      >
                        {t(saveSubGroupMutation.isPending ? "editor.savingSubGroup" : "editor.saveSubGroup")}
                      </Button>
                    </div>
                    <div className="eligible-subgroup-fields">
                      <label className="editor-field">
                        <span>{t("editor.subGroupName")}</span>
                        <Input
                          onChange={(event) => setSubGroupDraft((current) => ({ ...current, name: event.target.value }))}
                          required
                          value={subGroupDraft.name}
                        />
                      </label>
                      <label className="editor-field">
                        <span>{t("editor.poType")}</span>
                        <select
                          onChange={(event) => setSubGroupDraft((current) => ({ ...current, poType: event.target.value }))}
                          required
                          value={subGroupDraft.poType}
                        >
                          <option value="">{t("filters.any")}</option>
                          {["Base", "Add-on"].map((item) => <option key={item} value={item}>{item}</option>)}
                        </select>
                      </label>
                      <QuantityInput
                        label={t("editor.minimumQty")}
                        onChange={(value) => setSubGroupDraft((current) => ({ ...current, minQty: value }))}
                        value={subGroupDraft.minQty}
                      />
                      <QuantityInput
                        label={t("editor.maximumQty")}
                        onChange={(value) => setSubGroupDraft((current) => ({ ...current, maxQty: value }))}
                        value={subGroupDraft.maxQty}
                      />
                    </div>
                    <div className="eligible-products">
                      <h4>{t("editor.products")}</h4>
                      {subGroupDraft.products.map((product, productIndex) => (
                        <div className="eligible-product-row" key={`subgroup-${groupIndex}-${productIndex}`}>
                          <label className="editor-field">
                            <span>{t("editor.poName")}</span>
                            <select
                              onChange={(event) => setSubGroupDraft((current) => ({
                                ...current,
                                products: current.products.map((row, index) =>
                                  index === productIndex ? { ...row, poName: event.target.value } : row),
                              }))}
                              value={product.poName}
                            >
                              <option value="">{t("filters.any")}</option>
                              {Array.from(new Set([...offerNames, product.poName].filter(Boolean))).map((name) =>
                                <option key={name} value={name}>{name}</option>)}
                            </select>
                          </label>
                          <QuantityInput
                            label={t("editor.minimumQty")}
                            onChange={(value) => setSubGroupDraft((current) => ({
                              ...current,
                              products: current.products.map((row, index) =>
                                index === productIndex ? { ...row, minQty: value } : row),
                            }))}
                            value={product.minQty}
                          />
                          <QuantityInput
                            label={t("editor.maximumQty")}
                            onChange={(value) => setSubGroupDraft((current) => ({
                              ...current,
                              products: current.products.map((row, index) =>
                                index === productIndex ? { ...row, maxQty: value } : row),
                            }))}
                            value={product.maxQty}
                          />
                          <Button
                            onClick={() => setSubGroupDraft((current) => ({
                              ...current,
                              products: current.products.filter((_, index) => index !== productIndex),
                            }))}
                            type="button"
                            variant="outline"
                          >
                            {t("editor.removeProduct")}
                          </Button>
                        </div>
                      ))}
                      <Button
                        onClick={() => setSubGroupDraft((current) => ({
                          ...current,
                          products: [...current.products, { poName: "", minQty: "", maxQty: "" }],
                        }))}
                        type="button"
                        variant="outline"
                      >
                        {t("editor.addProduct")}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="eligible-products">
              <h4>{t("editor.products")}</h4>
              {eligible.products.map((product, productIndex) => (
                <div className="eligible-product-row" key={`eligible-${groupIndex}-product-${productIndex}`}>
                  <label className="editor-field">
                    <span>{t("editor.poName")}</span>
                    <select
                      onChange={(event) => setEligibleOffers((current) => current.map((item, index) =>
                        index === groupIndex
                          ? { ...item, products: item.products.map((row, rowIndex) =>
                              rowIndex === productIndex ? { ...row, poName: event.target.value } : row) }
                          : item))}
                      required
                      value={product.poName}
                    >
                      <option value="">{t("filters.any")}</option>
                      {Array.from(new Set([...offerNames, product.poName].filter(Boolean))).map((name) =>
                        <option key={name} value={name}>{name}</option>)}
                    </select>
                  </label>
                  <QuantityInput
                    label={t("editor.minimumQty")}
                    onChange={(value) => setEligibleOffers((current) => current.map((item, index) =>
                      index === groupIndex
                        ? { ...item, products: item.products.map((row, rowIndex) =>
                            rowIndex === productIndex ? { ...row, minQty: value } : row) }
                        : item))}
                    value={product.minQty}
                  />
                  <QuantityInput
                    label={t("editor.maximumQty")}
                    onChange={(value) => setEligibleOffers((current) => current.map((item, index) =>
                      index === groupIndex
                        ? { ...item, products: item.products.map((row, rowIndex) =>
                            rowIndex === productIndex ? { ...row, maxQty: value } : row) }
                        : item))}
                    value={product.maxQty}
                  />
                  <Button
                    onClick={() => setEligibleOffers((current) => current.map((item, index) =>
                      index === groupIndex
                        ? { ...item, products: item.products.filter((_, rowIndex) => rowIndex !== productIndex) }
                        : item))}
                    type="button"
                    variant="outline"
                  >
                    {t("editor.removeProduct")}
                  </Button>
                </div>
              ))}
              <Button
                onClick={() => setEligibleOffers((current) => current.map((item, index) =>
                  index === groupIndex
                    ? { ...item, products: [...item.products, { poName: "", minQty: "", maxQty: "" }] }
                    : item))}
                type="button"
                variant="outline"
              >
                {t("editor.addProduct")}
              </Button>
            </div>
            <Button
              onClick={() => saveEligibleOffer(groupIndex)}
              type="button"
            >
              {t("editor.saveEligibleOffer")}
            </Button>
          </section>
        ) : null)}
        <label className="editor-field">
          <span>{t("editor.attributes")}</span>
          <textarea
            className="editor-textarea editor-json-input"
            defaultValue={JSON.stringify(attributes, null, 2)}
            name="attributes"
            rows={5}
            spellCheck={false}
          />
        </label>
      </section>
      <section className="offer-wizard-section" hidden={step !== 2}>
        <div className="eligible-offer-heading">
          <div>
            <h3>{t("editor.availability")}</h3>
            <p>{t("editor.conditionCount", { count: availabilityConditions.length })}</p>
          </div>
          <Button
            onClick={() => {
              setAvailabilityDraft(emptyAvailability());
              setAvailabilityError(null);
              setAvailabilityEditorIndex(-1);
            }}
            type="button"
          >
            <Plus size={14} />
            {t("editor.addNewCondition")}
          </Button>
        </div>
        {availabilityConditions.length === 0 ? (
          <p className="eligible-offers-empty">{t("editor.noConditions")}</p>
        ) : (
          <div className="availability-table-wrap">
            <table className="availability-table">
              <thead>
                <tr>
                  <th>{t("editor.ifCondition")}</th>
                  <th>{t("editor.thenDoThis")}</th>
                  <th>{t("editor.startDate")}</th>
                  <th>{t("editor.endDate")}</th>
                  <th>{t("editor.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {availabilityConditions.map((condition, index) => (
                  <tr key={`availability-${index}`}>
                    <td>{condition.conditions.map((item) => `${item.parameter} is ${item.value}`).join(" AND ")}</td>
                    <td>{condition.isAvailable ? t("editor.isAvailable") : t("editor.notAvailable")}</td>
                    <td>{condition.startDate || "—"}</td>
                    <td>{condition.endDate || "—"}</td>
                    <td>
                      <div className="availability-actions">
                        <Button
                          onClick={() => {
                            setAvailabilityDraft({
                              ...condition,
                              conditions: condition.conditions.map((item) => ({ ...item })),
                            });
                            setAvailabilityError(null);
                            setAvailabilityEditorIndex(-1);
                          }}
                          type="button"
                          variant="outline"
                        >
                          {t("editor.copy")}
                        </Button>
                        <Button
                          onClick={() => {
                            setAvailabilityDraft({
                              ...condition,
                              conditions: condition.conditions.map((item) => ({ ...item })),
                            });
                            setAvailabilityError(null);
                            setAvailabilityEditorIndex(index);
                          }}
                          type="button"
                          variant="outline"
                        >
                          {t("editor.modify")}
                        </Button>
                        <Button
                          onClick={() => {
                            setAvailabilityConditions((current) =>
                              current.filter((_, rowIndex) => rowIndex !== index));
                            setAvailabilityEditorIndex((current) =>
                              current === index
                                ? null
                                : current !== null && current >= 0 && current > index
                                  ? current - 1
                                  : current);
                          }}
                          type="button"
                          variant="outline"
                        >
                          {t("editor.delete")}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {availabilityEditorIndex !== null && (
          <div className="availability-condition-editor">
            <h4>{t("editor.newCondition")}</h4>
            <fieldset className="availability-if-conditions">
              <legend>{t("editor.ifConditionsMatch")}</legend>
              {availabilityDraft.conditions.map((condition, index) => {
                const options = CONTEXT_PARAMETER_VALUES[condition.parameter] ?? [];
                const listId = `condition-values-${index}`;
                return (
                  <div className="availability-condition-row" key={`if-condition-${index}`}>
                    <label className="editor-field">
                      <span>{t("editor.contextParameter")}</span>
                      <select
                        onChange={(event) => setAvailabilityDraft((current) => ({
                          ...current,
                          conditions: current.conditions.map((item, rowIndex) =>
                            rowIndex === index
                              ? { parameter: event.target.value, value: "" }
                              : item),
                        }))}
                        required
                        value={condition.parameter}
                      >
                        <option value="">{t("filters.any")}</option>
                        {Array.from(new Set([...CONTEXT_PARAMETER_OPTIONS, condition.parameter].filter(Boolean))).map((item) =>
                          <option key={item} value={item}>{item}</option>)}
                      </select>
                    </label>
                    <label className="editor-field">
                      <span>{t("editor.conditionValue")}</span>
                      <Input
                        list={listId}
                        onChange={(event) => setAvailabilityDraft((current) => ({
                          ...current,
                          conditions: current.conditions.map((item, rowIndex) =>
                            rowIndex === index ? { ...item, value: event.target.value } : item),
                        }))}
                        required
                        value={condition.value}
                      />
                      <datalist id={listId}>
                        {options.map((item) => <option key={item} value={item} />)}
                      </datalist>
                    </label>
                    {availabilityDraft.conditions.length > 1 && (
                      <Button
                        onClick={() => setAvailabilityDraft((current) => ({
                          ...current,
                          conditions: current.conditions.filter((_, rowIndex) => rowIndex !== index),
                        }))}
                        type="button"
                        variant="outline"
                      >
                        {t("editor.delete")}
                      </Button>
                    )}
                  </div>
                );
              })}
              <Button
                onClick={() => setAvailabilityDraft((current) => ({
                  ...current,
                  conditions: [...current.conditions, emptyAvailabilityCondition()],
                }))}
                type="button"
                variant="outline"
              >
                {t("editor.addIfCondition")}
              </Button>
            </fieldset>
            <h4>{t("editor.thenDoThis")}</h4>
            <div className="availability-action-fields">
              <label className="editor-field">
                <span>{t("editor.isAvailable")}</span>
                <select
                  onChange={(event) => setAvailabilityDraft((current) => ({
                    ...current,
                    isAvailable: event.target.value === "yes",
                  }))}
                  value={availabilityDraft.isAvailable ? "yes" : "no"}
                >
                  <option value="yes">{t("editor.yes")}</option>
                  <option value="no">{t("editor.no")}</option>
                </select>
              </label>
              <label className="editor-field">
                <span>{t("editor.disclaimer")}</span>
                <select
                  onChange={(event) => setAvailabilityDraft((current) => ({ ...current, disclaimer: event.target.value }))}
                  value={availabilityDraft.disclaimer}
                >
                  <option value="">{t("filters.any")}</option>
                  {["Disclaimer_GSM", "Disclaimer_Prepaid"].map((item) =>
                    <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label className="editor-field">
                <span>{t("editor.offerPreference")}</span>
                <Input
                  list="offer-preference-options"
                  onChange={(event) => setAvailabilityDraft((current) => ({
                    ...current,
                    offerPreference: event.target.value,
                  }))}
                  value={availabilityDraft.offerPreference}
                />
                <datalist id="offer-preference-options">
                  {availabilityConditions.map((condition) => condition.offerPreference)
                    .filter(Boolean).map((item) => <option key={item} value={item} />)}
                </datalist>
              </label>
              <label className="editor-field">
                <span>{t("editor.startDate")}</span>
                <Input
                  onChange={(event) => setAvailabilityDraft((current) => ({
                    ...current,
                    startDate: event.target.value,
                  }))}
                  required
                  type="date"
                  value={availabilityDraft.startDate}
                />
              </label>
              <label className="editor-field">
                <span>{t("editor.preferredOffer")}</span>
                <select
                  onChange={(event) => setAvailabilityDraft((current) => ({
                    ...current,
                    preferredOffer: event.target.value === "yes",
                  }))}
                  value={availabilityDraft.preferredOffer ? "yes" : "no"}
                >
                  <option value="yes">{t("editor.yes")}</option>
                  <option value="no">{t("editor.no")}</option>
                </select>
              </label>
              <label className="editor-field">
                <span>{t("editor.endDate")}</span>
                <Input
                  min={availabilityDraft.startDate || undefined}
                  onChange={(event) => setAvailabilityDraft((current) => ({
                    ...current,
                    endDate: event.target.value,
                  }))}
                  type="date"
                  value={availabilityDraft.endDate}
                />
              </label>
              <label className="editor-field">
                <span>{t("editor.sortingPreference")}</span>
                <Input
                  min="0"
                  onChange={(event) => setAvailabilityDraft((current) => ({
                    ...current,
                    sortingPreference: event.target.value,
                  }))}
                  type="number"
                  value={availabilityDraft.sortingPreference}
                />
              </label>
            </div>
            {availabilityError && <p className="form-error" role="alert">{availabilityError}</p>}
            <div className="availability-editor-actions">
              <Button onClick={() => setAvailabilityEditorIndex(null)} type="button" variant="outline">
                {t("editor.cancel")}
              </Button>
              <Button onClick={saveAvailabilityCondition} type="button">{t("editor.addCondition")}</Button>
            </div>
          </div>
        )}
      </section>
      <section className="offer-wizard-section" hidden={step !== 3}>
        <div className="eligible-offer-heading">
          <div>
            <h3>{t("editor.productOfferPrice")}</h3>
            <p>{t("editor.popCount", { count: productOfferPrices.length })}</p>
          </div>
          <Button
            onClick={() => {
              const currentPrice = offerField(offer ?? {}, ["price"]);
              setPriceDraft({ ...emptyProductOfferPrice(), price: currentPrice });
              setPriceError(null);
              setPriceEditorIndex(-1);
            }}
            type="button"
          >
            <Plus size={14} />
            {t("editor.attachPop")}
          </Button>
        </div>
        {productOfferPrices.length === 0 ? (
          <p className="eligible-offers-empty">{t("editor.noPops")}</p>
        ) : (
          <div className="availability-table-wrap">
            <table className="availability-table">
              <thead>
                <tr>
                  <th>{t("editor.priceMode")}</th>
                  <th>{t("editor.priceCategory")}</th>
                  <th>{t("editor.priceName")}</th>
                  <th>{t("editor.price")}</th>
                  <th>{t("editor.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {productOfferPrices.map((price, index) => (
                  <tr key={`pop-${index}`}>
                    <td>{price.priceMode}</td>
                    <td>{price.priceCategory}</td>
                    <td>{price.priceName}</td>
                    <td>{price.price.trim() ? Number(price.price).toFixed(2) : "—"}</td>
                    <td>
                      <div className="availability-actions">
                        <Button
                          onClick={() => {
                            const matchedEntry = priceOptions.find((item) =>
                              item.priceMode === price.priceMode &&
                              item.priceCategory === price.priceCategory &&
                              item.priceName === price.priceName
                            );
                            setPriceDraft({
                              ...price,
                              priceId: price.priceId ?? matchedEntry?.id,
                            });
                            setPriceError(null);
                            setPriceEditorIndex(index);
                          }}
                          type="button"
                          variant="outline"
                        >
                          {t("editor.modify")}
                        </Button>
                        <Button
                          onClick={() => {
                            setProductOfferPrices((current) =>
                              current.filter((_, rowIndex) => rowIndex !== index));
                            setPriceEditorIndex((current) =>
                              current === index
                                ? null
                                : current !== null && current >= 0 && current > index
                                  ? current - 1
                                  : current);
                          }}
                          type="button"
                          variant="outline"
                        >
                          {t("editor.delete")}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {priceError && <p className="form-error" role="alert">{priceError}</p>}
        {priceEditorIndex !== null && (
          <div className="availability-condition-editor">
            <h4>{t("editor.newPop")}</h4>
            <div className="availability-action-fields">
              <label className="editor-field">
                <span>{t("editor.priceMode")}</span>
                <select
                  onChange={(event) => setPriceDraft((current) => ({
                    ...current,
                    priceMode: event.target.value,
                    priceCategory: "",
                    priceName: "",
                    priceId: undefined,
                    price: "",
                  }))}
                  required
                  value={priceDraft.priceMode}
                >
                  <option value="">{t("filters.any")}</option>
                  {Array.from(new Set(priceOptions.map((item) => item.priceMode))).map((item) =>
                    <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label className="editor-field">
                <span>{t("editor.priceCategory")}</span>
                <select
                  onChange={(event) => setPriceDraft((current) => ({
                    ...current,
                    priceCategory: event.target.value,
                    priceName: "",
                    priceId: undefined,
                    price: "",
                  }))}
                  required
                  value={priceDraft.priceCategory}
                >
                  <option value="">{t("filters.any")}</option>
                  {Array.from(new Set(priceOptions
                    .filter((item) => item.priceMode === priceDraft.priceMode)
                    .map((item) => item.priceCategory))).map((item) =>
                    <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label className="editor-field">
                <span>{t("editor.priceName")}</span>
                <select
                  onChange={(event) => {
                    const selected = priceOptions.find((item) => item.id === event.target.value);
                    if (!selected) return;
                    setPriceDraft({
                      priceId: selected.id,
                      priceMode: selected.priceMode,
                      priceCategory: selected.priceCategory,
                      priceName: selected.priceName,
                      price: String(selected.price),
                    });
                  }}
                  required
                  value={priceDraft.priceId ?? ""}
                >
                  <option value="">{t("filters.any")}</option>
                  {priceOptions
                    .filter((item) =>
                      item.priceMode === priceDraft.priceMode &&
                      item.priceCategory === priceDraft.priceCategory
                    )
                    .map((item) => (
                      <option key={item.id} value={item.id}>{item.priceName}</option>
                    ))}
                </select>
              </label>
              <label className="editor-field">
                <span>{t("editor.price")}</span>
                <Input disabled min="0" step="0.01" type="number" value={priceDraft.price} />
              </label>
            </div>
            {priceCatalogQuery.isError && (
              <p className="form-error" role="alert">{priceCatalogQuery.error.message}</p>
            )}
            {priceOptions.length === 0 && (
              <p className="editor-help-text">
                {t("editor.popCatalogEmpty")}{" "}
                <Link href={`/${locale}/product-offer-price`}>{t("editor.openPopCatalog")}</Link>
              </p>
            )}
            <div className="availability-editor-actions">
              <Button onClick={() => setPriceEditorIndex(null)} type="button" variant="outline">
                {t("editor.cancel")}
              </Button>
              <Button onClick={saveProductOfferPrice} type="button">{t("editor.addPop")}</Button>
            </div>
          </div>
        )}
        <input
          name="price"
          type="hidden"
          value={productOfferPrices[0]?.price || offerField(offer ?? {}, ["price"])}
        />
      </section>
      <section className="offer-wizard-section" hidden={step !== 4}>
        <div className="product-characteristic-layout">
          <div className="characteristic-column">
            <h3>{t("editor.productSpecifications")}</h3>
            <div className="characteristic-list-item">
              {productSpecificationName || t("editor.noProductSpecification")}
            </div>
          </div>
          <div className="characteristic-column">
            <h3>{t("editor.parameterGroups")}</h3>
            {specificationParameters.length ? (
              specificationParameters.map((parameter, index) => {
                const label = isRecord(parameter)
                  ? String(parameter.name ?? parameter.parameterName ?? t("editor.parameter"))
                  : String(parameter);
                return <div className="characteristic-list-item" key={`${label}-${index}`}>{label}</div>;
              })
            ) : (
              <p className="editor-help-text">{t("editor.noCharacteristics")}</p>
            )}
          </div>
          <div className="characteristic-column">
            <h3>{t("editor.characteristics")}</h3>
            {specificationCharacteristics.length ? (
              specificationCharacteristics.map((characteristic, index) => (
                <div className="characteristic-list-item" key={index}>
                  {String(characteristic.name ?? characteristic.characteristicName ?? t("editor.characteristic"))}
                </div>
              ))
            ) : (
              <p className="editor-help-text">{t("editor.noCharacteristics")}</p>
            )}
          </div>
          <div className="characteristic-column">
            <h3>{t("editor.properties")}</h3>
            {specificationCharacteristics.length ? (
              <dl className="characteristic-properties">
                {specificationCharacteristics.flatMap((characteristic, index) =>
                  Object.entries(characteristic)
                    .filter(([field]) => !["name", "characteristicName"].includes(field))
                    .map(([field, value]) => (
                      <div className="characteristic-property" key={`${index}-${field}`}>
                        <dt>{field.replace(/([a-z])([A-Z])/g, "$1 $2")}</dt>
                        <dd>
                          {typeof value === "string" || typeof value === "number" || typeof value === "boolean"
                            ? String(value)
                            : JSON.stringify(value)}
                        </dd>
                      </div>
                    )),
                )}
              </dl>
            ) : (
              <p className="editor-help-text">{t("editor.noCharacteristics")}</p>
            )}
          </div>
        </div>
      </section>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="editor-actions">
        <Button onClick={onCancel} type="button" variant="outline">{t("editor.cancel")}</Button>
        {step > 0 && <Button onClick={() => setStep((current) => current - 1)} type="button" variant="outline">{t("editor.back")}</Button>}
        <Button disabled={saving} type="submit">
          {saving
            ? t("editor.saving")
            : t(step === 4 ? "editor.save" : "editor.next")}
        </Button>
      </div>
      <Dialog onOpenChange={setActionDialogOpen} open={actionDialogOpen}>
        <DialogContent className="offer-action-dialog">
          <DialogHeader>
            <DialogTitle>{t("editor.selectAction")}</DialogTitle>
            <DialogDescription>{t("editor.actionDescription")}</DialogDescription>
          </DialogHeader>
          <label className="editor-field">
            <span>{t("editor.action")}</span>
            <select
              onChange={(event) => setApprovalAction(event.target.value)}
              value={approvalAction}
            >
              <option value="Direct Approve">{t("editor.directApprove")}</option>
              <option value="Intermediate">{t("editor.intermediate")}</option>
            </select>
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="availability-editor-actions">
            <Button onClick={() => setActionDialogOpen(false)} type="button" variant="outline">
              {t("editor.cancel")}
            </Button>
            <Button disabled={saving} onClick={() => void submitByAction()} type="button">
              {saving ? t("editor.saving") : t("editor.submit")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </form>
  );
}

function QuantityInput({
  label,
  value,
  onChange,
}: Readonly<{ label: string; value: string; onChange: (value: string) => void }>) {
  return (
    <label className="editor-field">
      <span>{label}</span>
      <Input
        min="0"
        onChange={(event) => onChange(event.target.value)}
        type="number"
        value={value}
      />
    </label>
  );
}

function isRecord(value: unknown): value is Record<string, JsonValue> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function ChartEmpty({ text }: Readonly<{ text: string }>) {
  return (
    <div className="chart-empty">
      <div className="empty-chart-icon"><ClipboardList size={23} /></div>
      <span>{text}</span>
    </div>
  );
}
