"use client";

import * as React from "react";
import {
  Controller,
  type Control,
  type FieldArrayWithId,
  type FieldErrors,
  type UseFormRegister,
} from "react-hook-form";
import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AddDebtorsBatchFormData } from "@/lib/validation";
import { DebtorCardBase, NOTCHED_INPUT_CLASS, NotchedField } from "./debtor-card-base";

export interface DebtorEntryRowProps {
  field: FieldArrayWithId<AddDebtorsBatchFormData, "debtors", "id">;
  index: number;
  totalRows: number;
  canAddMore: boolean;
  isLoading: boolean;
  watchedRow?: AddDebtorsBatchFormData["debtors"][number];
  rowErrors?: FieldErrors<AddDebtorsBatchFormData["debtors"][number]>;
  register: UseFormRegister<AddDebtorsBatchFormData>;
  control: Control<AddDebtorsBatchFormData>;
  onDuplicate: (index: number) => void;
  onRemove: (index: number) => void;
  rowRef?: (el: HTMLDivElement | null) => void;
}

export function DebtorEntryRow({
  index,
  totalRows,
  canAddMore,
  isLoading,
  watchedRow,
  rowErrors,
  register,
  control,
  onDuplicate,
  onRemove,
  rowRef,
}: DebtorEntryRowProps) {
  const translate = useTranslations();

  const amountText = watchedRow?.debt_amount?.trim();
  const parsedAmount = amountText ? Number(amountText.replace(/\s/g, "")) : 0;
  const numericAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;
  const hasRowErrors = Boolean(rowErrors?.first_name || rowErrors?.last_name);

  const amountId = `debtor-${index}-amount`;
  const descriptionId = `debtor-${index}-description`;

  return (
    <DebtorCardBase
      index={index}
      totalRows={totalRows}
      canAddMore={canAddMore}
      isLoading={isLoading}
      firstName={watchedRow?.first_name}
      lastName={watchedRow?.last_name}
      subtotalAmount={numericAmount}
      hasErrors={hasRowErrors}
      identityErrors={rowErrors}
      register={register}
      control={control}
      onDuplicate={onDuplicate}
      onRemove={onRemove}
      rowRef={rowRef}
    >
      <NotchedField id={amountId} label={translate("debt.amount")} className="lg:col-span-4">
        <Controller
          name={`debtors.${index}.debt_amount`}
          control={control}
          render={({ field }) => (
            <div className="relative">
              <Input
                id={amountId}
                type="text"
                autoComplete="off"
                placeholder="0"
                value={field.value ?? ""}
                onChange={(e) => field.onChange(formatNumber(e.target.value))}
                onBlur={field.onBlur}
                inputMode="numeric"
                className={cn(NOTCHED_INPUT_CLASS, "pr-12 tabular-nums")}
                disabled={isLoading}
              />
              <span className="text-muted-foreground pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs select-none">
                {translate("common.som")}
              </span>
            </div>
          )}
        />
      </NotchedField>

      <NotchedField
        id={descriptionId}
        label={translate("debt.descriptionPlaceholder")}
        className="sm:col-span-2 lg:col-span-8"
      >
        <Input
          id={descriptionId}
          autoComplete="off"
          placeholder={translate("debt.descriptionPlaceholder")}
          className={NOTCHED_INPUT_CLASS}
          {...register(`debtors.${index}.debt_description`)}
          disabled={isLoading}
        />
      </NotchedField>
    </DebtorCardBase>
  );
}
