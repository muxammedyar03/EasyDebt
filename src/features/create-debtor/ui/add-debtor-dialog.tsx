"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Plus, RotateCcw, UserPlus, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { getErrorMessage } from "@/lib/errors";
import { formatNumber } from "@/lib/format";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { createAddDebtorsBatchSchema, type AddDebtorFormData, type AddDebtorsBatchFormData } from "@/lib/validation";
import { createDebtor, createDebtorsBatch, type CreateDebtorPayload } from "../api";
import { DebtorEntryRow } from "./debtor-entry-row";

const MAX_BATCH_DEBTORS = 100;

const EMPTY_DEBTOR_ROW: AddDebtorFormData = {
  first_name: "",
  last_name: "",
  phone_number: "",
  address: "",
  debt_amount: "",
  debt_description: "",
};

function hasRowContent(row: AddDebtorFormData | undefined): boolean {
  if (!row) return false;
  return Boolean(
    row.first_name?.trim() ||
      row.last_name?.trim() ||
      row.phone_number?.trim() ||
      row.address?.trim() ||
      row.debt_amount?.trim() ||
      row.debt_description?.trim(),
  );
}

function toDebtorPayload(row: AddDebtorFormData): CreateDebtorPayload {
  const cleanAmount = row.debt_amount ? row.debt_amount.replace(/\s/g, "") : "";
  const parsedAmount = cleanAmount ? Number.parseFloat(cleanAmount) : Number.NaN;
  return {
    first_name: row.first_name.trim(),
    last_name: row.last_name.trim(),
    phone_number: row.phone_number?.trim() || null,
    address: row.address?.trim() || null,
    debt_amount: Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : null,
    debt_description: row.debt_description?.trim() || null,
  };
}

export interface AddDebtorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function AddDebtorDialog({ open, onOpenChange, onSuccess }: AddDebtorDialogProps) {
  const router = useRouter();
  const translate = useTranslations();
  const [isLoading, setIsLoading] = React.useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = React.useState(false);

  const rowRefs = React.useRef<Array<HTMLDivElement | null>>([]);
  const pendingFocusIndexRef = React.useRef<number | null>(null);

  const batchSchema = React.useMemo(
    () =>
      createAddDebtorsBatchSchema({
        firstNameRequired: translate("debtor.firstNameRequired"),
        lastNameRequired: translate("debtor.lastNameRequired"),
      }),
    [translate],
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    control,
    getValues,
    setFocus,
  } = useForm<AddDebtorsBatchFormData>({
    resolver: zodResolver(batchSchema),
    defaultValues: {
      debtors: [{ ...EMPTY_DEBTOR_ROW }],
    },
  });

  const { fields, append, insert, remove } = useFieldArray({
    control,
    name: "debtors",
  });

  const watchedDebtors = useWatch({ control, name: "debtors" });

  const hasAnyInput = React.useMemo(() => Boolean(watchedDebtors?.some(hasRowContent)), [watchedDebtors]);

  const totalInitialDebt = React.useMemo(() => {
    if (!watchedDebtors) return 0;
    return watchedDebtors.reduce((sum, row) => {
      const clean = row?.debt_amount ? row.debt_amount.replace(/\s/g, "") : "";
      const val = clean ? Number.parseFloat(clean) : 0;
      return sum + (Number.isFinite(val) ? val : 0);
    }, 0);
  }, [watchedDebtors]);

  React.useEffect(() => {
    const targetIdx = pendingFocusIndexRef.current;
    if (targetIdx === null) return;
    pendingFocusIndexRef.current = null;

    requestAnimationFrame(() => {
      rowRefs.current[targetIdx]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      setFocus(`debtors.${targetIdx}.first_name`);
    });
  }, [fields.length, setFocus]);

  const resetForm = React.useCallback(() => {
    reset({ debtors: [{ ...EMPTY_DEBTOR_ROW }] });
  }, [reset]);

  const handleDialogOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      onOpenChange(true);
      return;
    }

    if (isLoading) return;

    const currentRows = getValues("debtors");
    if (currentRows.some(hasRowContent)) {
      setConfirmCloseOpen(true);
      return;
    }

    resetForm();
    onOpenChange(false);
  };

  const handleConfirmDiscard = () => {
    setConfirmCloseOpen(false);
    resetForm();
    onOpenChange(false);
  };

  const handleAddRow = () => {
    if (fields.length >= MAX_BATCH_DEBTORS) {
      toast.info(translate("debtor.maxRowsReached", { max: MAX_BATCH_DEBTORS }));
      return;
    }
    pendingFocusIndexRef.current = fields.length;
    append({ ...EMPTY_DEBTOR_ROW });
  };

  const handleDuplicateRow = (index: number) => {
    if (fields.length >= MAX_BATCH_DEBTORS) {
      toast.info(translate("debtor.maxRowsReached", { max: MAX_BATCH_DEBTORS }));
      return;
    }
    const source = getValues(`debtors.${index}`);
    const insertAt = index + 1;
    pendingFocusIndexRef.current = insertAt;
    insert(insertAt, {
      first_name: source?.first_name ?? "",
      last_name: source?.last_name ?? "",
      phone_number: source?.phone_number ?? "",
      address: source?.address ?? "",
      debt_amount: source?.debt_amount ?? "",
      debt_description: source?.debt_description ?? "",
    });
  };

  const handleRemoveRow = (index: number) => {
    if (fields.length <= 1) return;
    remove(index);
  };

  const handleResetRows = () => {
    pendingFocusIndexRef.current = 0;
    resetForm();
  };

  const onSubmit = async (data: AddDebtorsBatchFormData) => {
    setIsLoading(true);
    try {
      const payloads = data.debtors.map(toDebtorPayload);

      if (payloads.length === 1) {
        await createDebtor(payloads[0]);
        toast.success(translate("debtor.createSuccess"));
      } else {
        await createDebtorsBatch(payloads);
        toast.success(translate("debtor.createBatchSuccess", { count: payloads.length }));
      }

      resetForm();
      setConfirmCloseOpen(false);
      onOpenChange(false);

      requestAnimationFrame(() => {
        setTimeout(() => {
          router.refresh();
          onSuccess?.();
        }, 150);
      });
    } catch (error) {
      console.error("Error adding debtors:", error);
      toast.error(getErrorMessage(error, translate("debtor.createError")));
    } finally {
      setIsLoading(false);
    }
  };

  const canAddMore = fields.length < MAX_BATCH_DEBTORS;
  const canReset = hasAnyInput || fields.length > 1;
  const formattedTotalDebt = formatNumber(String(Math.round(totalInitialDebt)));

  return (
    <>
      <Dialog open={open} onOpenChange={handleDialogOpenChange}>
        <DialogContent
          showCloseButton={false}
          className="bg-background flex max-h-[90dvh] w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden rounded-2xl border p-0 shadow-2xl sm:w-[calc(100%-2rem)] sm:max-w-4xl lg:max-w-5xl"
        >
          {/* Clean header matching reference screenshot */}
          <DialogHeader className="border-border/60 shrink-0 border-b px-6 py-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3.5 text-left">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white shadow-xs">
                  <UserPlus className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 space-y-0.5">
                  <DialogTitle className="truncate text-base font-semibold tracking-tight sm:text-lg">
                    {translate("debtor.addTitle")}
                  </DialogTitle>
                  <DialogDescription className="truncate text-xs sm:text-sm">
                    {translate("debtor.addMultipleDescription")}
                  </DialogDescription>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="hidden items-center rounded-full bg-blue-600/10 px-3 py-1 text-xs font-medium text-blue-600 tabular-nums sm:inline-flex dark:text-blue-400">
                  {translate("debtor.batchCountBadge", { count: fields.length })}
                </span>
                {totalInitialDebt > 0 && (
                  <span className="bg-muted text-foreground hidden items-center gap-1 rounded-full px-3 py-1 text-xs font-medium tabular-nums md:inline-flex">
                    <span className="text-muted-foreground">{translate("debtor.totalInitialDebt")}</span>
                    <span>
                      {formattedTotalDebt} {translate("common.som")}
                    </span>
                  </span>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDialogOpenChange(false)}
                  disabled={isLoading}
                  aria-label={translate("common.close")}
                  className="border-border/80 bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground size-9 rounded-full border"
                >
                  <X className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">
              <div className="space-y-4">
                {fields.map((field, index) => (
                  <DebtorEntryRow
                    key={field.id}
                    field={field}
                    index={index}
                    totalRows={fields.length}
                    canAddMore={canAddMore}
                    isLoading={isLoading}
                    watchedRow={watchedDebtors?.[index]}
                    rowErrors={errors.debtors?.[index]}
                    register={register}
                    control={control}
                    onDuplicate={handleDuplicateRow}
                    onRemove={handleRemoveRow}
                    rowRef={(el) => {
                      rowRefs.current[index] = el;
                    }}
                  />
                ))}
              </div>

              {/* Soft pill add button matching reference Screenshot 2 */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleAddRow}
                  disabled={isLoading || !canAddMore}
                  className="border-border/80 bg-muted/50 text-foreground hover:bg-muted h-10 gap-2 rounded-xl border px-4 text-sm font-medium shadow-2xs"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  <span>{translate("debtor.addAnotherRow")}</span>
                </Button>

                <span className="text-muted-foreground text-xs tabular-nums sm:hidden">
                  {translate("debtor.batchCountBadge", { count: fields.length })}
                  {totalInitialDebt > 0 ? ` • ${formattedTotalDebt} ${translate("common.som")}` : ""}
                </span>
              </div>
            </div>

            {/* Footer matching reference bottom bar */}
            <DialogFooter className="border-border/60 shrink-0 flex-row items-center justify-between gap-2 border-t px-6 py-4 sm:justify-between">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetRows}
                  disabled={isLoading || !canReset}
                  className="border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive dark:border-destructive/35 dark:bg-destructive/15 dark:hover:bg-destructive/20 h-10 gap-2 rounded-xl px-4 text-sm font-medium shadow-none"
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  <span>{translate("debtor.resetForm")}</span>
                </Button>
              </div>

              <div className="flex items-center gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleDialogOpenChange(false)}
                  disabled={isLoading}
                  className="h-10 rounded-xl px-4"
                >
                  {translate("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="h-10 gap-2 rounded-xl bg-blue-600 px-5 text-white shadow-xs hover:bg-blue-700 focus-visible:ring-blue-600/30 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      <span>{translate("common.saving").replace(/\.\.\.$/, "…")}</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {fields.length > 1
                          ? translate("debtor.addBatchButton", { count: fields.length })
                          : translate("common.add")}
                      </span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </>
                  )}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmCloseOpen} onOpenChange={setConfirmCloseOpen}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{translate("debtor.unsavedTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{translate("debtor.unsavedDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">{translate("debtor.unsavedStay")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDiscard}
              className={buttonVariants({ variant: "destructive", className: "rounded-xl" })}
            >
              {translate("debtor.unsavedDiscard")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
