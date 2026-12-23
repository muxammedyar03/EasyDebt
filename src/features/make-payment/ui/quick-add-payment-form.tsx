"use client";
import { useTranslations } from "next-intl";
import { useMoney, usePaymentMethods } from "@/lib/shop-locale-context";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { UseFormReturn } from "react-hook-form";
import { balanceToAmountInput, formatAmountInput } from "@/lib/format";
import { FillBalanceButton } from "@/components/payments/fill-balance-button";
import type { PaymentFormValues } from "@/lib/validation";

export interface QuickAddPaymentFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  debtorName: string;
  totalDebt: number;
  form: UseFormReturn<PaymentFormValues>;
  isLoading: boolean;
  onSubmit: (data: PaymentFormValues) => void;
}

export function QuickAddPaymentForm({
  open,
  onOpenChange,
  debtorName,
  totalDebt,
  form,
  isLoading,
  onSubmit,
}: QuickAddPaymentFormProps) {
  const tPayment = useTranslations("payment");
  const methods = usePaymentMethods();
  const money = useMoney();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>To&apos;lov qo&apos;shish - {debtorName}</DialogTitle>
          <p className="text-muted-foreground text-sm">
            Jami qarz: <span className="font-semibold">{money(totalDebt)}</span>
          </p>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Summa *</FormLabel>
                  <div className="flex gap-2">
                    <FormControl>
                      <Input
                        type="text"
                        placeholder="0"
                        {...field}
                        onChange={(e) => field.onChange(formatAmountInput(e.target.value))}
                        autoFocus
                        inputMode="decimal"
                      />
                    </FormControl>
                    <FillBalanceButton
                      balance={totalDebt}
                      disabled={isLoading}
                      onFill={() => form.setValue("amount", balanceToAmountInput(totalDebt), { shouldValidate: true })}
                    />
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="payment_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tPayment("type")} *</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={tPayment("typePlaceholder")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {methods.map((method) => (
                        <SelectItem key={method} value={method}>
                          {tPayment(method.toLowerCase() as "cash" | "card" | "click")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Izoh</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="To'lov haqida qisqacha ma'lumot..."
                      className="resize-none"
                      rows={2}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => onOpenChange(false)}
                disabled={isLoading}
              >
                Bekor qilish
              </Button>
              <Button type="submit" className="flex-1" disabled={isLoading}>
                {isLoading ? "Saqlanmoqda..." : "Saqlash"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
