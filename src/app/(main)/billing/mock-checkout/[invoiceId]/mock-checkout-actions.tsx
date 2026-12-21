"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

type Status = "PENDING" | "PAID" | "FAILED" | "CANCELED";

export function MockCheckoutActions({ invoiceId, initialStatus }: { invoiceId: string; initialStatus: Status }) {
  const t = useTranslations("billing");
  const [status, setStatus] = React.useState<Status>(initialStatus);
  const [pending, setPending] = React.useState(false);

  const finish = async (outcome: "paid" | "canceled") => {
    setPending(true);
    try {
      const response = await fetch(`/api/billing/mock/${encodeURIComponent(invoiceId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outcome }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast.error(data.error === "notPending" ? t("mock.notPending") : t("errors.serverError"));
        return;
      }
      setStatus(data.status);
      toast.success(data.status === "PAID" ? t("mock.paid") : t("mock.canceled"));
    } finally {
      setPending(false);
    }
  };

  if (status !== "PENDING") {
    return (
      <div className="space-y-3">
        <p className="text-sm font-medium">
          {status === "PAID" ? t("mock.paid") : status === "CANCELED" ? t("mock.canceled") : t("mock.notPending")}
        </p>
        <Button asChild className="w-full">
          <Link href="/dashboard/billing">{t("mock.back")}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Button className="flex-1" onClick={() => finish("paid")} disabled={pending}>
        {t("mock.pay")}
      </Button>
      <Button className="flex-1" variant="outline" onClick={() => finish("canceled")} disabled={pending}>
        {t("mock.cancel")}
      </Button>
    </div>
  );
}
