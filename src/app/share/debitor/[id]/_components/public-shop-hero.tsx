"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Copy, CreditCard, Phone, Store } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useMoney } from "@/lib/shop-locale-context";

export type PublicShop = {
  name: string;
  phone: string;
  paymentLink: string;
  paymentDetails: string;
};

/**
 * First screen of the public page: what the customer owes and to whom, how to call the shop
 * and how to pay. Details (history, payments) follow below.
 */
export function PublicShopHero({
  shop,
  balance,
  debtorName,
}: {
  shop: PublicShop;
  balance: number;
  debtorName: string;
}) {
  const t = useTranslations("publicShare");
  const money = useMoney();
  const [copied, setCopied] = React.useState(false);
  const owes = balance > 0;

  return (
    <section className="bg-card rounded-2xl border p-6 text-center shadow-sm md:p-8">
      <p className="text-muted-foreground flex items-center justify-center gap-2 text-sm font-medium">
        <Store className="size-4" aria-hidden />
        {shop.name}
      </p>
      <p className="text-muted-foreground mt-4 text-sm">{t("hello", { name: debtorName })}</p>
      <h1 className="mt-1 text-base font-medium">{owes ? t("yourDebt") : t("noDebt")}</h1>
      {owes && <p className="mt-2 text-4xl font-bold tracking-tight tabular-nums md:text-5xl">{money(balance)}</p>}

      <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
        {owes && shop.paymentLink && (
          <Button asChild size="lg" className="h-12 gap-2">
            <a href={shop.paymentLink} target="_blank" rel="noopener noreferrer nofollow">
              <CreditCard className="size-5" />
              {t("payNow")}
            </a>
          </Button>
        )}
        {shop.phone && (
          <Button asChild size="lg" variant="outline" className="h-12 gap-2">
            <a href={`tel:${shop.phone.replace(/[^\d+]/g, "")}`}>
              <Phone className="size-5" />
              {t("callShop")}
            </a>
          </Button>
        )}
      </div>
      {shop.phone && <p className="text-muted-foreground mt-2 text-sm tabular-nums">{shop.phone}</p>}

      {owes && shop.paymentDetails && (
        <div className="bg-muted/40 mx-auto mt-6 max-w-md rounded-xl border p-4 text-left">
          <p className="text-muted-foreground text-xs font-medium">{t("paymentDetails")}</p>
          <div className="mt-1 flex items-start justify-between gap-3">
            <p className="text-sm font-medium break-words whitespace-pre-line">{shop.paymentDetails}</p>
            <Button
              size="icon"
              variant="ghost"
              className="shrink-0"
              aria-label={t("copy")}
              onClick={() =>
                void navigator.clipboard.writeText(shop.paymentDetails).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                })
              }
            >
              <Copy className="size-4" />
            </Button>
          </div>
          {copied && <p className="mt-1 text-xs text-green-600">{t("copied")}</p>}
        </div>
      )}
    </section>
  );
}

/** Footer link: the best advert for the product is a page people already trust. */
export function PoweredByEasyDebt() {
  const t = useTranslations("publicShare");
  return (
    <footer className="text-muted-foreground py-6 text-center text-xs">
      <a
        href="https://easydebt.uz"
        target="_blank"
        rel="noopener"
        className="hover:text-foreground underline-offset-4 hover:underline"
      >
        {t("poweredBy")}
      </a>
    </footer>
  );
}
