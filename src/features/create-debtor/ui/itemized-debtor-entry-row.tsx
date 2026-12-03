"use client";

import * as React from "react";
import {
  Controller,
  useFieldArray,
  type Control,
  type FieldArrayWithId,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetFocus,
} from "react-hook-form";
import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AddItemizedDebtorsBatchFormData } from "@/lib/validation";
import { DebtorCardBase, NOTCHED_INPUT_CLASS, NotchedField } from "./debtor-card-base";

const MAX_DEBTS_PER_DEBTOR = 100;

export function sumItemizedDebts(debts?: Array<{ amount?: string }>): number {
  if (!debts) return 0;
  return debts.reduce((sum, item) => {
    const clean = item?.amount ? item.amount.replace(/\s/g, "") : "";
    const parsed = clean ? Number.parseFloat(clean) : 0;
    return sum + (Number.isFinite(parsed) && parsed > 0 ? parsed : 0);
  }, 0);
}

export interface ItemizedDebtorEntryRowProps {
  field: FieldArrayWithId<AddItemizedDebtorsBatchFormData, "debtors", "id">;
  index: number;
  totalRows: number;
  canAddMore: boolean;
  isLoading: boolean;
  watchedRow?: AddItemizedDebtorsBatchFormData["debtors"][number];
  rowErrors?: FieldErrors<AddItemizedDebtorsBatchFormData["debtors"][number]>;
  register: UseFormRegister<AddItemizedDebtorsBatchFormData>;
  control: Control<AddItemizedDebtorsBatchFormData>;
  setFocus: UseFormSetFocus<AddItemizedDebtorsBatchFormData>;
  onDuplicate: (index: number) => void;
  onRemove: (index: number) => void;
  rowRef?: (el: HTMLDivElement | null) => void;
}

export function ItemizedDebtorEntryRow({
  index,
  totalRows,
  canAddMore,
  isLoading,
  watchedRow,
  rowErrors,
  register,
  control,
  setFocus,
  onDuplicate,
  onRemove,
  rowRef,
}: ItemizedDebtorEntryRowProps) {
  const translate = useTranslations();

  const {
    fields: debtFields,
    append: appendDebt,
    remove: removeDebt,
  } = useFieldArray({
    control,
    name: `debtors.${index}.debts`,
  });

  const pendingDebtFocusRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    const targetDebtIndex = pendingDebtFocusRef.current;
    if (targetDebtIndex === null) return;
    pendingDebtFocusRef.current = null;
    requestAnimationFrame(() => {
      setFocus(`debtors.${index}.debts.${targetDebtIndex}.description`);
    });
  }, [debtFields.length, index, setFocus]);

  const subtotalAmount = sumItemizedDebts(watchedRow?.debts);
  const hasDebtErrors = Boolean(
    Array.isArray(rowErrors?.debts) &&
      rowErrors.debts.some((itemErr) => Boolean(itemErr?.amount || itemErr?.description)),
  );
  const hasRowErrors = Boolean(rowErrors?.first_name || rowErrors?.last_name || hasDebtErrors);

  const handleAddDebtItem = () => {
    if (debtFields.length >= MAX_DEBTS_PER_DEBTOR) return;
    pendingDebtFocusRef.current = debtFields.length;
    appendDebt({ description: "", amount: "" });
  };

  return (
    <DebtorCardBase
      index={index}
      totalRows={totalRows}
      canAddMore={canAddMore}
      isLoading={isLoading}
      firstName={watchedRow?.first_name}
      lastName={watchedRow?.last_name}
      subtotalAmount={subtotalAmount}
      hasErrors={hasRowErrors}
      identityErrors={rowErrors}
      register={register}
      control={control}
      onDuplicate={onDuplicate}
      onRemove={onRemove}
      rowRef={rowRef}
    >
      <div className="border-border/60 bg-muted/20 mt-1 space-y-3 rounded-xl border p-2 sm:col-span-2 lg:col-span-12">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground text-xs font-medium">
            {translate("debtor.itemizedDebtsTitle")} ({debtFields.length})
          </span>
          {subtotalAmount > 0 && (
            <span className="text-foreground text-xs font-medium tabular-nums sm:hidden">
              +{formatNumber(String(Math.round(subtotalAmount)))} {translate("common.som")}
            </span>
          )}
        </div>

        <div className="space-y-3">
          {debtFields.map((debtField, debtIndex) => {
            const debtError = Array.isArray(rowErrors?.debts) ? rowErrors.debts[debtIndex] : undefined;
            const descId = `debtor-${index}-debt-${debtIndex}-description`;
            const amountId = `debtor-${index}-debt-${debtIndex}-amount`;

            return (
              <div key={debtField.id} className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <NotchedField
                  id={descId}
                  label={translate("debtor.debtItemNoteLabel", { number: debtIndex + 1 })}
                  error={debtError?.description?.message}
                  className="flex-1"
                >
                  <Input
                    id={descId}
                    autoComplete="off"
                    placeholder={translate("debtor.debtItemNotePlaceholder")}
                    className={NOTCHED_INPUT_CLASS}
                    {...register(`debtors.${index}.debts.${debtIndex}.description`)}
                    disabled={isLoading}
                  />
                </NotchedField>

                <div className="flex items-start gap-2 sm:w-56 md:w-64">
                  <NotchedField
                    id={amountId}
                    label={translate("debt.amount")}
                    error={debtError?.amount?.message}
                    className="flex-1"
                  >
                    <Controller
                      name={`debtors.${index}.debts.${debtIndex}.amount`}
                      control={control}
                      render={({ field: amountField }) => (
                        <div className="relative">
                          <Input
                            id={amountId}
                            type="text"
                            autoComplete="off"
                            placeholder="0"
                            value={amountField.value ?? ""}
                            onChange={(e) => amountField.onChange(formatNumber(e.target.value))}
                            onBlur={amountField.onBlur}
                            inputMode="numeric"
                            aria-invalid={Boolean(debtError?.amount)}
                            aria-describedby={debtError?.amount ? `${amountId}-error` : undefined}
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

                  {debtFields.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="border-border/80 bg-card text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive mt-0.5 size-10 shrink-0 rounded-xl border"
                      onClick={() => removeDebt(debtIndex)}
                      disabled={isLoading}
                      aria-label={translate("debtor.removeDebtItem")}
                      title={translate("debtor.removeDebtItem")}
                    >
                      <X className="size-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddDebtItem}
            disabled={isLoading || debtFields.length >= MAX_DEBTS_PER_DEBTOR}
            className="border-border/80 bg-card hover:bg-muted h-9 gap-1.5 rounded-xl px-3 text-xs font-medium"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>{translate("debtor.addDebtItem")}</span>
          </Button>
        </div>
      </div>
    </DebtorCardBase>
  );
}
