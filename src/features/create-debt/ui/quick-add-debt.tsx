"use client";
import { useCan } from "@/lib/permissions-context";
import { useTranslations } from "next-intl";
import { Label } from "@/components/ui/label";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatNumber } from "@/lib/format";
import { addDebtSchema, type AddDebtFormData } from "@/lib/validation";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateHeaderNotifications } from "@/features/notifications";
import { createDebt } from "../api";

export interface QuickAddDebtProps {
  debtorId: number;
  debtorName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void | Promise<void>;
}

export function QuickAddDebt({ debtorId, debtorName, open, onOpenChange, onSuccess }: QuickAddDebtProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = React.useState(false);
  const [dueDate, setDueDate] = React.useState("");
  const canDueDate = useCan("debts.due-date");
  const translate = useTranslations();
  const refreshAfterCloseRef = React.useRef(false);

  const form = useForm<AddDebtFormData>({
    resolver: zodResolver(addDebtSchema),
    defaultValues: { amount: "", description: "" },
  });

  const onSubmit = async (data: AddDebtFormData) => {
    setIsLoading(true);
    try {
      const cleanAmount = data.amount.replace(/\s/g, "");
      await createDebt({
        debtor_id: debtorId,
        amount: parseFloat(cleanAmount),
        description: data.description || null,
        due_date: canDueDate && dueDate ? dueDate : null,
      });

      await invalidateHeaderNotifications(queryClient);

      toast.success(translate("debt.debtAddedSuccess"));
      form.reset();
      setDueDate("");
      refreshAfterCloseRef.current = true;
      onOpenChange(false);

      requestAnimationFrame(() => {
        setTimeout(() => {
          router.refresh();
          onSuccess?.();
          refreshAfterCloseRef.current = false;
        }, 150);
      });
    } catch (error) {
      console.error(error);
      toast.error(translate("debt.debtAddError"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>
            {translate("debt.addTitle")} - {debtorName}
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{translate("debt.amount")} *</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      placeholder="0"
                      {...field}
                      onChange={(e) => {
                        field.onChange(formatNumber(e.target.value));
                      }}
                      autoFocus
                      inputMode="numeric"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{translate("debt.description")}</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder={translate("debt.descriptionPlaceholder")}
                      className="resize-none"
                      rows={3}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {canDueDate && (
              <div className="space-y-2">
                <Label htmlFor="quick_due_date">{translate("debt.dueDate")}</Label>
                <Input
                  id="quick_due_date"
                  type="date"
                  value={dueDate}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setDueDate(e.target.value)}
                  disabled={isLoading}
                />
              </div>
            )}
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => onOpenChange(false)}
                disabled={isLoading}
              >
                {translate("common.cancel")}
              </Button>
              <Button type="submit" className="flex-1" disabled={isLoading}>
                {isLoading ? translate("common.saving") : translate("common.save")}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
