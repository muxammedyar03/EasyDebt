"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Bell, Copy, FileDown, Link2, Loader2, Send, Tag, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import { exportToExcel, formatNumberForExcel } from "@/lib/excel-export";
import { useCan } from "@/lib/permissions-context";
import type { DebtorView } from "@/types/view";

type ShareLink = { id: number; name: string; phone: string | null; path: string };

async function bulk(body: Record<string, unknown>) {
  const res = await fetch("/api/debtors/bulk", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "error");
  return data;
}

/** Digits only, with the country code kept, for wa.me links. */
const waPhone = (phone: string | null) => (phone ? phone.replace(/\D/g, "") : "");

export function BulkActionsBar({
  selected,
  knownTags,
  onClear,
  onDelete,
  onDone,
}: {
  selected: DebtorView[];
  knownTags: string[];
  onClear: () => void;
  onDelete: () => void;
  onDone: () => void;
}) {
  const t = useTranslations("bulk");
  const canBulk = useCan("debtors.bulk");
  const canTag = useCan("debtors.tags");
  const canRemind = useCan("reminders.manage");
  const canShare = useCan("debtors.share");
  const canExport = useCan("debtors.export");
  const canDelete = useCan("debtors.delete");
  const [dialog, setDialog] = React.useState<"reminder" | "tag" | "share" | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [when, setWhen] = React.useState("");
  const [note, setNote] = React.useState("");
  const [tag, setTag] = React.useState("");
  const [links, setLinks] = React.useState<ShareLink[]>([]);
  const ids = selected.map((d) => d.id);

  if (!selected.length) return null;

  const run = async (body: Record<string, unknown>, success: string) => {
    setBusy(true);
    try {
      await bulk(body);
      toast.success(success);
      setDialog(null);
      onDone();
    } catch (error) {
      toast.error(error instanceof Error && error.message !== "error" ? error.message : t("error"));
    } finally {
      setBusy(false);
    }
  };

  const openShare = async () => {
    setBusy(true);
    try {
      const data = (await bulk({ action: "share", ids })) as { links: ShareLink[] };
      setLinks(data.links);
      setDialog("share");
    } catch {
      toast.error(t("error"));
    } finally {
      setBusy(false);
    }
  };

  const shareText = (link: ShareLink) =>
    t("shareMessage", { name: link.name, url: `${window.location.origin}${link.path}` });

  const exportSelected = async () => {
    await exportToExcel({
      headers: [t("colName"), t("colPhone"), t("colAddress"), t("colDebt"), t("colTags")],
      rows: selected.map((d) => [
        `${d.firstName} ${d.lastName}`.trim(),
        d.phoneNumber || "-",
        d.address || "-",
        formatNumberForExcel(d.totalDebt),
        (d.tags ?? []).join(", "),
      ]),
      filename: `qarzdorlar_tanlangan_${new Date().toISOString().split("T")[0]}`,
    });
    toast.success(t("exported", { count: selected.length }));
  };

  return (
    <>
      <div
        role="toolbar"
        aria-label={t("toolbar")}
        className="bg-primary/5 border-primary/20 sticky top-14 z-20 flex flex-wrap items-center gap-2 rounded-lg border p-2"
      >
        <span className="px-2 text-sm font-medium">{t("selected", { count: selected.length })}</span>
        {canBulk && canRemind && (
          <Button size="sm" variant="outline" onClick={() => setDialog("reminder")}>
            <Bell className="size-4" />
            {t("reminder")}
          </Button>
        )}
        {canBulk && canTag && (
          <Button size="sm" variant="outline" onClick={() => setDialog("tag")}>
            <Tag className="size-4" />
            {t("tag")}
          </Button>
        )}
        {canBulk && canShare && (
          <Button size="sm" variant="outline" onClick={() => void openShare()} disabled={busy}>
            {busy && !dialog ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
            {t("share")}
          </Button>
        )}
        {canExport && (
          <Button size="sm" variant="outline" onClick={() => void exportSelected()}>
            <FileDown className="size-4" />
            {t("export")}
          </Button>
        )}
        {canDelete && (
          <Button size="sm" variant="destructive" onClick={onDelete}>
            <Trash2 className="size-4" />
            {t("delete")}
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={onClear} className="ml-auto">
          <X className="size-4" />
          {t("clear")}
        </Button>
      </div>

      <Dialog open={dialog === "reminder"} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("reminderTitle", { count: selected.length })}</DialogTitle>
            <DialogDescription>{t("reminderDesc")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="bulk-when">{t("reminderWhen")}</Label>
              <Input id="bulk-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bulk-note">{t("reminderNote")}</Label>
              <Textarea id="bulk-note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button
              disabled={!when || busy}
              onClick={() =>
                void run(
                  { action: "reminder", ids, reminder_at: new Date(when).toISOString(), note: note || null },
                  t("reminderDone", { count: selected.length }),
                )
              }
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              {t("save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "tag"} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("tagTitle", { count: selected.length })}</DialogTitle>
            <DialogDescription>{t("tagDesc")}</DialogDescription>
          </DialogHeader>
          <Input
            list="known-tags"
            value={tag}
            maxLength={32}
            placeholder={t("tagPlaceholder")}
            onChange={(e) => setTag(e.target.value)}
          />
          <datalist id="known-tags">
            {knownTags.map((known) => (
              <option key={known} value={known} />
            ))}
          </datalist>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              disabled={!tag.trim() || busy}
              onClick={() => void run({ action: "tag", ids, tag, mode: "remove" }, t("tagRemoved"))}
            >
              {t("tagRemove")}
            </Button>
            <Button
              disabled={!tag.trim() || busy}
              onClick={() => void run({ action: "tag", ids, tag, mode: "add" }, t("tagAdded"))}
            >
              {t("tagAdd")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "share"} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("shareTitle", { count: links.length })}</DialogTitle>
            <DialogDescription>{t("shareDesc")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {links.map((link) => (
              <div key={link.id} className="flex items-center gap-2 rounded-md border p-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{link.name}</p>
                  <p className="text-muted-foreground truncate text-xs">{link.phone || t("noPhone")}</p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t("copy")}
                  onClick={() =>
                    void navigator.clipboard.writeText(shareText(link)).then(() => toast.success(t("copied")))
                  }
                >
                  <Copy className="size-4" />
                </Button>
                {waPhone(link.phone) && (
                  <Button size="sm" variant="outline" asChild>
                    <a
                      href={`https://wa.me/${waPhone(link.phone)}?text=${encodeURIComponent(shareText(link))}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Send className="size-4" />
                      WhatsApp
                    </a>
                  </Button>
                )}
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button
              onClick={() =>
                void navigator.clipboard
                  .writeText(links.map(shareText).join("\n\n"))
                  .then(() => toast.success(t("copiedAll")))
              }
            >
              <Copy className="size-4" />
              {t("copyAll")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
