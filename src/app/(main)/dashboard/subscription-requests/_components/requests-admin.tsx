"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import type { SubscriptionRequestView } from "@/lib/billing/request-list";
import { formatMoney, parseCurrency } from "@/lib/shop-locale";

type Review = { request: SubscriptionRequestView; action: "approve" | "reject" } | null;

export function RequestsAdmin({ requests, canManage }: { requests: SubscriptionRequestView[]; canManage: boolean }) {
  const t = useTranslations("subscriptionRequests");
  const tb = useTranslations("billing");
  const locale = useLocale();
  const router = useRouter();
  const [review, setReview] = React.useState<Review>(null);
  const [note, setNote] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const dateLocale = locale === "ru" ? "ru-RU" : "uz-UZ";
  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString(dateLocale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const planLabel = (plan: string) => (["start", "business", "pro"].includes(plan) ? tb(`plans.${plan}`) : plan);

  const submit = async () => {
    if (!review) return;
    setPending(true);
    try {
      const response = await fetch(`/api/admin/subscription-requests/${review.request.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: review.action, note: note.trim() || undefined }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast.error(t(data.error === "notPending" ? "errors.notPending" : "errors.serverError"));
        return;
      }
      toast.success(t(review.action === "approve" ? "approved" : "rejected"));
      setReview(null);
      setNote("");
      router.refresh();
    } finally {
      setPending(false);
    }
  };

  const statusBadge = (r: SubscriptionRequestView) =>
    r.status === "PENDING" ? (
      <Badge variant="secondary">{t("status.PENDING")}</Badge>
    ) : r.status === "PAID" ? (
      <Badge>{t("status.PAID")}</Badge>
    ) : (
      <Badge variant="outline">{t("status.CANCELED")}</Badge>
    );

  return (
    <>
      {requests.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("empty")}</p>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("number")}</TableHead>
                <TableHead>{t("shop")}</TableHead>
                <TableHead>{t("owner")}</TableHead>
                <TableHead>{t("plan")}</TableHead>
                <TableHead>{t("amount")}</TableHead>
                <TableHead>{t("date")}</TableHead>
                <TableHead>{t("statusColumn")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">{r.number}</TableCell>
                  <TableCell className="font-medium">{r.shop}</TableCell>
                  <TableCell>
                    <div>{r.owner}</div>
                    {r.phone ? (
                      <a
                        className="text-muted-foreground text-xs underline"
                        href={`tel:${r.phone.replace(/[^+\d]/g, "")}`}
                      >
                        {r.phone}
                      </a>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    {planLabel(r.plan)}, {tb("months", { count: r.months })}
                  </TableCell>
                  <TableCell>{formatMoney(r.amount, parseCurrency(r.currency))}</TableCell>
                  <TableCell>{formatDate(r.created_at)}</TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      {statusBadge(r)}
                      {r.note ? <div className="text-muted-foreground max-w-48 text-xs">{r.note}</div> : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    {canManage && r.status === "PENDING" ? (
                      <div className="flex justify-end gap-2">
                        <Button size="sm" onClick={() => setReview({ request: r, action: "approve" })}>
                          {t("approve")}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setReview({ request: r, action: "reject" })}>
                          {t("reject")}
                        </Button>
                      </div>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={review !== null} onOpenChange={(open) => !open && setReview(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{review?.action === "approve" ? t("approveTitle") : t("rejectTitle")}</DialogTitle>
            <DialogDescription>
              {review
                ? `${review.request.shop}: ${planLabel(review.request.plan)}, ${tb("months", { count: review.request.months })}, ${formatMoney(review.request.amount, parseCurrency(review.request.currency))}`
                : null}
            </DialogDescription>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">
            {review?.action === "approve" ? t("approveText") : t("rejectText")}
          </p>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={review?.action === "approve" ? t("approveNote") : t("rejectNote")}
            maxLength={500}
          />
          <DialogFooter>
            <Button
              variant={review?.action === "reject" ? "destructive" : "default"}
              onClick={submit}
              disabled={pending}
            >
              {review?.action === "approve" ? t("approve") : t("reject")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
