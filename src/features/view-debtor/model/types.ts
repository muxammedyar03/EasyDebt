import type { DebtorDomain } from "@/types/domain";
import type { PaymentRating } from "@/entities/debtor/model";

export interface TimelineEvent {
  id: string;
  type: "DEBT" | "PAYMENT";
  amount: number;
  title: string;
  subtitle?: string | null;
  createdAt: Date;
}

export interface ViewDebtorStats {
  totalDebtAdded: number;
  totalPaid: number;
  remaining: number;
}

export interface LastPaymentSummary {
  amount: number;
  date: Date;
}

export interface ViewDebtorValue {
  debtor: DebtorDomain;
  stats: ViewDebtorStats;
  rating: PaymentRating;
  timeline: TimelineEvent[];
  firstDebtDate: Date;
  daysSinceFirstDebt: number;
  /** Latest payment that was not cancelled; null when there is none. */
  lastPayment: LastPaymentSummary | null;
  /** Date the debtor becomes overdue if nothing is paid; null when nothing is owed. */
  nextDueDate: Date | null;
  refresh: () => Promise<void>;
}
