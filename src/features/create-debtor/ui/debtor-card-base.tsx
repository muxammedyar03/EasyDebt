"use client";

import * as React from "react";
import {
  Controller,
  type Control,
  type FieldErrors,
  type FieldValues,
  type Path,
  type UseFormRegister,
} from "react-hook-form";
import { Copy, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";
import { usePhoneFormat } from "@/lib/shop-locale-context";
import { cn } from "@/lib/utils";

export const NOTCHED_INPUT_CLASS =
  "h-11 rounded-xl border-border/90 bg-card px-3.5 text-base shadow-none transition-[border-color,box-shadow] focus-visible:border-blue-600 focus-visible:ring-2 focus-visible:ring-blue-600/15 dark:bg-card dark:focus-visible:border-blue-500 dark:focus-visible:ring-blue-500/20 sm:text-sm";

export interface NotchedFieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  className?: string;
  children: React.ReactNode;
}

export function NotchedField({ id, label, required, error, className, children }: NotchedFieldProps) {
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

export type BaseDebtorIdentity = {
  first_name: string;
  last_name: string;
  phone_number?: string;
  address?: string;
};

export interface DebtorCardBaseProps<TForm extends FieldValues> {
  index: number;
  totalRows: number;
  canAddMore: boolean;
  isLoading: boolean;
  firstName?: string;
  lastName?: string;
  subtotalAmount: number;
  hasErrors: boolean;
  identityErrors?: FieldErrors<BaseDebtorIdentity>;
  register: UseFormRegister<TForm>;
  control: Control<TForm>;
  onDuplicate: (index: number) => void;
  onRemove: (index: number) => void;
  rowRef?: (el: HTMLDivElement | null) => void;
  children: React.ReactNode;
}

export function DebtorCardBase<TForm extends FieldValues>({
  index,
  totalRows,
  canAddMore,
  isLoading,
  firstName,
  lastName,
  subtotalAmount,
  hasErrors,
  identityErrors,
  register,
  control,
  onDuplicate,
  onRemove,
  rowRef,
  children,
}: DebtorCardBaseProps<TForm>) {
  const translate = useTranslations();
  const phoneFormat = usePhoneFormat();

  const fullNamePreview = [firstName?.trim(), lastName?.trim()].filter(Boolean).join(" ");
  const formattedSubtotal = subtotalAmount > 0 ? formatNumber(String(Math.round(subtotalAmount))) : "";

  const firstNameId = `debtor-${index}-first-name`;
  const lastNameId = `debtor-${index}-last-name`;
  const phoneId = `debtor-${index}-phone`;
  const addressId = `debtor-${index}-address`;

  return (
    <div
      ref={rowRef}
      className={cn(
        "bg-card rounded-2xl border p-4 pt-3.5 shadow-xs transition-colors motion-reduce:transition-none",
        hasErrors
          ? "border-destructive/60"
          : "border-border/80 focus-within:border-blue-600/40 dark:focus-within:border-blue-500/40",
      )}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "text-[11px] font-semibold tracking-wider uppercase tabular-nums",
              hasErrors ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {translate("debtor.entryLabel", { number: index + 1 })}
          </span>
          {fullNamePreview && (
            <span className="truncate rounded-full bg-blue-600/10 px-2.5 py-0.5 text-xs font-medium text-blue-600 dark:text-blue-400">
              {fullNamePreview}
            </span>
          )}
          {subtotalAmount > 0 && (
            <span className="bg-muted text-muted-foreground hidden rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums sm:inline-flex">
              +{formattedSubtotal} {translate("common.som")}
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

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-12">
        <NotchedField
          id={firstNameId}
          label={translate("debtor.firstName")}
          required
          error={identityErrors?.first_name?.message}
          className="lg:col-span-3"
        >
          <Input
            id={firstNameId}
            autoComplete="off"
            placeholder={translate("debtor.firstName")}
            aria-invalid={Boolean(identityErrors?.first_name)}
            aria-describedby={identityErrors?.first_name ? `${firstNameId}-error` : undefined}
            className={NOTCHED_INPUT_CLASS}
            {...register(`debtors.${index}.first_name` as Path<TForm>)}
            disabled={isLoading}
          />
        </NotchedField>

        <NotchedField
          id={lastNameId}
          label={translate("debtor.lastName")}
          required
          error={identityErrors?.last_name?.message}
          className="lg:col-span-3"
        >
          <Input
            id={lastNameId}
            autoComplete="off"
            placeholder={translate("debtor.lastName")}
            aria-invalid={Boolean(identityErrors?.last_name)}
            aria-describedby={identityErrors?.last_name ? `${lastNameId}-error` : undefined}
            className={NOTCHED_INPUT_CLASS}
            {...register(`debtors.${index}.last_name` as Path<TForm>)}
            disabled={isLoading}
          />
        </NotchedField>

        <NotchedField id={phoneId} label={translate("debtor.phone")} className="lg:col-span-3">
          <Controller
            name={`debtors.${index}.phone_number` as Path<TForm>}
            control={control}
            render={({ field }) => (
              <Input
                id={phoneId}
                autoComplete="off"
                placeholder={phoneFormat.placeholder}
                value={typeof field.value === "string" ? field.value : ""}
                onChange={(e) => field.onChange(phoneFormat.format(e.target.value))}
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
            {...register(`debtors.${index}.address` as Path<TForm>)}
            disabled={isLoading}
          />
        </NotchedField>

        {children}
      </div>
    </div>
  );
}
