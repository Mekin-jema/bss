"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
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
  createProductOfferPrice,
  deleteProductOfferPrice,
  fetchProductOfferPrices,
  updateProductOfferPrice,
  type ProductOfferPrice,
  type ProductOfferPriceInput,
} from "@/lib/product-offer-prices";

const EMPTY_PRICE: ProductOfferPriceInput = {
  priceMode: "",
  priceCategory: "",
  priceName: "",
  price: 0,
};

export function ProductOfferPrices() {
  const t = useTranslations("catalog.offerPrices");
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ProductOfferPrice | null>(null);
  const [draft, setDraft] = useState<ProductOfferPriceInput>(EMPTY_PRICE);
  const [error, setError] = useState<string | null>(null);
  const pricesQuery = useQuery({
    queryKey: ["catalog", "product-offer-prices"],
    queryFn: fetchProductOfferPrices,
  });
  const saveMutation = useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ProductOfferPriceInput }) =>
      id ? updateProductOfferPrice(id, input) : createProductOfferPrice(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["catalog", "product-offer-prices"] });
      setDialogOpen(false);
      setEditing(null);
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteProductOfferPrice,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["catalog", "product-offer-prices"] }),
  });
  const prices = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return (pricesQuery.data ?? []).filter((item) =>
      [item.priceMode, item.priceCategory, item.priceName]
        .some((value) => value.toLocaleLowerCase().includes(term)),
    );
  }, [pricesQuery.data, search]);

  function openCreate() {
    setDraft(EMPTY_PRICE);
    setEditing(null);
    setError(null);
    setDialogOpen(true);
  }

  function openEdit(entry: ProductOfferPrice) {
    setDraft({
      priceMode: entry.priceMode,
      priceCategory: entry.priceCategory,
      priceName: entry.priceName,
      price: entry.price,
    });
    setEditing(entry);
    setError(null);
    setDialogOpen(true);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const input = {
      ...draft,
      priceMode: draft.priceMode.trim(),
      priceCategory: draft.priceCategory.trim(),
      priceName: draft.priceName.trim(),
      price: Number(draft.price),
    };
    if (!input.priceMode || !input.priceCategory || !input.priceName || !Number.isFinite(input.price) || input.price < 0) {
      setError(t("invalidFields"));
      return;
    }
    try {
      await saveMutation.mutateAsync({ id: editing?.id, input });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t("saveFailed"));
    }
  }

  return (
    <main className="product-offer-prices-page">
      <div className="product-offer-prices-heading">
        <div>
          <h1>{t("title")}</h1>
          <p>{t("description")}</p>
        </div>
        <Button onClick={openCreate}>
          <Plus size={15} />
          {t("add")}
        </Button>
      </div>
      <div className="product-offer-prices-toolbar">
        <Input
          aria-label={t("search")}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("search")}
          value={search}
        />
      </div>
      {pricesQuery.isLoading ? (
        <p className="product-offer-prices-message">{t("loading")}</p>
      ) : pricesQuery.isError ? (
        <p className="product-offer-prices-message form-error" role="alert">{pricesQuery.error.message}</p>
      ) : prices.length ? (
        <div className="product-offer-prices-table-wrap">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("priceMode")}</TableHead>
                <TableHead>{t("priceCategory")}</TableHead>
                <TableHead>{t("priceName")}</TableHead>
                <TableHead>{t("price")}</TableHead>
                <TableHead>{t("actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {prices.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell>{entry.priceMode}</TableCell>
                  <TableCell>{entry.priceCategory}</TableCell>
                  <TableCell>{entry.priceName}</TableCell>
                  <TableCell>{entry.price.toFixed(2)}</TableCell>
                  <TableCell>
                    <div className="product-offer-prices-actions">
                      <Button onClick={() => openEdit(entry)} size="sm" variant="outline">
                        <Pencil size={13} />
                        {t("edit")}
                      </Button>
                      <Button
                        disabled={deleteMutation.isPending}
                        onClick={async () => {
                          if (!window.confirm(t("confirmDelete", { name: entry.priceName }))) return;
                          try {
                            await deleteMutation.mutateAsync(entry.id);
                          } catch (deleteError) {
                            setError(deleteError instanceof Error ? deleteError.message : t("deleteFailed"));
                          }
                        }}
                        size="sm"
                        variant="outline"
                      >
                        <Trash2 size={13} />
                        {t("delete")}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <p className="product-offer-prices-message">{t(search ? "noSearchResults" : "empty")}</p>
      )}
      {error && <p className="product-offer-prices-message form-error" role="alert">{error}</p>}

      <Dialog
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            setEditing(null);
            setError(null);
          }
        }}
        open={dialogOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t(editing ? "editTitle" : "createTitle")}</DialogTitle>
            <DialogDescription>{t("formDescription")}</DialogDescription>
          </DialogHeader>
          <form className="product-offer-price-form" onSubmit={(event) => void submit(event)}>
            <label className="editor-field">
              <span>{t("priceMode")}</span>
              <Input
                list="price-mode-options"
                onChange={(event) => setDraft((current) => ({ ...current, priceMode: event.target.value }))}
                required
                value={draft.priceMode}
              />
              <datalist id="price-mode-options">
                {["Recurring", "Non-Recurring"].map((item) => <option key={item} value={item} />)}
              </datalist>
            </label>
            <label className="editor-field">
              <span>{t("priceCategory")}</span>
              <Input
                list="price-category-options"
                onChange={(event) => setDraft((current) => ({ ...current, priceCategory: event.target.value }))}
                required
                value={draft.priceCategory}
              />
              <datalist id="price-category-options">
                {["Base Price", "Deposit"].map((item) => <option key={item} value={item} />)}
              </datalist>
            </label>
            <label className="editor-field">
              <span>{t("priceName")}</span>
              <Input
                maxLength={160}
                onChange={(event) => setDraft((current) => ({ ...current, priceName: event.target.value }))}
                required
                value={draft.priceName}
              />
            </label>
            <label className="editor-field">
              <span>{t("price")}</span>
              <Input
                min="0"
                onChange={(event) => setDraft((current) => ({
                  ...current,
                  price: event.target.value === "" ? 0 : Number(event.target.value),
                }))}
                required
                step="0.01"
                type="number"
                value={draft.price}
              />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="product-offer-prices-actions">
              <Button onClick={() => setDialogOpen(false)} type="button" variant="outline">{t("cancel")}</Button>
              <Button disabled={saveMutation.isPending} type="submit">
                {saveMutation.isPending ? t("saving") : t("save")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
