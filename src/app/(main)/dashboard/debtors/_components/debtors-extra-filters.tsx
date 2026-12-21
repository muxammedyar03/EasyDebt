"use client";

import { useTranslations } from "next-intl";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** Payment rating and tag filters; both write to the address so the server filters the list. */
export function DebtorsExtraFilters({
  rating,
  tag,
  knownTags,
  onChange,
}: {
  rating: string;
  tag: string;
  knownTags: string[];
  onChange: (updates: Record<string, string | null>) => void;
}) {
  const t = useTranslations("debtorFilters");
  const tRating = useTranslations("rating");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={rating} onValueChange={(value) => onChange({ rating: value === "all" ? null : value })}>
        <SelectTrigger className="!h-9 w-[170px]" aria-label={t("ratingLabel")}>
          <SelectValue placeholder={t("ratingLabel")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("ratingAll")}</SelectItem>
          <SelectItem value="high">{tRating("good")}</SelectItem>
          <SelectItem value="medium">{tRating("average")}</SelectItem>
          <SelectItem value="critical">{tRating("bad")}</SelectItem>
        </SelectContent>
      </Select>
      {knownTags.length > 0 && (
        <Select value={tag} onValueChange={(value) => onChange({ tag: value === "all" ? null : value })}>
          <SelectTrigger className="!h-9 w-[170px]" aria-label={t("tagLabel")}>
            <SelectValue placeholder={t("tagLabel")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("tagAll")}</SelectItem>
            {knownTags.map((known) => (
              <SelectItem key={known} value={known}>
                #{known}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
