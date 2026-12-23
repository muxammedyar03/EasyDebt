"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { HandCoins, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { QuickAddPayment } from "@/features/make-payment/ui";
import { useCan } from "@/lib/permissions-context";
import type { NotificationItem } from "./notifications-client";

/** Act on a notification right where it is: open the debtor, or take their payment. */
export function NotificationActions({ n, compact = false }: { n: NotificationItem; compact?: boolean }) {
  const t = useTranslations("notifications");
  const router = useRouter();
  const canPay = useCan("payments.create");
  const canView = useCan("debtors.view");
  const [paying, setPaying] = React.useState(false);
  if (!n.debtor_external_id || !canView) return null;
  const owes = (n.debtor_total_debt ?? 0) > 0;
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" asChild className={compact ? "h-8" : undefined}>
        <Link href={`/dashboard/debtors/${n.debtor_external_id}`}>
          <UserRound className="size-4" />
          {t("openProfile")}
        </Link>
      </Button>
      {canPay && owes && n.debtor_id && (
        <>
          <Button size="sm" className={compact ? "h-8" : undefined} onClick={() => setPaying(true)}>
            <HandCoins className="size-4" />
            {t("takePayment")}
          </Button>
          <QuickAddPayment
            open={paying}
            onOpenChange={setPaying}
            debtorId={n.debtor_id}
            debtorName={n.debtor_name ?? ""}
            totalDebt={n.debtor_total_debt ?? 0}
            onSuccess={() => {
              setPaying(false);
              router.refresh();
            }}
          />
        </>
      )}
    </div>
  );
}
