"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { bulkDeleteDebtors, deleteDebtorById, type DebtorDeletionCounts } from "@/lib/debtors";

export type ForceDeleteTarget = {
  ids: number[];
  subjectLabel?: string;
  counts?: DebtorDeletionCounts;
};

interface ForceDeleteDebtorsDialogProps {
  target: ForceDeleteTarget | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void | Promise<void>;
}

/**
 * High-friction confirmation dialog for SUPER_ADMIN force-deletion of debtors
 * that still have financial history or reminders.
 */
export function ForceDeleteDebtorsDialog({ target, onOpenChange, onSuccess }: ForceDeleteDebtorsDialogProps) {
  const t = useTranslations("forceDeleteDebtor");
  const tCommon = useTranslations("common");
  const [confirmed, setConfirmed] = React.useState(false);
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (!target) {
      setConfirmed(false);
      setPassword("");
      setError(null);
      setLoading(false);
    }
  }, [target]);

  const handleConfirm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!target || !confirmed || !password) return;

    setLoading(true);
    setError(null);
    try {
      const result =
        target.ids.length === 1
          ? await deleteDebtorById(target.ids[0], { force: true, password })
          : await bulkDeleteDebtors(target.ids, { force: true, password });

      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }

      toast.success(t("success"));
      onOpenChange(false);
      await onSuccess();
    } catch (err) {
      const message = err instanceof Error ? err.message : tCommon("error");
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const count = target?.ids.length ?? 0;
  const description =
    count <= 1
      ? t("singleDescription", { name: target?.subjectLabel || `#${target?.ids[0] ?? ""}` })
      : t("bulkDescription", { count });

  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!loading) onOpenChange(open);
      }}
    >
      <DialogContent className="sm:max-w-[480px]" showCloseButton={!loading}>
        <DialogHeader>
          <DialogTitle className="text-destructive flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            {t("title")}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleConfirm} className="space-y-4">
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>{t("warningTitle")}</AlertTitle>
            {target?.counts && (
              <AlertDescription>
                {t("countsSummary", {
                  debts: target.counts.debts,
                  payments: target.counts.payments,
                  reminders: target.counts.reminders,
                })}
              </AlertDescription>
            )}
          </Alert>

          <div className="flex items-start gap-2.5">
            <Checkbox
              id="force-delete-confirm"
              checked={confirmed}
              disabled={loading}
              onCheckedChange={(checked) => setConfirmed(checked === true)}
            />
            <Label htmlFor="force-delete-confirm" className="cursor-pointer text-sm leading-snug font-normal">
              {t("confirmCheckbox")}
            </Label>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="force-delete-password">{t("passwordLabel")}</Label>
            <Input
              id="force-delete-password"
              type="password"
              autoComplete="current-password"
              placeholder={t("passwordPlaceholder")}
              value={password}
              disabled={loading}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && <p className="text-destructive text-sm font-medium">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" disabled={loading} onClick={() => onOpenChange(false)}>
              {tCommon("cancel")}
            </Button>
            <Button type="submit" variant="destructive" disabled={loading || !confirmed || !password}>
              {loading ? t("deleting") : t("confirmAction")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
