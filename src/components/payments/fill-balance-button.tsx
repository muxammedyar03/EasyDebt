"use client";

import { Magnet } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { useMoney } from "@/lib/shop-locale-context";

interface FillBalanceButtonProps {
  balance?: number;
  disabled?: boolean;
  onFill: () => void;
}

/** Magnet button next to a payment amount field: puts the whole remaining balance into the field. */
export function FillBalanceButton({ balance, disabled, onFill }: FillBalanceButtonProps) {
  const money = useMoney();
  const t = useTranslations("common");
  if (balance === undefined || !Number.isFinite(balance) || balance <= 0) return null;

  const title = t("fillFullBalance", { amount: money(balance) });
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className="size-9 shrink-0"
      onClick={onFill}
      disabled={disabled}
      title={title}
      aria-label={title}
    >
      <Magnet className="size-4" />
    </Button>
  );
}
