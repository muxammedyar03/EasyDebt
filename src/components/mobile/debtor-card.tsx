"use client";

import * as React from "react";
import { ChevronsLeft, ChevronsRight, HandCoins, MoreVertical, Phone, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DebtStatusBadge, getDebtStatus } from "@/components/status/debt-status-badge";
import { RatingBadge, TagChips } from "@/components/status/rating-badge";
import { DebtorView } from "@/types/view";
import { useMoney } from "@/lib/shop-locale-context";
import { cn } from "@/lib/utils";

interface DebtorCardProps {
  debtor: DebtorView;
  debtLimit: number;
  onAddDebt: (debtorId: number) => void;
  onAddPayment: (debtorId: number) => void;
  onDelete: (debtorId: number) => void;
  /** When given, the card shows a checkbox for bulk actions. */
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
}

/** How far (px) a card must be dragged before letting go starts the action. */
export const SWIPE_TRIGGER_PX = 80;
const SWIPE_MAX_PX = 120;

/**
 * Horizontal drag that ignores vertical scrolling: the gesture is only claimed once the finger
 * has moved more sideways than up/down. Right = payment, left = new debt.
 */
export function useSwipe(onSwipeRight: () => void, onSwipeLeft: () => void) {
  const [offset, setOffset] = React.useState(0);
  const start = React.useRef<{ x: number; y: number; id: number } | null>(null);
  const claimed = React.useRef<boolean | null>(null);
  const justSwiped = React.useRef(false);

  const reset = () => {
    start.current = null;
    claimed.current = null;
    setOffset(0);
  };

  return {
    offset,
    handlers: {
      onPointerDown: (e: React.PointerEvent) => {
        if (e.pointerType === "mouse") return; // desktop keeps its buttons; swipe is for touch
        start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
        claimed.current = null;
        justSwiped.current = false;
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (!start.current || start.current.id !== e.pointerId) return;
        const dx = e.clientX - start.current.x;
        const dy = e.clientY - start.current.y;
        if (claimed.current === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
          claimed.current = Math.abs(dx) > Math.abs(dy);
          if (claimed.current) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }
        if (claimed.current) setOffset(Math.max(-SWIPE_MAX_PX, Math.min(SWIPE_MAX_PX, dx)));
      },
      onPointerUp: () => {
        justSwiped.current = Boolean(claimed.current);
        if (claimed.current) {
          if (offset >= SWIPE_TRIGGER_PX) onSwipeRight();
          else if (offset <= -SWIPE_TRIGGER_PX) onSwipeLeft();
        }
        reset();
      },
      onPointerCancel: reset,
      // A drag must not also open the profile link under the finger.
      onClickCapture: (e: React.MouseEvent) => {
        if (justSwiped.current) {
          e.preventDefault();
          e.stopPropagation();
          justSwiped.current = false;
        }
      },
    },
  };
}

export function DebtorCard({
  debtor,
  debtLimit,
  onAddDebt,
  onAddPayment,
  onDelete,
  selected,
  onSelectedChange,
}: DebtorCardProps) {
  const money = useMoney();
  const router = useRouter();
  const tDashboard = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const tMobile = useTranslations("mobileCard");

  const status = getDebtStatus({
    totalDebt: debtor.totalDebt,
    isOverdue: debtor.isOverdue,
    debtLimit: debtor.debtLimit ?? debtLimit,
  });
  const { offset, handlers } = useSwipe(
    () => onAddPayment(debtor.id),
    () => onAddDebt(debtor.id),
  );
  const reached = Math.abs(offset) >= SWIPE_TRIGGER_PX;
  const href = `/dashboard/debtors/${debtor.externalId}`;

  return (
    <div className="relative overflow-hidden rounded-xl">
      {/* Revealed behind the card while dragging. */}
      <div aria-hidden className="absolute inset-0 flex items-stretch">
        <div
          className={cn(
            "flex flex-1 items-center gap-2 bg-green-600 pl-5 text-sm font-medium text-white transition-opacity",
            offset > 0 ? "opacity-100" : "opacity-0",
            reached && offset > 0 && "bg-green-700",
          )}
        >
          <HandCoins className="size-5" />
          {tDashboard("payment")}
        </div>
        <div
          className={cn(
            "flex flex-1 items-center justify-end gap-2 bg-blue-600 pr-5 text-sm font-medium text-white transition-opacity",
            offset < 0 ? "opacity-100" : "opacity-0",
            reached && offset < 0 && "bg-blue-700",
          )}
        >
          {tDashboard("debt")}
          <Plus className="size-5" />
        </div>
      </div>

      <div
        {...handlers}
        style={{ transform: `translateX(${offset}px)`, touchAction: "pan-y" }}
        className={cn(
          "bg-card relative rounded-xl border p-4 shadow-xs select-none",
          offset === 0 && "transition-transform duration-200",
          selected && "ring-primary ring-2",
        )}
      >
        <div className="flex items-start gap-3">
          {onSelectedChange && (
            <Checkbox
              checked={Boolean(selected)}
              onCheckedChange={(value) => onSelectedChange(Boolean(value))}
              aria-label={tMobile("select", { name: `${debtor.firstName} ${debtor.lastName}` })}
              className="mt-1"
            />
          )}
          <div className="min-w-0 flex-1">
            <Link
              className="focus-visible:ring-ring block truncate rounded-sm text-base font-medium hover:underline focus-visible:ring-2 focus-visible:outline-none"
              href={href}
            >
              {debtor.firstName} {debtor.lastName}
            </Link>
            <TagChips tags={debtor.tags} className="mt-1" />
          </div>
          <DebtStatusBadge status={status} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="-mr-2 size-8" aria-label={tCommon("actions")}>
                <MoreVertical className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => router.push(href)}>{tCommon("view")}</DropdownMenuItem>
              <DropdownMenuItem onClick={() => onAddDebt(debtor.id)}>{tDashboard("debt")}</DropdownMenuItem>
              {debtor.phoneNumber && (
                <DropdownMenuItem asChild>
                  <a href={`tel:${debtor.phoneNumber}`}>
                    <Phone className="mr-2 size-4" />
                    {tMobile("call")}
                  </a>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => onDelete(debtor.id)} className="text-red-600">
                {tCommon("delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="mt-3 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="text-2xl font-bold tabular-nums">{money(debtor.totalDebt)}</div>
            <div className="mt-1 flex items-center gap-2">
              <RatingBadge rating={debtor.rating} />
            </div>
          </div>
          <Button className="h-11 shrink-0 gap-1.5 px-5" onClick={() => onAddPayment(debtor.id)}>
            <HandCoins className="size-4" />
            {tDashboard("payment")}
          </Button>
        </div>

        <p className="text-muted-foreground mt-3 flex items-center justify-center gap-1 text-[11px]">
          <ChevronsRight className="size-3" />
          {tMobile("swipeHint")}
          <ChevronsLeft className="size-3" />
        </p>
      </div>
    </div>
  );
}
