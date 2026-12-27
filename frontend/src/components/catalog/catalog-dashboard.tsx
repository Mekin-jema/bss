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
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  createProductOffer,
  deleteProductOffer,
  extractOffers,
  offerField,
  offerId,
  updateProductOffer,
  type CatalogFilters,
  type JsonValue,
  type ProductOfferInput,
} from "@/lib/catalog-api";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const EMPTY_FILTERS: CatalogFilters = {};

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
  const [draft, setDraft] = useState({ family: "", status: "" });
  const [filters, setFilters] = useState<CatalogFilters>(EMPTY_FILTERS);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(8);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<Record<string, JsonValue> | null>(null);
  const query = useProductOffers(filters);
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
  const matchedOffers = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return offers;
    return offers.filter((offer) =>
      JSON.stringify(offer).toLocaleLowerCase().includes(term),
    );
  }, [offers, search]);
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
    setFilters({ ...draft });
    setInternalSection("offers");
  }

  function clearFilters() {
    setDraft({ family: "", status: "" });
    setFilters(EMPTY_FILTERS);
    setPage(0);
    setSelectedId(null);
    setInternalSection("offers");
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
    setEditorOpen(true);
  }

  function openEdit() {
    if (!selectedOffer) return;
    saveMutation.reset();
    setEditingOffer(selectedOffer);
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

            <div className="filters-box">
              <FilterInput
                label={t("filters.productFamily")}
                value={draft.family}
                onChange={(value) => setDraft({ ...draft, family: value })}
                placeholder={t("filters.any")}
              />
              <FilterInput
                label={t("filters.status")}
                value={draft.status}
                onChange={(value) => setDraft({ ...draft, status: value })}
                placeholder={t("filters.any")}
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
                          <TableHead>{t("table.offer")}</TableHead>
                          <TableHead>{t("table.family")}</TableHead>
                          <TableHead>{t("table.status")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {visibleOffers.map((offer) => {
                          const originalIndex = offers.indexOf(offer);
                          const id = offerId(offer, originalIndex);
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
          if (!open) setEditingOffer(null);
        }}
        open={editorOpen}
      >
        <DialogContent className="offer-editor-dialog">
          <DialogHeader>
            <DialogTitle>{t(editingOffer ? "editor.editTitle" : "editor.createTitle")}</DialogTitle>
            <DialogDescription>{t("editor.description")}</DialogDescription>
          </DialogHeader>
          <OfferEditor
            key={editingOffer ? offerId(editingOffer, 0) : "new"}
            offer={editingOffer}
            onCancel={() => setEditorOpen(false)}
            onSave={(values) => saveMutation.mutateAsync({
              id: editingOffer ? offerId(editingOffer, 0) : undefined,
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

function OfferEditor({
  offer,
  onSave,
  onCancel,
  saving,
}: Readonly<{
  offer: Record<string, JsonValue> | null;
  onSave: (values: ProductOfferInput) => Promise<unknown>;
  onCancel: () => void;
  saving: boolean;
}>) {
  const t = useTranslations("catalog");
  const [error, setError] = useState<string | null>(null);
  const attributes = offer && isRecord(offer.attributes) ? offer.attributes : {};

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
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
    const rawPrice = String(form.get("price") ?? "").trim();
    const values: ProductOfferInput = {
      name: String(form.get("name") ?? "").trim(),
      productFamily: String(form.get("productFamily") ?? "").trim() || null,
      status: String(form.get("status") ?? "").trim(),
      price: rawPrice ? Number(rawPrice) : null,
      description: String(form.get("description") ?? "").trim() || null,
      attributes: parsedAttributes,
    };
    try {
      await onSave(values);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t("editor.saveFailed"));
    }
  }

  return (
    <form className="offer-editor-form" onSubmit={(event) => void submit(event)}>
      <label className="editor-field">
        <span>{t("editor.name")}</span>
        <Input
          autoFocus
          defaultValue={offerField(offer ?? {}, ["name"])}
          maxLength={160}
          name="name"
          required
        />
      </label>
      <div className="editor-grid">
        <label className="editor-field">
          <span>{t("editor.family")}</span>
          <Input
            defaultValue={offerField(offer ?? {}, ["productFamily"])}
            maxLength={120}
            name="productFamily"
          />
        </label>
        <label className="editor-field">
          <span>{t("editor.status")}</span>
          <Input
            defaultValue={offerField(offer ?? {}, ["status"]) || "Draft"}
            maxLength={40}
            name="status"
            required
          />
        </label>
      </div>
      <label className="editor-field">
        <span>{t("editor.price")}</span>
        <Input
          defaultValue={offerField(offer ?? {}, ["price"])}
          min="0"
          name="price"
          step="0.01"
          type="number"
        />
      </label>
      <label className="editor-field">
        <span>{t("editor.descriptionLabel")}</span>
        <textarea
          className="editor-textarea"
          defaultValue={offerField(offer ?? {}, ["description"])}
          maxLength={4000}
          name="description"
          rows={3}
        />
      </label>
      <label className="editor-field">
        <span>{t("editor.attributes")}</span>
        <textarea
          className="editor-textarea editor-json-input"
          defaultValue={JSON.stringify(attributes, null, 2)}
          name="attributes"
          rows={7}
          spellCheck={false}
        />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="editor-actions">
        <Button onClick={onCancel} type="button" variant="outline">{t("editor.cancel")}</Button>
        <Button disabled={saving} type="submit">{saving ? t("editor.saving") : t("editor.save")}</Button>
      </div>
    </form>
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
