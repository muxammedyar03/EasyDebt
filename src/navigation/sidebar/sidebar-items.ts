import {
  LayoutDashboard,
  UserCog,
  FileText,
  Users,
  BarChart3,
  Building2,
  ImageIcon,
  Store,
  ShieldCheck,
  CreditCard,
  Tags,
  Network,
  Inbox,
  type LucideIcon,
} from "lucide-react";

export interface NavSubItem {
  title: string;
  url: string;
  icon?: LucideIcon;
  comingSoon?: boolean;
  newTab?: boolean;
  isNew?: boolean;
  permission?: string;
}

export interface NavMainItem {
  title: string;
  url: string;
  icon?: LucideIcon;
  subItems?: NavSubItem[];
  comingSoon?: boolean;
  newTab?: boolean;
  isNew?: boolean;
  roles?: string[];
  permission?: string;
}

export interface NavGroup {
  id: number;
  label?: string;
  items: NavMainItem[];
}

export const sidebarItems: NavGroup[] = [
  {
    id: 1,
    items: [
      {
        title: "nav.home",
        url: "/dashboard/default",
        icon: LayoutDashboard,
        permission: "dashboard.view",
      },
    ],
  },
  {
    id: 2,
    label: "nav.groupDebtors",
    items: [
      {
        title: "nav.debtors",
        url: "/dashboard/debtors",
        icon: UserCog,
        permission: "debtors.view",
      },
      {
        title: "nav.customerRatings",
        url: "/dashboard/customers",
        icon: Users,
        permission: "customers.view",
      },
    ],
  },
  {
    id: 3,
    label: "nav.groupCompanies",
    items: [
      {
        title: "nav.myDebts",
        url: "/dashboard/my-debts",
        icon: Building2,
        permission: "companies.view",
      },
      {
        title: "nav.companyReceipts",
        url: "/dashboard/company-receipts",
        icon: ImageIcon,
        roles: ["SUPER_ADMIN"],
        permission: "company-receipts.view",
      },
    ],
  },
  {
    id: 4,
    label: "nav.groupReports",
    items: [
      {
        title: "nav.reports",
        url: "/dashboard/reports",
        icon: BarChart3,
        permission: "reports.view",
      },
      {
        title: "nav.auditLog",
        url: "/dashboard/audit-logs",
        icon: FileText,
        permission: "audit.view",
      },
    ],
  },
  {
    id: 5,
    label: "nav.groupAdmin",
    items: [
      {
        title: "nav.users",
        url: "/dashboard/users",
        icon: Users,
        roles: ["SUPER_ADMIN", "ADMIN"],
        permission: "users.view",
      },
      {
        title: "nav.shops",
        url: "/dashboard/shops",
        icon: Network,
        roles: ["SUPER_ADMIN", "ADMIN"],
        permission: "shops.view",
      },
      {
        title: "nav.clients",
        url: "/dashboard/clients",
        icon: Store,
        roles: ["SUPER_ADMIN"],
        permission: "clients.view",
      },
      {
        title: "nav.billing",
        url: "/dashboard/billing",
        icon: CreditCard,
        permission: "billing.view",
      },
      {
        title: "nav.subscriptionRequests",
        url: "/dashboard/subscription-requests",
        icon: Inbox,
        roles: ["SUPER_ADMIN"],
        permission: "plans.view",
      },
      {
        title: "nav.plans",
        url: "/dashboard/plans",
        icon: Tags,
        roles: ["SUPER_ADMIN"],
        permission: "plans.view",
      },
      {
        title: "nav.permissions",
        url: "/dashboard/permissions",
        icon: ShieldCheck,
        roles: ["SUPER_ADMIN"],
        permission: "permissions.view",
      },
    ],
  },
];
