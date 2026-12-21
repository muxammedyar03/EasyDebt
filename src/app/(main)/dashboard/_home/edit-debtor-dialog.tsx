"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePhoneFormat } from "@/lib/shop-locale-context";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCan } from "@/lib/permissions-context";
import type { DebtorView } from "@/types/view";

type EditDebtorFormData = {
  first_name: string;
  last_name: string;
  phoneFormatnumber?: string;
  address?: string;
  debt_limit?: string;
  note?: string;
  tags?: string;
};

interface EditDebtorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  debtor: DebtorView;
  onSuccess?: () => void;
}

export function EditDebtorDialog({ open, onOpenChange, debtor, onSuccess }: EditDebtorDialogProps) {
  const t = useTranslations("debtor");
  const tCommon = useTranslations("common");
  const [isLoading, setIsLoading] = React.useState(false);
  const [phone, setPhone] = React.useState("");
  const phoneFormat = usePhoneFormat();
  const canOwnLimit = useCan("debtors.own-limit");
  const canNotes = useCan("debtors.notes");
  const canTags = useCan("debtors.tags");

  const editDebtorSchema = React.useMemo(
    () =>
      z.object({
        first_name: z.string().min(1, t("firstNameRequired")),
        last_name: z.string().min(1, t("lastNameRequired")),
        phoneFormatnumber: z.string().optional(),
        address: z.string().optional(),
        debt_limit: z
          .string()
          .optional()
          .refine((v) => !v || /^\d[\d\s]*$/.test(v.trim()), t("limitInvalid")),
        note: z.string().max(2000).optional(),
        tags: z.string().optional(),
      }),
    [t],
  );

  const {
    register,
    handleSubmit,
    formState: { errors, dirtyFields },
    reset,
    control,
  } = useForm<EditDebtorFormData>({
    resolver: zodResolver(editDebtorSchema),
    defaultValues: {
      first_name: debtor.firstName,
      last_name: debtor.lastName,
      phoneFormatnumber: debtor.phoneNumber || "",
      address: debtor.address || "",
      debt_limit: debtor.debtLimit ? String(debtor.debtLimit) : "",
      note: debtor.note || "",
      tags: (debtor.tags ?? []).join(", "),
    },
  });

  React.useEffect(() => {
    if (open && debtor) {
      reset({
        first_name: debtor.firstName,
        last_name: debtor.lastName,
        phoneFormatnumber: debtor.phoneNumber || "",
        address: debtor.address || "",
        debt_limit: debtor.debtLimit ? String(debtor.debtLimit) : "",
        note: debtor.note || "",
        tags: (debtor.tags ?? []).join(", "),
      });
      setPhone(phoneFormat.format(debtor.phoneNumber || ""));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, debtor.id]);

  const onSubmit = async (data: EditDebtorFormData) => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/debtors/${debtor.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          first_name: data.first_name,
          last_name: data.last_name,
          phoneFormatnumber: data.phoneFormatnumber || null,
          address: data.address || null,
          // Optional fields are sent only when changed, so a missing switch never blocks a plain edit.
          ...(canOwnLimit && dirtyFields.debt_limit
            ? { debt_limit: data.debt_limit?.trim() ? Number(data.debt_limit.replace(/\s/g, "")) : null }
            : {}),
          ...(canNotes && dirtyFields.note ? { note: data.note?.trim() || null } : {}),
          ...(canTags && dirtyFields.tags
            ? {
                tags: (data.tags ?? "")
                  .split(",")
                  .map((tag) => tag.trim())
                  .filter(Boolean),
              }
            : {}),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || t("editError"));
      }

      toast.success(t("editSuccess"));
      onOpenChange(false);

      if (onSuccess) {
        onSuccess();
      }
    } catch (error) {
      console.error("Error updating debtor:", error);
      toast.error(error instanceof Error ? error.message : t("editError"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]" onClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>{t("editTitle")}</DialogTitle>
          <DialogDescription>{t("editDescription")}</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={handleSubmit(onSubmit)}
          onClickCapture={(e) => e.stopPropagation()}
          onKeyDownCapture={(e) => {
            if (e.key === "Enter") {
              e.stopPropagation();
            }
          }}
        >
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="first_name">
                {t("firstName")} <span className="text-destructive">*</span>
              </Label>
              <Input id="first_name" placeholder={t("firstName")} {...register("first_name")} disabled={isLoading} />
              {errors.first_name && <p className="text-destructive text-sm">{errors.first_name.message}</p>}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="last_name">
                {t("lastName")} <span className="text-destructive">*</span>
              </Label>
              <Input id="last_name" placeholder={t("lastName")} {...register("last_name")} disabled={isLoading} />
              {errors.last_name && <p className="text-destructive text-sm">{errors.last_name.message}</p>}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="phoneFormatnumber">{t("phone")}</Label>
              <Controller
                name="phoneFormatnumber"
                control={control}
                render={({ field }) => (
                  <Input
                    id="phoneFormatnumber"
                    placeholder={phoneFormat.placeholder}
                    value={phone}
                    onChange={(e) => {
                      const formatted = phoneFormat.format(e.target.value);
                      setPhone(formatted);
                      field.onChange(formatted);
                    }}
                    inputMode="tel"
                    maxLength={18}
                    disabled={isLoading}
                  />
                )}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="address">{t("address")}</Label>
              <Input id="address" placeholder={t("address")} {...register("address")} disabled={isLoading} />
            </div>

            {canOwnLimit && (
              <div className="grid gap-2">
                <Label htmlFor="debt_limit">{t("ownLimit")}</Label>
                <Input
                  id="debt_limit"
                  inputMode="numeric"
                  placeholder={t("ownLimitPlaceholder")}
                  {...register("debt_limit")}
                  disabled={isLoading}
                />
                {errors.debt_limit && <p className="text-destructive text-sm">{errors.debt_limit.message}</p>}
              </div>
            )}

            {canTags && (
              <div className="grid gap-2">
                <Label htmlFor="tags">{t("tags")}</Label>
                <Input id="tags" placeholder={t("tagsPlaceholder")} {...register("tags")} disabled={isLoading} />
              </div>
            )}

            {canNotes && (
              <div className="grid gap-2">
                <Label htmlFor="note">{t("note")}</Label>
                <Textarea
                  id="note"
                  rows={3}
                  placeholder={t("notePlaceholder")}
                  {...register("note")}
                  disabled={isLoading}
                />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
              {tCommon("cancel")}
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {tCommon("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
