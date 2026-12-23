import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PublicDebtorClient } from "./_components/public-debtor-client";
import { debtorService } from "@/lib/services/debtor.service";
import { computeViewValueSync } from "@/features/view-debtor/model";
import { prisma } from "@/lib/prisma";
import { verifyShareToken } from "@/lib/share-token";
import { Clock, Landmark } from "lucide-react";
import { settingsRepository } from "@/entities/settings/api";
import { ShopLocaleProvider } from "@/lib/shop-locale-context";

interface PageProps {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    token?: string;
  }>;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function ExpiredView() {
  const t = await getTranslations("publicShare");
  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col items-center justify-center px-4">
      <div className="w-full max-w-md text-center">
        {/* Brand */}
        <div className="mb-8 flex items-center justify-center gap-2">
          <Landmark className="h-6 w-6 text-slate-400" />
          <span className="text-muted-foreground text-lg font-medium tracking-tight">{t("brand")}</span>
        </div>

        {/* Card */}
        <div className="bg-card rounded-xl border p-6">
          <div className="bg-muted mx-auto mb-6 flex size-12 items-center justify-center rounded-full">
            <Clock className="text-muted-foreground size-6" />
          </div>

          <h1 className="text-xl font-medium tracking-tight">{t("inactiveTitle")}</h1>

          <p className="text-muted-foreground mt-4 text-sm leading-relaxed">{t("inactiveDescription")}</p>

          <p className="text-muted-foreground mt-3 text-sm">{t("inactiveHint")}</p>
        </div>
      </div>
    </div>
  );
}

export default async function PublicDebtorPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { token } = await searchParams;

  if (!id || !UUID_REGEX.test(id)) {
    notFound();
  }

  // Verify the JWT token parameter
  if (!token) {
    return <ExpiredView />;
  }

  const scope = await verifyShareToken(token, id);
  if (!scope) {
    return <ExpiredView />;
  }

  // Disabled/moved issuers cannot keep granting access with old links.
  const issuer = await prisma.user.findFirst({
    where: {
      id: scope.issuerUserId,
      is_active: true,
      client: { is_active: true },
      OR: [{ client_id: scope.clientId }, { role: "SUPER_ADMIN" }],
    },
    select: { id: true },
  });
  const client = await prisma.client.findFirst({
    where: { id: scope.clientId, is_active: true },
    select: { id: true },
  });
  if (!issuer || !client) return <ExpiredView />;
  const debtor = await debtorService.findByExternalId(scope.clientId, id, true);

  if (!debtor) {
    notFound();
  }

  const [overdueDays, storeName, clientRow, profile, shopLocale] = await Promise.all([
    debtorService.getOverdueDays(debtor.clientId),
    settingsRepository.getStoreName(scope.clientId),
    prisma.client.findUnique({ where: { id: scope.clientId }, select: { name: true } }),
    settingsRepository.getShopProfile(scope.clientId),
    settingsRepository.getShopLocale(scope.clientId),
  ]);

  // The shop's own note, tags and limit are internal; they never leave the dashboard.
  const publicDebtor = { ...debtor, note: null, tags: [], debtLimit: null };
  const initialViewValue = computeViewValueSync(publicDebtor, overdueDays);
  return (
    <ShopLocaleProvider currency={shopLocale.currency} timeZone={shopLocale.timeZone} country={profile.country}>
      <PublicDebtorClient
        debtor={publicDebtor}
        initialViewValue={initialViewValue}
        shop={{
          name: storeName || clientRow?.name || "",
          phone: profile.shopPhone,
          paymentLink: profile.paymentLink,
          paymentDetails: profile.paymentDetails,
        }}
      />
    </ShopLocaleProvider>
  );
}
