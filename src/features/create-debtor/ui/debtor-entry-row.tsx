"use client";

import * as React from "react";
import {
  Controller,
  type Control,
  type FieldArrayWithId,
  type FieldErrors,
  type UseFormRegister,
} from "react-hook-form";
import { Copy, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatNumber, formatUzPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AddDebtorsBatchFormData } from "@/lib/validation";

const NOTCHED_INPUT_CLASS =
  "h-11 rounded-xl border-border/90 bg-card px-3.5 text-base shadow-none transition-[border-color,box-shadow] focus-visible:border-blue-600 focus-visible:ring-2 focus-visible:ring-blue-600/15 dark:bg-card dark:focus-visible:border-blue-500 dark:focus-visible:ring-blue-500/20 sm:text-sm";

interface NotchedFieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  className?: string;
  children: React.ReactNode;
}

function NotchedField({ id, label, required, error, className, children }: NotchedFieldProps) {
  return (
    <div className={cn("grid gap-1", className)}>
      <div className="group/field relative">
        <label
          htmlFor={id}
          className={cn(
            "bg-card pointer-events-none absolute -top-2 left-3 z-10 max-w-[calc(100%-1.5rem)] truncate px-1.5 text-[11px] leading-none font-medium transition-colors",
            error
              ? "text-destructive"
              : "text-muted-foreground group-focus-within/field:text-blue-600 dark:group-focus-within/field:text-blue-400",
          )}
        >
          {label}
          {required && <span className="text-destructive ml-0.5">*</span>}
        </label>
        {children}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-destructive px-1 text-xs">
          {error}
        </p>
      )}
    </div>
  );
}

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

  const fullNamePreview = [watchedRow?.first_name?.trim(), watchedRow?.last_name?.trim()].filter(Boolean).join(" ");
  const hasRowErrors = Boolean(rowErrors?.first_name || rowErrors?.last_name);
  const amountText = watchedRow?.debt_amount?.trim();
  const numericAmount = amountText ? Number(amountText.replace(/\s/g, "")) : 0;

  const firstNameId = `debtor-${index}-first-name`;
  const lastNameId = `debtor-${index}-last-name`;
  const phoneId = `debtor-${index}-phone`;
  const addressId = `debtor-${index}-address`;
  const amountId = `debtor-${index}-amount`;
  const descriptionId = `debtor-${index}-description`;

  return (
    <div
      ref={rowRef}
      className={cn(
        "bg-card rounded-2xl border p-4 pt-3.5 shadow-xs transition-colors motion-reduce:transition-none",
        hasRowErrors
          ? "border-destructive/60"
          : "border-border/80 focus-within:border-blue-600/40 dark:focus-within:border-blue-500/40",
      )}
    >
      {/* Card top bar matching reference card header */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "text-[11px] font-semibold tracking-wider uppercase tabular-nums",
              hasRowErrors ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {translate("debtor.entryLabel", { number: index + 1 })}
          </span>
          {fullNamePreview && (
            <span className="truncate rounded-full bg-blue-600/10 px-2.5 py-0.5 text-xs font-medium text-blue-600 dark:text-blue-400">
              {fullNamePreview}
            </span>
          )}
          {numericAmount > 0 && (
            <span className="bg-muted text-muted-foreground hidden rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums sm:inline-flex">
              +{amountText} {translate("common.som")}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="border-border/80 bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground size-7 rounded-full border"
            onClick={() => onDuplicate(index)}
            disabled={isLoading || !canAddMore}
            aria-label={translate("debtor.duplicateRow")}
            title={translate("debtor.duplicateRow")}
          >
            <Copy className="size-3.5" aria-hidden="true" />
          </Button>
          {totalRows > 1 && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="border-border/80 bg-muted/40 text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive size-7 rounded-full border"
              onClick={() => onRemove(index)}
              disabled={isLoading}
              aria-label={translate("debtor.removeRow")}
              title={translate("debtor.removeRow")}
            >
              <X className="size-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      {/* Compact 2-row notched-label grid */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-12">
        <NotchedField
          id={firstNameId}
          label={translate("debtor.firstName")}
          required
          error={rowErrors?.first_name?.message}
          className="lg:col-span-3"
        >
          <Input
            id={firstNameId}
            autoComplete="off"
            placeholder={translate("debtor.firstName")}
            aria-invalid={Boolean(rowErrors?.first_name)}
            aria-describedby={rowErrors?.first_name ? `${firstNameId}-error` : undefined}
            className={NOTCHED_INPUT_CLASS}
            {...register(`debtors.${index}.first_name`)}
            disabled={isLoading}
          />
        </NotchedField>

        <NotchedField
          id={lastNameId}
          label={translate("debtor.lastName")}
          required
          error={rowErrors?.last_name?.message}
          className="lg:col-span-3"
        >
          <Input
            id={lastNameId}
            autoComplete="off"
            placeholder={translate("debtor.lastName")}
            aria-invalid={Boolean(rowErrors?.last_name)}
            aria-describedby={rowErrors?.last_name ? `${lastNameId}-error` : undefined}
            className={NOTCHED_INPUT_CLASS}
            {...register(`debtors.${index}.last_name`)}
            disabled={isLoading}
          />
        </NotchedField>

        <NotchedField id={phoneId} label={translate("debtor.phone")} className="lg:col-span-3">
          <Controller
            name={`debtors.${index}.phone_number`}
            control={control}
            render={({ field }) => (
              <Input
                id={phoneId}
                autoComplete="off"
                placeholder="+998 90 123 45 67"
                value={field.value ?? ""}
                onChange={(e) => field.onChange(formatUzPhone(e.target.value))}
                onBlur={field.onBlur}
                inputMode="tel"
                maxLength={18}
                className={cn(NOTCHED_INPUT_CLASS, "tabular-nums")}
                disabled={isLoading}
              />
            )}
          />
        </NotchedField>

        <NotchedField id={addressId} label={translate("debtor.address")} className="lg:col-span-3">
          <Input
            id={addressId}
            autoComplete="off"
            placeholder={translate("debtor.address")}
            className={NOTCHED_INPUT_CLASS}
            {...register(`debtors.${index}.address`)}
            disabled={isLoading}
          />
        </NotchedField>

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
      </div>
    </div>
  );
}
