"use client";

import { FileJson, PackageOpen, Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { offerField, type JsonValue } from "@/lib/catalog-api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const DETAILS_TABS = [
  "offerInfo",
  "availability",
  "contract",
  "price",
  "specification",
] as const;
type DetailTab = (typeof DETAILS_TABS)[number];

export function OfferDetail({
  offer,
  onEdit,
  onDelete,
  deleting,
}: Readonly<{
  offer: Record<string, JsonValue> | null;
  onEdit: () => void;
  onDelete: () => void;
  deleting: boolean;
}>) {
  const t = useTranslations("catalog");
  const [tab, setTab] = useState<DetailTab>("offerInfo");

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
          <Button onClick={onEdit} size="sm" variant="outline">
            <Pencil size={13} />
            {t("offers.edit")}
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
          const entries = Object.entries(offer).filter(([field]) =>
            key === "offerInfo" || words[key].some((word) => field.toLowerCase().includes(word)),
          );
          return (
            <TabsContent className="detail-content" key={key} value={key}>
              {entries.length ? (
                <dl className="detail-fields">
                  {entries.map(([field, value]) => (
                    <div className="detail-field" key={field}>
                      <dt>{formatLabel(field)}</dt>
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
    </section>
  );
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
