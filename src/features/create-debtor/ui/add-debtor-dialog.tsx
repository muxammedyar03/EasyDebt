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
import type { DebtorEntryMode } from "@/lib/debtor-entry-mode";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  createAddDebtorsBatchSchema,
  createAddItemizedDebtorsBatchSchema,
  type AddDebtorFormData,
  type AddDebtorsBatchFormData,
  type AddItemizedDebtorFormData,
  type AddItemizedDebtorsBatchFormData,
} from "@/lib/validation";
import { createDebtor, createDebtorsBatch, type CreateDebtorPayload } from "../api";
import { DebtorEntryRow } from "./debtor-entry-row";
import { ItemizedDebtorEntryRow, sumItemizedDebts } from "./itemized-debtor-entry-row";

const MAX_BATCH_DEBTORS = 100;
const MAX_ITEMIZED_DEBTS_PER_DEBTOR = 100;
const DEBTOR_DRAFT_STORAGE_PREFIX = "easydebt:add-debtor-draft";

function getDebtorDraftStorageKey(clientId: number | undefined, mode: DebtorEntryMode): string {
  return `${DEBTOR_DRAFT_STORAGE_PREFIX}:${clientId ?? "default"}:${mode}`;
}

function toDraftString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function readRawDebtorDraft(storageKey: string): unknown {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeRawDebtorDraft(storageKey: string, rows: unknown[]): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify({ debtors: rows }));
  } catch {
    // Ignore storage quota or restricted browser sessionStorage errors.
  }
}

function removeDebtorDraft(storageKey: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(storageKey);
  } catch {
    // Ignore restricted browser sessionStorage errors.
  }
}

const EMPTY_DEBTOR_ROW: AddDebtorFormData = {
  first_name: "",
  last_name: "",
  phone_number: "",
  address: "",
  debt_amount: "",
  debt_description: "",
};

const EMPTY_ITEMIZED_DEBTOR_ROW: AddItemizedDebtorFormData = {
  first_name: "",
  last_name: "",
  phone_number: "",
  address: "",
  debts: [{ description: "", amount: "" }],
};

function hasStandardRowContent(row: AddDebtorFormData | undefined): boolean {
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

function hasItemizedRowContent(row: AddItemizedDebtorFormData | undefined): boolean {
  if (!row) return false;
  return Boolean(
    row.first_name?.trim() ||
      row.last_name?.trim() ||
      row.phone_number?.trim() ||
      row.address?.trim() ||
      row.debts?.some((item) => Boolean(item?.description?.trim() || item?.amount?.trim())),
  );
}

function extractDraftRows<TRow>(
  raw: unknown,
  mapRow: (row: Record<string, unknown>) => TRow,
  hasRowContent: (row: TRow | undefined) => boolean,
): TRow[] | null {
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as { debtors?: unknown }).debtors)) {
    return null;
  }
  const rows = (raw as { debtors: unknown[] }).debtors
    .slice(0, MAX_BATCH_DEBTORS)
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map(mapRow);

  if (rows.length === 0 || (rows.length === 1 && !hasRowContent(rows[0]))) {
    return null;
  }
  return rows;
}

function sanitizeStandardDraft(raw: unknown): AddDebtorFormData[] | null {
  return extractDraftRows(
    raw,
    (row) => ({
      first_name: toDraftString(row.first_name),
      last_name: toDraftString(row.last_name),
      phone_number: toDraftString(row.phone_number),
      address: toDraftString(row.address),
      debt_amount: toDraftString(row.debt_amount),
      debt_description: toDraftString(row.debt_description),
    }),
    hasStandardRowContent,
  );
}

function sanitizeItemizedDraft(raw: unknown): AddItemizedDebtorFormData[] | null {
  return extractDraftRows(
    raw,
    (row) => {
      const rawDebts = Array.isArray(row.debts) ? row.debts.slice(0, MAX_ITEMIZED_DEBTS_PER_DEBTOR) : [];
      const debts = rawDebts
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
        .map((item) => ({
          description: toDraftString(item.description),
          amount: toDraftString(item.amount),
        }));

      return {
        first_name: toDraftString(row.first_name),
        last_name: toDraftString(row.last_name),
        phone_number: toDraftString(row.phone_number),
        address: toDraftString(row.address),
        debts: debts.length > 0 ? debts : [{ description: "", amount: "" }],
      };
    },
    hasItemizedRowContent,
  );
}

function parseNumericAmount(raw?: string): number {
  const clean = raw ? raw.replace(/\s/g, "") : "";
  const parsed = clean ? Number.parseFloat(clean) : Number.NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function toStandardDebtorPayload(row: AddDebtorFormData): CreateDebtorPayload {
  const parsedAmount = parseNumericAmount(row.debt_amount);
  return {
    first_name: row.first_name.trim(),
    last_name: row.last_name.trim(),
    phone_number: row.phone_number?.trim() || null,
    address: row.address?.trim() || null,
    debt_amount: parsedAmount > 0 ? parsedAmount : null,
    debt_description: row.debt_description?.trim() || null,
  };
}

function toItemizedDebtorPayload(row: AddItemizedDebtorFormData): CreateDebtorPayload {
  const debts = (row.debts ?? [])
    .map((item) => {
      const amount = parseNumericAmount(item.amount);
      return {
        amount,
        description: item.description?.trim() || null,
      };
    })
    .filter((item) => item.amount > 0);

  return {
    first_name: row.first_name.trim(),
    last_name: row.last_name.trim(),
    phone_number: row.phone_number?.trim() || null,
    address: row.address?.trim() || null,
    debts,
  };
}

export interface AddDebtorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  debtorEntryMode?: DebtorEntryMode;
  clientId?: number;
}

interface DebtorDialogFrameProps {
  open: boolean;
  isLoading: boolean;
  onRequestClose: () => void;
  onOpen: () => void;
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  onAddRow: () => void;
  onResetRows: () => void;
  rowsCount: number;
  canAddMore: boolean;
  canReset: boolean;
  totalInitialDebt: number;
  descriptionText: string;
  children: React.ReactNode;
}

function DebtorDialogFrame({
  open,
  isLoading,
  onRequestClose,
  onOpen,
  onSubmit,
  onAddRow,
  onResetRows,
  rowsCount,
  canAddMore,
  canReset,
  totalInitialDebt,
  descriptionText,
  children,
}: DebtorDialogFrameProps) {
  const translate = useTranslations();
  const formattedTotalDebt = formatNumber(String(Math.round(totalInitialDebt)));

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          onOpen();
          return;
        }
        onRequestClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="bg-background flex max-h-[90dvh] w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden rounded-2xl border p-0 shadow-2xl sm:w-[calc(100%-2rem)] sm:max-w-4xl lg:max-w-5xl"
      >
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
                <DialogDescription className="truncate text-xs sm:text-sm">{descriptionText}</DialogDescription>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden items-center rounded-full bg-blue-600/10 px-3 py-1 text-xs font-medium text-blue-600 tabular-nums sm:inline-flex dark:text-blue-400">
                {translate("debtor.batchCountBadge", { count: rowsCount })}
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
                onClick={onRequestClose}
                disabled={isLoading}
                aria-label={translate("common.close")}
                className="border-border/80 bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground size-9 rounded-full border"
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">
            <div className="space-y-4">{children}</div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={onAddRow}
                disabled={isLoading || !canAddMore}
                className="border-border/80 bg-muted/50 text-foreground hover:bg-muted h-10 gap-2 rounded-xl border px-4 text-sm font-medium shadow-2xs"
              >
                <Plus className="size-4" aria-hidden="true" />
                <span>{translate("debtor.addAnotherRow")}</span>
              </Button>

              <span className="text-muted-foreground text-xs tabular-nums sm:hidden">
                {translate("debtor.batchCountBadge", { count: rowsCount })}
                {totalInitialDebt > 0 ? ` • ${formattedTotalDebt} ${translate("common.som")}` : ""}
              </span>
            </div>
          </div>

          <DialogFooter className="border-border/60 shrink-0 flex-row items-center justify-between gap-2 border-t px-6 py-4 sm:justify-between">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={onResetRows}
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
                onClick={onRequestClose}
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
                      {rowsCount > 1
                        ? translate("debtor.addBatchButton", { count: rowsCount })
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
  );
}

/**
 * Hydrates and persists batch debtor form drafts in sessionStorage so accidental closes or reloads keep input intact.
 */
function useDebtorDraftSync<TRow>({
  storageKey,
  watchedRows,
  hasRowContent,
  sanitizeDraft,
  resetWithRows,
  clearErrors,
  open,
}: {
  storageKey: string;
  watchedRows: TRow[] | undefined;
  hasRowContent: (row: TRow | undefined) => boolean;
  sanitizeDraft: (raw: unknown) => TRow[] | null;
  resetWithRows: (rows: TRow[]) => void;
  clearErrors: () => void;
  open: boolean;
}) {
  const [hydratedKey, setHydratedKey] = React.useState<string | null>(null);
  const resetWithRowsRef = React.useRef(resetWithRows);
  const sanitizeDraftRef = React.useRef(sanitizeDraft);
  resetWithRowsRef.current = resetWithRows;
  sanitizeDraftRef.current = sanitizeDraft;

  React.useEffect(() => {
    const draft = sanitizeDraftRef.current(readRawDebtorDraft(storageKey));
    if (draft) {
      resetWithRowsRef.current(draft);
    }
    setHydratedKey(storageKey);
  }, [storageKey]);

  React.useEffect(() => {
    if (hydratedKey !== storageKey || !watchedRows) return;
    const hasDraft = watchedRows.length > 1 || watchedRows.some(hasRowContent);
    if (hasDraft) {
      writeRawDebtorDraft(storageKey, watchedRows);
    } else {
      removeDebtorDraft(storageKey);
    }
  }, [hydratedKey, storageKey, watchedRows, hasRowContent]);

  React.useEffect(() => {
    if (open) {
      clearErrors();
    }
  }, [open, clearErrors]);

  return React.useCallback(() => {
    removeDebtorDraft(storageKey);
  }, [storageKey]);
}

function useSubmitDebtors({
  onOpenChange,
  onSuccess,
  resetForm,
}: {
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  resetForm: () => void;
}) {
  const router = useRouter();
  const translate = useTranslations();
  const [isLoading, setIsLoading] = React.useState(false);

  const submitPayloads = React.useCallback(
    async (payloads: CreateDebtorPayload[]) => {
      setIsLoading(true);
      try {
        if (payloads.length === 1) {
          await createDebtor(payloads[0]);
          toast.success(translate("debtor.createSuccess"));
        } else {
          await createDebtorsBatch(payloads);
          toast.success(translate("debtor.createBatchSuccess", { count: payloads.length }));
        }

        resetForm();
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
    },
    [onOpenChange, onSuccess, resetForm, router, translate],
  );

  return { isLoading, submitPayloads };
}

function StandardDebtorsDialog({
  open,
  onOpenChange,
  onSuccess,
  clientId,
}: Omit<AddDebtorDialogProps, "debtorEntryMode">) {
  const translate = useTranslations();
  const rowRefs = React.useRef<Array<HTMLDivElement | null>>([]);
  const pendingFocusIndexRef = React.useRef<number | null>(null);
  const storageKey = getDebtorDraftStorageKey(clientId, "standard");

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
    clearErrors,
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
  const hasAnyInput = React.useMemo(() => Boolean(watchedDebtors?.some(hasStandardRowContent)), [watchedDebtors]);
  const totalInitialDebt = React.useMemo(
    () => (watchedDebtors ?? []).reduce((sum, row) => sum + parseNumericAmount(row?.debt_amount), 0),
    [watchedDebtors],
  );

  const clearDraft = useDebtorDraftSync({
    storageKey,
    watchedRows: watchedDebtors,
    hasRowContent: hasStandardRowContent,
    sanitizeDraft: sanitizeStandardDraft,
    resetWithRows: React.useCallback((debtors: AddDebtorFormData[]) => reset({ debtors }), [reset]),
    clearErrors,
    open,
  });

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
    clearDraft();
    reset({ debtors: [{ ...EMPTY_DEBTOR_ROW }] });
  }, [clearDraft, reset]);

  const { isLoading, submitPayloads } = useSubmitDebtors({
    onOpenChange,
    onSuccess,
    resetForm,
  });

  const handleRequestClose = () => {
    if (isLoading) return;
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

  const canAddMore = fields.length < MAX_BATCH_DEBTORS;

  return (
    <DebtorDialogFrame
      open={open}
      isLoading={isLoading}
      onOpen={() => onOpenChange(true)}
      onRequestClose={handleRequestClose}
      onSubmit={handleSubmit((data) => submitPayloads(data.debtors.map(toStandardDebtorPayload)))}
      onAddRow={handleAddRow}
      onResetRows={() => {
        pendingFocusIndexRef.current = 0;
        resetForm();
      }}
      rowsCount={fields.length}
      canAddMore={canAddMore}
      canReset={hasAnyInput || fields.length > 1}
      totalInitialDebt={totalInitialDebt}
      descriptionText={translate("debtor.addMultipleDescription")}
    >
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
          onRemove={(idx) => {
            if (fields.length > 1) remove(idx);
          }}
          rowRef={(el) => {
            rowRefs.current[index] = el;
          }}
        />
      ))}
    </DebtorDialogFrame>
  );
}

function ItemizedDebtorsDialog({
  open,
  onOpenChange,
  onSuccess,
  clientId,
}: Omit<AddDebtorDialogProps, "debtorEntryMode">) {
  const translate = useTranslations();
  const rowRefs = React.useRef<Array<HTMLDivElement | null>>([]);
  const pendingFocusIndexRef = React.useRef<number | null>(null);
  const storageKey = getDebtorDraftStorageKey(clientId, "itemized");

  const batchSchema = React.useMemo(
    () =>
      createAddItemizedDebtorsBatchSchema({
        firstNameRequired: translate("debtor.firstNameRequired"),
        lastNameRequired: translate("debtor.lastNameRequired"),
        debtAmountRequired: translate("debtor.debtAmountRequired"),
      }),
    [translate],
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    clearErrors,
    control,
    getValues,
    setFocus,
  } = useForm<AddItemizedDebtorsBatchFormData>({
    resolver: zodResolver(batchSchema),
    defaultValues: {
      debtors: [{ ...EMPTY_ITEMIZED_DEBTOR_ROW, debts: [{ description: "", amount: "" }] }],
    },
  });

  const { fields, append, insert, remove } = useFieldArray({
    control,
    name: "debtors",
  });

  const watchedDebtors = useWatch({ control, name: "debtors" });
  const hasAnyInput = React.useMemo(() => Boolean(watchedDebtors?.some(hasItemizedRowContent)), [watchedDebtors]);
  const totalInitialDebt = React.useMemo(
    () => (watchedDebtors ?? []).reduce((sum, row) => sum + sumItemizedDebts(row?.debts), 0),
    [watchedDebtors],
  );

  const clearDraft = useDebtorDraftSync({
    storageKey,
    watchedRows: watchedDebtors,
    hasRowContent: hasItemizedRowContent,
    sanitizeDraft: sanitizeItemizedDraft,
    resetWithRows: React.useCallback((debtors: AddItemizedDebtorFormData[]) => reset({ debtors }), [reset]),
    clearErrors,
    open,
  });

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
    clearDraft();
    reset({
      debtors: [{ ...EMPTY_ITEMIZED_DEBTOR_ROW, debts: [{ description: "", amount: "" }] }],
    });
  }, [clearDraft, reset]);

  const { isLoading, submitPayloads } = useSubmitDebtors({
    onOpenChange,
    onSuccess,
    resetForm,
  });

  const handleRequestClose = () => {
    if (isLoading) return;
    onOpenChange(false);
  };

  const handleAddRow = () => {
    if (fields.length >= MAX_BATCH_DEBTORS) {
      toast.info(translate("debtor.maxRowsReached", { max: MAX_BATCH_DEBTORS }));
      return;
    }
    pendingFocusIndexRef.current = fields.length;
    append({ ...EMPTY_ITEMIZED_DEBTOR_ROW, debts: [{ description: "", amount: "" }] });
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
      debts: source?.debts?.length
        ? source.debts.map((item) => ({
            description: item?.description ?? "",
            amount: item?.amount ?? "",
          }))
        : [{ description: "", amount: "" }],
    });
  };

  const canAddMore = fields.length < MAX_BATCH_DEBTORS;

  return (
    <DebtorDialogFrame
      open={open}
      isLoading={isLoading}
      onOpen={() => onOpenChange(true)}
      onRequestClose={handleRequestClose}
      onSubmit={handleSubmit((data) => submitPayloads(data.debtors.map(toItemizedDebtorPayload)))}
      onAddRow={handleAddRow}
      onResetRows={() => {
        pendingFocusIndexRef.current = 0;
        resetForm();
      }}
      rowsCount={fields.length}
      canAddMore={canAddMore}
      canReset={hasAnyInput || fields.length > 1}
      totalInitialDebt={totalInitialDebt}
      descriptionText={translate("debtor.addItemizedDescription")}
    >
      {fields.map((field, index) => (
        <ItemizedDebtorEntryRow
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
          setFocus={setFocus}
          onDuplicate={handleDuplicateRow}
          onRemove={(idx) => {
            if (fields.length > 1) remove(idx);
          }}
          rowRef={(el) => {
            rowRefs.current[index] = el;
          }}
        />
      ))}
    </DebtorDialogFrame>
  );
}

export function AddDebtorDialog({
  open,
  onOpenChange,
  onSuccess,
  debtorEntryMode = "standard",
  clientId,
}: AddDebtorDialogProps) {
  if (debtorEntryMode === "itemized") {
    return <ItemizedDebtorsDialog open={open} onOpenChange={onOpenChange} onSuccess={onSuccess} clientId={clientId} />;
  }
  return <StandardDebtorsDialog open={open} onOpenChange={onOpenChange} onSuccess={onSuccess} clientId={clientId} />;
}
