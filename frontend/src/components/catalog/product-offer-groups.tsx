"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Copy,
  Eye,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  createProductOfferGroup,
  deleteProductOfferGroup,
  fetchProductOfferGroupVersion,
  fetchProductOfferGroupVersions,
  fetchProductOfferGroups,
  updateProductOfferGroup,
  type ProductOfferGroup,
  type ProductOfferGroupInput,
  type ProductOfferGroupVersion,
} from "@/lib/product-offer-groups";

const EMPTY_INPUT: ProductOfferGroupInput = {
  name: "",
  productFamily: "",
  poSubGroup: "",
  displayOnChannel: "",
  customerType: "",
  description: "",
  isBundleOffer: false,
  startDate: formatDateInput(new Date()),
  versionChangeNote: "",
};

const SNAPSHOT_LABELS = {
  id: "groupId",
  name: "name",
  productFamily: "family",
  poSubGroup: "poSubGroup",
  displayOnChannel: "displayOnChannel",
  customerType: "customerType",
  description: "description",
  isBundleOffer: "isBundleOffer",
  startDate: "startDate",
  endDate: "endDate",
  versionChangeNote: "versionChangeNote",
} as const;

function dateAfter(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + 1);
  return formatDateInput(date);
}

function dateBefore(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() - 1);
  return formatDateInput(date);
}

function formatDateInput(value: Date): string {
  const localDate = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
}

export function ProductOfferGroups() {
  const t = useTranslations("catalog.offerGroups");
  const queryClient = useQueryClient();
  const [startDateDraft, setStartDateDraft] = useState("");
  const [endDateDraft, setEndDateDraft] = useState("");
  const [dateRange, setDateRange] = useState({ startDate: "", endDate: "" });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [columns, setColumns] = useState({ name: true, family: true, bundle: true });
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProductOfferGroupInput>(EMPTY_INPUT);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [detailGroup, setDetailGroup] = useState<ProductOfferGroup | null>(null);
  const [versionGroup, setVersionGroup] = useState<ProductOfferGroup | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<ProductOfferGroupVersion | null>(null);

  const groupsQuery = useQuery({
    queryKey: ["catalog", "product-offer-groups", dateRange],
    queryFn: () => fetchProductOfferGroups(dateRange),
  });
  const filteredGroups = useMemo(() => {
    const groups = groupsQuery.data ?? [];
    const term = search.trim().toLocaleLowerCase();
    if (!term) return groups;
    return groups.filter(
      (group) =>
        group.name.toLocaleLowerCase().includes(term) ||
        (group.productFamily ?? "").toLocaleLowerCase().includes(term) ||
        (group.poSubGroup ?? "").toLocaleLowerCase().includes(term) ||
        (group.displayOnChannel ?? "").toLocaleLowerCase().includes(term) ||
        (group.customerType ?? "").toLocaleLowerCase().includes(term),
    );
  }, [groupsQuery.data, search]);
  const visibleGroups = filteredGroups.slice(page * pageSize, (page + 1) * pageSize);
  const versionsQuery = useQuery({
    queryKey: ["catalog", "product-offer-groups", versionGroup?.id, "versions"],
    queryFn: () => fetchProductOfferGroupVersions(versionGroup?.id ?? ""),
    enabled: Boolean(versionGroup),
  });
  const versionSnapshotQuery = useQuery({
    queryKey: [
      "catalog",
      "product-offer-groups",
      versionGroup?.id,
      "versions",
      selectedVersion?.versionNo,
    ],
    queryFn: () =>
      fetchProductOfferGroupVersion(
        versionGroup?.id ?? "",
        selectedVersion?.versionNo ?? 0,
      ),
    enabled: Boolean(versionGroup && selectedVersion),
  });
  const saveMutation = useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: ProductOfferGroupInput }) =>
      id ? updateProductOfferGroup(id, input) : createProductOfferGroup(input),
    onSuccess: async (group) => {
      await queryClient.invalidateQueries({ queryKey: ["catalog", "product-offer-groups"] });
      setSelectedId(group.id);
      setFormOpen(false);
      setFormError(null);
      setSuccessMessage(t("saveSuccess"));
    },
    onError: (error) => setFormError(error.message),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteProductOfferGroup,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["catalog", "product-offer-groups"] });
      setSelectedId(null);
      setSuccessMessage(t("retireSuccess"));
    },
  });

  function openCreate() {
    setFormMode("create");
    setEditingId(null);
    setDraft(EMPTY_INPUT);
    setFormError(null);
    setSuccessMessage(null);
    setFormOpen(true);
  }

  function openEdit(group: ProductOfferGroup) {
    setFormMode("edit");
    setEditingId(group.id);
    setDraft({
      name: group.name,
      productFamily: group.productFamily ?? "",
      poSubGroup: group.poSubGroup ?? "",
      displayOnChannel: group.displayOnChannel ?? "",
      customerType: group.customerType ?? "",
      description: group.description ?? "",
      isBundleOffer: group.isBundleOffer,
      startDate: dateAfter(group.startDate),
      versionChangeNote: "",
    });
    setFormError(null);
    setSuccessMessage(null);
    setFormOpen(true);
  }

  function openDuplicate(group: ProductOfferGroup) {
    setFormMode("create");
    setEditingId(null);
    setDraft({
      name: `${group.name} (Copy)`,
      productFamily: group.productFamily ?? "",
      poSubGroup: group.poSubGroup ?? "",
      displayOnChannel: group.displayOnChannel ?? "",
      customerType: group.customerType ?? "",
      description: group.description ?? "",
      isBundleOffer: group.isBundleOffer,
      startDate: formatDateInput(new Date()),
      versionChangeNote: t("copiedVersionNote"),
    });
    setFormError(null);
    setSuccessMessage(null);
    setFormOpen(true);
  }

  function applyDateRange(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (startDateDraft && endDateDraft && startDateDraft > endDateDraft) {
      return;
    }
    setDateRange({ startDate: startDateDraft, endDate: endDateDraft });
    setPage(0);
    setSelectedId(null);
  }

  function resetFilters() {
    setStartDateDraft("");
    setEndDateDraft("");
    setDateRange({ startDate: "", endDate: "" });
    setSearch("");
    setPage(0);
    setSelectedId(null);
  }

  function submitGroup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    saveMutation.mutate({
      id: editingId,
      input: {
        ...draft,
        name: draft.name.trim(),
        productFamily: draft.productFamily.trim(),
        poSubGroup: draft.poSubGroup?.trim() || null,
        displayOnChannel: draft.displayOnChannel?.trim() || null,
        customerType: draft.customerType?.trim() || null,
        description: draft.description?.trim() || null,
      },
    });
  }

  function removeGroup(group: ProductOfferGroup) {
    if (window.confirm(t("confirmDelete", { name: group.name }))) {
      deleteMutation.mutate(group.id);
    }
  }

  const pageCount = Math.ceil(filteredGroups.length / pageSize);
  const pageNumbers = Array.from({ length: pageCount }, (_, index) => index);
  const visibleColumnCount =
    Number(columns.name) + Number(columns.family) + Number(columns.bundle) + 1;

  return (
    <main className="offer-groups-page">
      <section className="offer-groups-search">
        <h1>{t("title")}</h1>
        <form className="offer-groups-date-form" onSubmit={applyDateRange}>
          <label>
            <span>{t("startDate")}</span>
            <Input
              max={endDateDraft || undefined}
              onChange={(event) => setStartDateDraft(event.target.value)}
              type="date"
              value={startDateDraft}
            />
          </label>
          <label>
            <span>{t("endDate")}</span>
            <Input
              min={startDateDraft || undefined}
              onChange={(event) => setEndDateDraft(event.target.value)}
              type="date"
              value={endDateDraft}
            />
          </label>
          <Button className="offer-groups-search-button" type="submit">
            {t("search")}
          </Button>
          <Button onClick={resetFilters} type="button" variant="outline">
            {t("reset")}
          </Button>
        </form>
      </section>

      <section className="offer-groups-panel">
        {successMessage && (
          <p className="offer-groups-success" role="status">{successMessage}</p>
        )}
        <div className="offer-groups-toolbar">
          <Button onClick={openCreate} size="sm" variant="outline">
            <Plus size={14} />
            {t("add")}
          </Button>
          <strong>{t("allGroups")}</strong>
          <span className="offer-groups-count">{filteredGroups.length}</span>
          <div className="offer-groups-toolbar-spacer" />
          <Input
            aria-label={t("tableSearch")}
            className="offer-groups-table-search"
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
              setSelectedId(null);
            }}
            placeholder={t("tableSearch")}
            value={search}
          />
          <Button
            aria-label={t("refresh")}
            onClick={() => void groupsQuery.refetch()}
            size="icon"
            variant="outline"
          >
            <RefreshCw size={14} />
          </Button>
          <details className="offer-groups-column-menu">
            <summary aria-label={t("columnSettings")} title={t("columnSettings")}>
              <Settings2 size={15} />
            </summary>
            <div className="offer-groups-column-options">
              <strong>{t("columnSettings")}</strong>
              {([
                ["name", t("name")],
                ["family", t("family")],
                ["bundle", t("isBundleOffer")],
              ] as const).map(([key, label]) => (
                <label key={key}>
                  <input
                    checked={columns[key]}
                    onChange={(event) =>
                      setColumns((current) => ({ ...current, [key]: event.target.checked }))
                    }
                    type="checkbox"
                  />
                  {label}
                </label>
              ))}
            </div>
          </details>
        </div>

        {deleteMutation.isError && (
          <p className="offer-groups-state error-text" role="alert">
            {deleteMutation.error.message}
          </p>
        )}
        {groupsQuery.isLoading ? (
          <p className="offer-groups-state">{t("loading")}</p>
        ) : groupsQuery.isError ? (
          <p className="offer-groups-state error-text" role="alert">
            {groupsQuery.error.message}
          </p>
        ) : (
          <>
            <div className="offer-groups-table-wrap">
              <Table>
                <TableHeader>
                  <TableRow>
                    {columns.name && <TableHead>{t("name")}</TableHead>}
                    {columns.family && <TableHead>{t("family")}</TableHead>}
                    {columns.bundle && <TableHead>{t("isBundleOffer")}</TableHead>}
                    <TableHead>{t("actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleGroups.map((group) => (
                    <TableRow
                      aria-selected={selectedId === group.id}
                      className={selectedId === group.id ? "ui-table-row-selected" : undefined}
                      key={group.id}
                      onClick={() => setSelectedId(group.id)}
                    >
                      {columns.name && <TableCell>{group.name}</TableCell>}
                      {columns.family && <TableCell>{group.productFamily || "—"}</TableCell>}
                      {columns.bundle && <TableCell>{String(group.isBundleOffer)}</TableCell>}
                      <TableCell>
                        <div className="offer-group-actions">
                          <Button
                            aria-label={t("viewGroup", { name: group.name })}
                            onClick={(event) => {
                              event.stopPropagation();
                              setDetailGroup(group);
                            }}
                            size="icon"
                            variant="ghost"
                          >
                            <Eye size={14} />
                          </Button>
                          <Button
                            aria-label={t("editGroup", { name: group.name })}
                            onClick={(event) => {
                              event.stopPropagation();
                              openEdit(group);
                            }}
                            size="icon"
                            variant="ghost"
                          >
                            <Pencil size={14} />
                          </Button>
                          <Button
                            aria-label={t("duplicateGroup", { name: group.name })}
                            onClick={(event) => {
                              event.stopPropagation();
                              openDuplicate(group);
                            }}
                            size="icon"
                            variant="ghost"
                          >
                            <Copy size={14} />
                          </Button>
                          <Button
                            aria-label={t("versioning", { name: group.name })}
                            onClick={(event) => {
                              event.stopPropagation();
                              setSelectedVersion(null);
                              setVersionGroup(group);
                            }}
                            size="icon"
                            variant="ghost"
                          >
                            <History size={14} />
                          </Button>
                          <Button
                            aria-label={t("deleteGroup", { name: group.name })}
                            disabled={deleteMutation.isPending}
                            onClick={(event) => {
                              event.stopPropagation();
                              removeGroup(group);
                            }}
                            size="icon"
                            variant="ghost"
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {visibleGroups.length === 0 && (
                    <TableRow>
                      <TableCell className="offer-groups-empty" colSpan={visibleColumnCount}>
                        {t("empty")}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
            <div className="offer-groups-pagination">
              <label>
                {t("rowsPerPage")}
                <select
                  onChange={(event) => {
                    setPageSize(Number(event.target.value));
                    setPage(0);
                  }}
                  value={pageSize}
                >
                  {[10, 25, 50, 100].map((size) => (
                    <option key={size} value={size}>{size}</option>
                  ))}
                </select>
              </label>
              <span>
                {t("pageRange", {
                  start: filteredGroups.length ? page * pageSize + 1 : 0,
                  end: Math.min(filteredGroups.length, (page + 1) * pageSize),
                  total: filteredGroups.length,
                })}
              </span>
              <div className="offer-groups-page-numbers">
                <Button
                  disabled={page === 0}
                  onClick={() => setPage((current) => Math.max(0, current - 1))}
                  size="sm"
                  variant="outline"
                >
                  {t("previous")}
                </Button>
                {pageNumbers.map((pageNumber) => (
                  <Button
                    aria-current={pageNumber === page ? "page" : undefined}
                    key={pageNumber}
                    onClick={() => setPage(pageNumber)}
                    size="sm"
                    variant={pageNumber === page ? "default" : "outline"}
                  >
                    {pageNumber + 1}
                  </Button>
                ))}
                <Button
                  disabled={page >= pageCount - 1}
                  onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}
                  size="sm"
                  variant="outline"
                >
                  {t("next")}
                </Button>
              </div>
            </div>
          </>
        )}
      </section>

      <Dialog
        onOpenChange={setFormOpen}
        open={formOpen}
      >
        <DialogContent className="offer-group-dialog">
          <DialogHeader>
            <DialogTitle>{t(formMode === "edit" ? "editTitle" : "addTitle")}</DialogTitle>
            <DialogDescription>{t("formDescription")}</DialogDescription>
          </DialogHeader>
          <form className="offer-group-form" onSubmit={submitGroup}>
            <div className="offer-group-form-grid">
              <label>
                <span>{t("name")} *</span>
                <Input
                  maxLength={160}
                  onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
                  required
                  value={draft.name}
                />
              </label>
              <label>
                <span>{t("family")} *</span>
                <select
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, productFamily: event.target.value }))
                  }
                  required
                  value={draft.productFamily ?? ""}
                >
                  <option value="">{t("select")}</option>
                  {["GSM", "GSM Postpaid", "Fixed Data", "Approval Test", "Bulk-Messaging", "Mobile"].map((family) => (
                    <option key={family} value={family}>{family}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t("poSubGroup")}</span>
                <select
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, poSubGroup: event.target.value }))
                  }
                  value={draft.poSubGroup ?? ""}
                >
                  <option value="">{t("select")}</option>
                  {["Subgroup1", "Subgroup2"].map((subGroup) => (
                    <option key={subGroup} value={subGroup}>{subGroup}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t("displayOnChannel")}</span>
                <select
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, displayOnChannel: event.target.value }))
                  }
                  value={draft.displayOnChannel ?? ""}
                >
                  <option value="">{t("select")}</option>
                  {["CRM", "POS", "SCM"].map((channel) => (
                    <option key={channel} value={channel}>{channel}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t("customerType")}</span>
                <select
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, customerType: event.target.value }))
                  }
                  value={draft.customerType ?? ""}
                >
                  <option value="">{t("select")}</option>
                  {["Enterprise", "Residential"].map((customerType) => (
                    <option key={customerType} value={customerType}>{customerType}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t("description")}</span>
                <textarea
                  maxLength={2000}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, description: event.target.value }))
                  }
                  rows={3}
                  value={draft.description ?? ""}
                />
              </label>
              <label>
                <span>{t("isBundleOffer")}</span>
                <select
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, isBundleOffer: event.target.value === "yes" }))
                  }
                  value={draft.isBundleOffer ? "yes" : "no"}
                >
                  <option value="no">{t("no")}</option>
                  <option value="yes">{t("yes")}</option>
                </select>
              </label>
              <label>
                <span>{t("startDate")} *</span>
                <Input
                  min={formMode === "edit" ? undefined : formatDateInput(new Date())}
                  onChange={(event) => setDraft((current) => ({ ...current, startDate: event.target.value }))}
                  required
                  type="date"
                  value={draft.startDate}
                />
              </label>
              <label>
                <span>{t("endDate")}</span>
                <Input
                  disabled
                  type="date"
                  value={formMode === "edit" ? dateBefore(draft.startDate) : ""}
                />
              </label>
              <label>
                <span>{t("versionChangeNote")}</span>
                <textarea
                  maxLength={2000}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, versionChangeNote: event.target.value }))
                  }
                  rows={3}
                  value={draft.versionChangeNote ?? ""}
                />
              </label>
            </div>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="offer-group-form-actions">
              <Button onClick={() => setFormOpen(false)} type="button" variant="outline">
                {t("cancel")}
              </Button>
              <Button disabled={saveMutation.isPending} type="submit">
                {saveMutation.isPending ? t("saving") : t("submit")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog onOpenChange={(open) => !open && setDetailGroup(null)} open={Boolean(detailGroup)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{detailGroup?.name}</DialogTitle>
            <DialogDescription>{t("groupDetails")}</DialogDescription>
          </DialogHeader>
          {detailGroup && (
            <dl className="offer-group-detail-fields">
              <div><dt>{t("family")}</dt><dd>{detailGroup.productFamily || "—"}</dd></div>
              <div><dt>{t("poSubGroup")}</dt><dd>{detailGroup.poSubGroup || "—"}</dd></div>
              <div><dt>{t("displayOnChannel")}</dt><dd>{detailGroup.displayOnChannel || "—"}</dd></div>
              <div><dt>{t("customerType")}</dt><dd>{detailGroup.customerType || "—"}</dd></div>
              <div><dt>{t("description")}</dt><dd>{detailGroup.description || "—"}</dd></div>
              <div><dt>{t("isBundleOffer")}</dt><dd>{String(detailGroup.isBundleOffer)}</dd></div>
              <div><dt>{t("startDate")}</dt><dd>{detailGroup.startDate}</dd></div>
              <div><dt>{t("endDate")}</dt><dd>{detailGroup.endDate || "—"}</dd></div>
              <div><dt>{t("versionChangeNote")}</dt><dd>{detailGroup.versionChangeNote || "—"}</dd></div>
            </dl>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        onOpenChange={(open) => {
          if (!open) {
            setVersionGroup(null);
            setSelectedVersion(null);
          }
        }}
        open={Boolean(versionGroup)}
      >
        <DialogContent className="offer-group-versions-dialog">
          <DialogHeader>
            <DialogTitle>{t("versionTitle")}</DialogTitle>
            <DialogDescription>{versionGroup?.name}</DialogDescription>
          </DialogHeader>
          {versionsQuery.isLoading ? (
            <p className="offer-groups-state">{t("loading")}</p>
          ) : versionsQuery.isError ? (
            <p className="offer-groups-state error-text" role="alert">{versionsQuery.error.message}</p>
          ) : (
            <div className="offer-groups-table-wrap">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("name")}</TableHead>
                    <TableHead>{t("versionNo")}</TableHead>
                    <TableHead>{t("versionStatus")}</TableHead>
                    <TableHead>{t("startDate")}</TableHead>
                    <TableHead>{t("endDate")}</TableHead>
                    <TableHead>{t("locked")}</TableHead>
                    <TableHead>{t("lockedByUser")}</TableHead>
                    <TableHead>{t("versionChangeNote")}</TableHead>
                    <TableHead>{t("view")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {versionsQuery.data?.map((version) => (
                    <TableRow key={version.versionNo}>
                      <TableCell>{version.name}</TableCell>
                      <TableCell>{version.versionNo}</TableCell>
                      <TableCell>{version.versionStatus}</TableCell>
                      <TableCell>{version.startDate}</TableCell>
                      <TableCell>{version.endDate || "—"}</TableCell>
                      <TableCell>{version.locked ? t("yes") : "—"}</TableCell>
                      <TableCell>{version.lockedByUser || "—"}</TableCell>
                      <TableCell>{version.versionChangeNote || "—"}</TableCell>
                      <TableCell>
                        <Button
                          aria-label={t("viewVersion", { version: version.versionNo })}
                          onClick={() => setSelectedVersion(version)}
                          size="icon"
                          variant="ghost"
                        >
                          <Eye size={14} />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!versionsQuery.data?.length && (
                    <TableRow><TableCell className="offer-groups-empty" colSpan={9}>{t("noVersions")}</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        onOpenChange={(open) => !open && setSelectedVersion(null)}
        open={Boolean(selectedVersion)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t("versionSnapshotTitle", { version: selectedVersion?.versionNo ?? 0 })}
            </DialogTitle>
            <DialogDescription>{t("versionSnapshotDescription")}</DialogDescription>
          </DialogHeader>
          {versionSnapshotQuery.isLoading ? (
            <p className="offer-groups-state">{t("loading")}</p>
          ) : versionSnapshotQuery.isError ? (
            <p className="offer-groups-state error-text" role="alert">
              {versionSnapshotQuery.error.message}
            </p>
          ) : (
            <dl className="offer-group-detail-fields">
              {Object.entries(versionSnapshotQuery.data ?? {}).map(([field, value]) => (
                <div key={field}>
                  <dt>
                    {field in SNAPSHOT_LABELS
                      ? t(SNAPSHOT_LABELS[field as keyof typeof SNAPSHOT_LABELS])
                      : field}
                  </dt>
                  <dd>{value === null || value === "" ? "—" : String(value)}</dd>
                </div>
              ))}
            </dl>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
