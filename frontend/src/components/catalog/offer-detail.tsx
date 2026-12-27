"use client";

import { FileJson, History, PackageOpen, Pencil, Copy, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  offerField,
  offerId,
  productOfferStatusForAction,
  updateProductOffer,
  type JsonValue,
  type ProductOfferApprovalAction,
} from "@/lib/catalog-api";
import { useProductOfferVersions } from "@/hooks/use-product-offers";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const DETAILS_TABS = [
  "offerInfo",
  "availability",
  "contract",
  "price",
  "specification",
  "versions",
] as const;
type DetailTab = (typeof DETAILS_TABS)[number];

export function OfferDetail({
  offer,
  onEdit,
  onDuplicate,
  onDelete,
  deleting,
}: Readonly<{
  offer: Record<string, JsonValue> | null;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  deleting: boolean;
}>) {
  const t = useTranslations("catalog");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<DetailTab>("offerInfo");
  const [versioningOpen, setVersioningOpen] = useState(false);
  const [versionAction, setVersionAction] =
    useState<ProductOfferApprovalAction>("Direct Approve");
  const [versionStartDate, setVersionStartDate] = useState("");
  const [versionChangeNote, setVersionChangeNote] = useState("");
  const [versionError, setVersionError] = useState<string | null>(null);
  const versionsQuery = useProductOfferVersions(offer ? offerId(offer, 0) : null);
  const versionMutation = useMutation({
    mutationFn: async () => {
      if (!offer) throw new Error(t("versions.noOfferSelected"));
      const startDate = versionStartDate.trim();
      if (!startDate) throw new Error(t("versions.startDateRequired"));
      const id = offerId(offer, 0);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
        throw new Error(t("versions.invalidOfferId"));
      }
      const attributes = isRecord(offer.attributes) ? offer.attributes : {};
      const status = productOfferStatusForAction(versionAction, startDate);
      return updateProductOffer(id, {
        status,
        attributes: {
          ...attributes,
          startDate,
          versionChangeNote: versionChangeNote.trim(),
        },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["catalog", "product-offers"] });
      setVersioningOpen(false);
      setVersionError(null);
    },
    onError: (error) => setVersionError(error.message),
  });

  if (!offer) {
    return (
      <section className="offer-detail offer-detail-empty" aria-label={t("detail.title")}>
        <div className="empty-detail-icon"><PackageOpen size={24} /></div>
        <h3>{t("detail.noSelection")}</h3>
        <p>{t("detail.selectHint")}</p>
      </section>
    );
  }

  const name = offerField(offer, ["name"]);
  const words: Record<DetailTab, string[]> = {
    offerInfo: [],
    availability: ["availability", "available"],
    contract: ["contract", "term"],
    price: ["price", "amount", "currency", "charge"],
    specification: ["specification", "spec", "characteristic"],
    versions: [],
  };
  const entries = Object.entries(offer).flatMap(([field, value]) =>
    field === "attributes" && isRecord(value) ? Object.entries(value) : [[field, value] as [string, JsonValue]],
  );
  const displayLabels: Record<string, string> = {
    offerId: "detail.field.offerId",
    offerID: "detail.field.offerId",
    externalId: "detail.field.externalOfferId",
    externalOfferId: "detail.field.externalOfferId",
    offerCode: "detail.field.offerId",
    name: "detail.field.poName",
    poName: "detail.field.poName",
    productFamily: "detail.field.family",
    family: "detail.field.family",
    familyName: "detail.field.family",
    upcDescription: "detail.field.upcDescription",
    billingDescription: "detail.field.billingDescription",
    marketingDescription: "detail.field.marketingDescription",
  };

  return (
    <section className="offer-detail" aria-label={t("detail.title")}>
      <div className="detail-heading">
        <div>
          <span className="detail-eyebrow">{t("detail.selectedOffer")}</span>
          <h2>{name || t("offers.unnamed")}</h2>
          <p>{t("detail.family")}: <b>{offerField(offer, ["productFamily"]) || "—"}</b></p>
        </div>
        <div className="price-tile">
          <span>{t("detail.offerPrice")}</span>
          <strong>{offerField(offer, ["price"]) || "—"}</strong>
          <small>{t("detail.sourceValue")}</small>
        </div>
        <div className="detail-actions">
          <Button
            onClick={() => {
              const status = offerField(offer, ["status"]).toLocaleLowerCase();
              setVersionAction(status === "intermediate" ? "Intermediate" : "Direct Approve");
              setVersionStartDate(offerField(offer, ["startDate"]) || new Date().toISOString().slice(0, 10));
              setVersionChangeNote(offerField(offer, ["versionChangeNote"]));
              setVersionError(null);
              setVersioningOpen(true);
            }}
            size="sm"
            variant="outline"
          >
            <History size={13} />
            {t("versions.manage")}
          </Button>
          <Button onClick={onEdit} size="sm" variant="outline">
            <Pencil size={13} />
            {t("offers.edit")}
          </Button>
          <Button onClick={onDuplicate} size="sm" variant="outline">
            <Copy size={13} />
            {t("offers.duplicate")}
          </Button>
          <Button disabled={deleting} onClick={onDelete} size="sm" variant="outline">
            <Trash2 size={13} />
            {t("offers.delete")}
          </Button>
          <Dialog>
            <DialogTrigger className="raw-response-trigger">
              <FileJson size={14} />
              {t("detail.rawResponse")}
            </DialogTrigger>
            <DialogContent className="raw-response-dialog">
              <DialogHeader>
                <DialogTitle>{t("detail.rawResponseTitle")}</DialogTitle>
                <DialogDescription>{t("detail.rawResponseDescription")}</DialogDescription>
              </DialogHeader>
              <pre className="raw-json">{JSON.stringify(offer, null, 2)}</pre>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Tabs
        className="detail-tabs-root"
        onValueChange={(value) => {
          const nextTab = DETAILS_TABS.find((candidate) => candidate === value);
          if (nextTab) setTab(nextTab);
        }}
        value={tab}
      >
        <TabsList aria-label={t("detail.tabs")} className="detail-tabs">
          {DETAILS_TABS.map((key) => (
            <TabsTrigger className="detail-tab" key={key} value={key}>
              {t(`detail.${key}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        {DETAILS_TABS.map((key) => {
          const tabEntries = entries.filter(([field]) =>
            key === "offerInfo" || words[key].some((word) => field.toLowerCase().includes(word)),
          );
          return (
            <TabsContent className="detail-content" key={key} value={key}>
              {key === "versions" ? (
                versionsQuery.isLoading ? (
                  <div className="detail-empty-message">{t("versions.loading")}</div>
                ) : versionsQuery.isError ? (
                  <div className="detail-empty-message error-text" role="alert">
                    {versionsQuery.error.message}
                  </div>
                ) : versionsQuery.data?.length ? (
                  <ol className="version-list">
                    {versionsQuery.data.map((version) => {
                      const fields = Object.entries(version.snapshot).flatMap(([field, value]) =>
                        field === "attributes" && isRecord(value)
                          ? Object.entries(value)
                          : [[field, value] as [string, JsonValue]],
                      );
                      return (
                        <li className="version-item" key={version.version}>
                          <span className="version-number">
                            <History size={13} />
                            {t("versions.version", { version: version.version })}
                          </span>
                          <span className="status-chip status-neutral">{version.status}</span>
                          <span className="version-name">
                            {offerField(version.snapshot, ["name", "poName"]) || t("offers.unnamed")}
                          </span>
                          <time dateTime={version.createdAt}>
                            {new Date(version.createdAt).toLocaleString(locale)}
                          </time>
                          <details className="version-snapshot">
                            <summary>{t("versions.viewSnapshot")}</summary>
                            <dl className="detail-fields">
                              {fields.map(([field, value]) => (
                                <div className="detail-field" key={field}>
                                  <dt>{displayLabels[field] ? t(displayLabels[field]) : formatLabel(field)}</dt>
                                  <dd>{formatValue(value)}</dd>
                                </div>
                              ))}
                            </dl>
                          </details>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <div className="detail-empty-message">{t("versions.empty")}</div>
                )
              ) : tabEntries.length ? (
                <dl className="detail-fields">
                  {tabEntries.map(([field, value]) => (
                    <div className="detail-field" key={field}>
                      <dt>{displayLabels[field] ? t(displayLabels[field]) : formatLabel(field)}</dt>
                      <dd>{formatValue(value)}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <div className="detail-empty-message">{t("detail.noFields")}</div>
              )}
            </TabsContent>
          );
        })}
      </Tabs>
      <div className="detail-footnote">{t("detail.responseNote")}</div>
      <Dialog
        onOpenChange={(open) => {
          setVersioningOpen(open);
          if (!open) setVersionError(null);
        }}
        open={versioningOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("versions.manageTitle")}</DialogTitle>
            <DialogDescription>{t("versions.manageDescription")}</DialogDescription>
          </DialogHeader>
          <form
            className="versioning-form"
            onSubmit={(event) => {
              event.preventDefault();
              versionMutation.mutate();
            }}
          >
            <label className="editor-field">
              <span>{t("versions.action")}</span>
              <select
                onChange={(event) => {
                  if (
                    event.target.value === "Direct Approve" ||
                    event.target.value === "Intermediate"
                  ) {
                    setVersionAction(event.target.value);
                  }
                }}
                value={versionAction}
              >
                <option value="Direct Approve">{t("versions.directApprove")}</option>
                <option value="Intermediate">{t("versions.intermediate")}</option>
              </select>
            </label>
            <p className="versioning-help">{t("versions.actionHelp")}</p>
            <label className="editor-field">
              <span>{t("versions.startDate")}</span>
              <Input
                onChange={(event) => setVersionStartDate(event.target.value)}
                required
                type="date"
                value={versionStartDate}
              />
            </label>
            <label className="editor-field">
              <span>{t("versions.changeNote")}</span>
              <Input
                maxLength={500}
                onChange={(event) => setVersionChangeNote(event.target.value)}
                value={versionChangeNote}
              />
            </label>
            {versionError && <p className="form-error" role="alert">{versionError}</p>}
            <div className="versioning-actions">
              <Button onClick={() => setVersioningOpen(false)} type="button" variant="outline">
                {t("versions.cancel")}
              </Button>
              <Button disabled={versionMutation.isPending} type="submit">
                {versionMutation.isPending ? t("versions.saving") : t("versions.saveAction")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function isRecord(value: JsonValue): value is Record<string, JsonValue> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatLabel(value: string): string {
  return value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (letter) => letter.toUpperCase());
}

function formatValue(value: JsonValue): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
