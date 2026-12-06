"use client";

import * as React from "react";
import { Plus, DollarSign, MoreVertical } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DebtorView } from "@/types/view";
import { formatCurrencyUzs } from "@/lib/format";

interface DebtorCardProps {
  debtor: DebtorView;
  debtLimit: number;
  onAddDebt: (debtorId: number) => void;
  onAddPayment: (debtorId: number) => void;
  onDelete: (debtorId: number) => void;
}

export function DebtorCard({ debtor, debtLimit, onAddDebt, onAddPayment, onDelete }: DebtorCardProps) {
  const router = useRouter();
  const tDashboard = useTranslations("dashboard");
  const tCommon = useTranslations("common");

  const getDebtorStatus = (totalDebt: number, isOverdue: boolean) => {
    if (totalDebt <= 0) {
      return {
        label: tDashboard("statusPaid"),
        variant: "default" as const,
        color: "text-foreground",
        className: "bg-green-600/20 text-green-700 dark:text-green-500 p-1 px-2",
      };
    } else if (isOverdue) {
      return {
        label: tDashboard("statusExpired"),
        variant: "default" as const,
        color: "text-foreground",
        className: "bg-red-600/15 text-red-700 dark:text-red-500 p-1 px-2",
      };
    } else if (totalDebt > debtLimit) {
      return {
        label: tDashboard("statusOverLimit"),
        variant: "default" as const,
        color: "text-foreground",
        className: "bg-red-600/15 text-red-700 dark:text-red-500 p-1 px-2",
      };
    } else {
      return {
        label: tDashboard("statusDebtor"),
        variant: "secondary" as const,
        color: "text-foreground",
        className: "bg-yellow-600/20 text-yellow-700 dark:text-yellow-500 p-1 px-2",
      };
    }
  };

  const status = getDebtorStatus(debtor.totalDebt, debtor.isOverdue);

  return (
    <Card className="overflow-hidden py-4">
      <CardContent className="px-4">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-start gap-2">
              <h3 className="text-base font-medium">
                <Link
                  className="focus-visible:ring-ring rounded-sm hover:underline focus-visible:ring-2 focus-visible:outline-none"
                  href={`/dashboard/default/debitor/${debtor.externalId}`}
                >
                  {debtor.firstName} {debtor.lastName}
                </Link>
              </h3>
              <Badge variant={status.variant} className={`mr-2 text-xs ${status.className}`}>
                {status.label}
              </Badge>
            </div>

            {/* <div className="mt-2 space-y-1">
              {debtor.phoneNumber && (
                <div className="text-muted-foreground flex items-center gap-2 text-sm">
                  <Phone className="h-3.5 w-3.5" />
                  <a href={`tel:${debtor.phoneNumber}`} className="hover:underline">
                    {debtor.phoneNumber}
                  </a>
                </div>
              )}
              {debtor.address && (
                <div className="text-muted-foreground flex items-center gap-2 text-sm">
                  <MapPin className="h-3.5 w-3.5" />
                  <span className="line-clamp-1">{debtor.address}</span>
                </div>
              )}
            </div> */}

            <div className={`mt-3 text-xl font-semibold tabular-nums ${status.color}`}>
              {formatCurrencyUzs(debtor.totalDebt)}
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="h-8 w-8">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => router.push(`/dashboard/default/debitor/${debtor.externalId}`)}>
                {tCommon("view")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onDelete(debtor.id)} className="text-red-600">
                {tCommon("delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="mt-4 flex gap-2">
          <Button size="sm" variant="outline" className="h-10 flex-1 gap-1.5" onClick={() => onAddDebt(debtor.id)}>
            <Plus className="h-4 w-4" />
            {tDashboard("debt")}
          </Button>
          <Button size="sm" className="h-10 flex-1 gap-1.5" onClick={() => onAddPayment(debtor.id)}>
            <DollarSign className="h-4 w-4" />
            {tDashboard("payment")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
