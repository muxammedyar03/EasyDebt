export type PermissionPage = {
  key: string;
  label: string;
  route: string;
  actions: readonly { key: string; label: string }[];
};

export const PERMISSION_GROUPS = [
  {
    label: "Asosiy",
    pages: [
      {
        key: "dashboard.view",
        label: "Bosh sahifa",
        route: "/dashboard",
        actions: [
          { key: "settings.view", label: "Magazin sozlamalarini ko‘rish" },
          { key: "settings.manage", label: "Magazin sozlamalarini o‘zgartirish" },
        ],
      },
      {
        key: "debtors.view",
        label: "Qarzdorlar",
        route: "/dashboard/debtors",
        actions: [
          { key: "debtors.create", label: "Qarzdor qo‘shish" },
          { key: "debtors.edit", label: "Qarzdorni o‘zgartirish" },
          { key: "debtors.delete", label: "Qarzdorni o‘chirish" },
          { key: "debts.create", label: "Qarz qo‘shish" },
          { key: "debts.edit", label: "Qarzni o‘zgartirish" },
          { key: "debts.delete", label: "Qarzni o‘chirish" },
          { key: "payments.create", label: "To‘lov qo‘shish" },
          { key: "payments.edit", label: "To‘lovni o‘zgartirish" },
          { key: "payments.delete", label: "To‘lovni o‘chirish" },
          { key: "receipts.auto-print", label: "To‘lovdan keyin chekni avtomatik chiqarish" },
          { key: "debtors.export", label: "Eksport" },
          { key: "debtors.import", label: "Import" },
          { key: "debtors.share", label: "Qarzdor havolasini ulashish" },
          { key: "reminders.view", label: "To‘lov eslatmalarini ko‘rish" },
          { key: "reminders.manage", label: "To‘lov eslatmalarini boshqarish" },
          { key: "debts.due-date", label: "Qarzga to‘lash muddatini belgilash" },
          { key: "debtors.own-limit", label: "Qarzdorga alohida limit qo‘yish" },
          { key: "debtors.notes", label: "Qarzdor izohlari" },
          { key: "debtors.tags", label: "Qarzdor teglari (guruhlar)" },
          { key: "debtors.bulk", label: "Bir nechta qarzdorni tanlab amal qilish" },
        ],
      },
      { key: "customers.view", label: "Mijozlar reytingi", route: "/dashboard/debtors?view=ratings", actions: [] },
      {
        key: "notifications.view",
        label: "Bildirishnomalar",
        route: "/dashboard/notifications",
        actions: [{ key: "notifications.manage", label: "Bildirishnomani boshqarish" }],
      },
    ],
  },
  {
    label: "Kompaniyalar",
    pages: [
      {
        key: "companies.view",
        label: "Mening qarzlarim",
        route: "/dashboard/my-debts",
        actions: [
          { key: "companies.create", label: "Kompaniya qo‘shish" },
          { key: "companies.edit", label: "Kompaniyani o‘zgartirish" },
          { key: "companies.delete", label: "Kompaniyani o‘chirish" },
          { key: "company-debts.create", label: "Qarz qo‘shish" },
          { key: "company-debts.edit", label: "Qarzni o‘zgartirish" },
          { key: "company-payments.create", label: "To‘lov qo‘shish" },
          { key: "company-payments.edit", label: "To‘lovni o‘zgartirish" },
          { key: "companies.export", label: "Kompaniyalarni eksport qilish" },
        ],
      },
      {
        key: "company-receipts.view",
        label: "To‘lov cheklari",
        route: "/dashboard/company-receipts",
        actions: [{ key: "company-receipts.delete", label: "Chekni o‘chirish" }],
      },
      {
        key: "company-reports.view",
        label: "Kompaniya hisobotlari",
        route: "/dashboard/my-debts/report",
        actions: [{ key: "company-reports.export", label: "Eksport" }],
      },
    ],
  },
  {
    label: "Hisobotlar",
    pages: [
      {
        key: "reports.view",
        label: "Hisobotlar",
        route: "/dashboard/reports",
        actions: [{ key: "reports.export", label: "Eksport" }],
      },
      {
        key: "audit.view",
        label: "Audit log",
        route: "/dashboard/audit-logs",
        actions: [
          { key: "audit.export", label: "Eksport" },
          { key: "audit.undo", label: "Amalni ortga qaytarish" },
          { key: "audit.cancel", label: "Qarz va to‘lovni bekor qilish" },
        ],
      },
    ],
  },
  {
    label: "Boshqaruv",
    pages: [
      {
        key: "users.view",
        label: "Xodimlar",
        route: "/dashboard/users",
        actions: [
          { key: "users.create", label: "Xodim qo‘shish" },
          { key: "users.edit", label: "Xodimni o‘zgartirish" },
          { key: "users.delete", label: "Xodimni o‘chirish" },
        ],
      },
      {
        key: "clients.view",
        label: "Magazinlar",
        route: "/dashboard/clients",
        actions: [
          { key: "clients.manage", label: "Magazinni boshqarish" },
          { key: "tenant.backup", label: "Backup va restore" },
        ],
      },
      {
        key: "permissions.view",
        label: "Ruxsatlar",
        route: "/dashboard/permissions",
        actions: [{ key: "permissions.manage", label: "Magazin va xodim ruxsatlarini boshqarish" }],
      },
      {
        key: "profile.view",
        label: "Profil",
        route: "/dashboard/profile/me",
        actions: [{ key: "profile.edit", label: "Profilni o‘zgartirish" }],
      },
      {
        key: "push-settings.view",
        label: "Push xabarnomalar",
        route: "/dashboard/profile/me?tab=notifications",
        actions: [{ key: "push-settings.manage", label: "Push sozlamalarini o‘zgartirish" }],
      },
    ],
  },
] as const satisfies readonly { label: string; pages: readonly PermissionPage[] }[];

export const PERMISSION_KEYS = PERMISSION_GROUPS.flatMap((group) =>
  group.pages.flatMap((page) => [page.key, ...page.actions.map((action) => action.key)]),
);
export type PermissionKey = (typeof PERMISSION_KEYS)[number];
const known = new Set<string>(PERMISSION_KEYS);
const parents = new Map<string, PermissionKey>(
  PERMISSION_GROUPS.flatMap((group) =>
    group.pages.flatMap((page) => page.actions.map((action) => [action.key, page.key] as [string, PermissionKey])),
  ),
);
export function isPermissionKey(key: string): key is PermissionKey {
  return known.has(key);
}
export function permissionParentKey(key: PermissionKey): PermissionKey | undefined {
  return parents.get(key);
}

// Role defaults preserve access for existing shops until an override is saved.
export function roleDefault(role: string, key: PermissionKey): boolean {
  if (role === "SUPER_ADMIN") return true;
  if (key === "clients.view" || key === "clients.manage" || key === "tenant.backup") return false;
  // Receipts are off until the shop turns them on for someone on the permissions page.
  if (key.startsWith("company-receipts.")) return false;
  if (role === "ADMIN") return true;
  if (role !== "USER") return false;
  if (
    key.startsWith("users.") ||
    key.startsWith("permissions.") ||
    key === "settings.manage" ||
    key === "audit.undo" ||
    key === "audit.cancel"
  )
    return false;
  if (key.endsWith(".delete")) return false;
  return true;
}

/** Explicit denies always win; a user override cannot bypass a disabled shop. */
export function effectivePermission(
  role: string,
  key: PermissionKey,
  platform: boolean | undefined,
  client: boolean | undefined,
  user: boolean | undefined,
): boolean {
  if (key === "clients.view" || key === "clients.manage" || key === "tenant.backup")
    return role === "SUPER_ADMIN" && platform !== false;
  if ((key.startsWith("users.") || key.startsWith("permissions.")) && role !== "ADMIN" && role !== "SUPER_ADMIN")
    return false;
  if (role === "SUPER_ADMIN" && (key === "permissions.view" || key === "permissions.manage")) return platform !== false;
  // Turning receipts on for a shop opens them to its admins; staff still need their own grant.
  if (key.startsWith("company-receipts.") && role === "ADMIN" && user === undefined)
    return platform !== false && client === true;
  return platform !== false && client !== false && (user ?? roleDefault(role, key));
}

/** "Page · action" label of a permission, for telling a user which one they are missing. */
export function permissionLabel(key: string): string | null {
  for (const group of PERMISSION_GROUPS) {
    for (const page of group.pages) {
      if (page.key === key) return page.label;
      const action = page.actions.find((item) => item.key === key);
      if (action) return `${page.label} · ${action.label}`;
    }
  }
  return null;
}

/**
 * Ready-made staff profiles. A template only switches permissions off for the new user
 * (it never grants more than the role already has), so any admin may apply one.
 */
export const ROLE_TEMPLATES = {
  seller: [
    "dashboard.view",
    "debtors.view",
    "debtors.create",
    "debts.create",
    "payments.create",
    "receipts.auto-print",
    "reminders.view",
    "notifications.view",
    "profile.view",
    "profile.edit",
    "push-settings.view",
    "push-settings.manage",
  ],
  accountant: [
    "dashboard.view",
    "reports.view",
    "reports.export",
    "company-reports.view",
    "company-reports.export",
    "notifications.view",
    "profile.view",
    "profile.edit",
    "push-settings.view",
    "push-settings.manage",
  ],
} as const satisfies Record<string, readonly PermissionKey[]>;
export type RoleTemplate = keyof typeof ROLE_TEMPLATES;
export const isRoleTemplate = (value: unknown): value is RoleTemplate =>
  typeof value === "string" && value in ROLE_TEMPLATES;

/** Keys a template turns off for a user of this role. */
export function templateDenials(role: string, template: RoleTemplate): PermissionKey[] {
  const allowed = new Set<string>(ROLE_TEMPLATES[template]);
  return PERMISSION_KEYS.filter((key) => !allowed.has(key) && roleDefault(role, key));
}
