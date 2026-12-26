import { Balance } from '@shared/utils/money';

export interface DayTotals extends Balance {
  day: string;
}

export interface Dashboard {
  today: string;
  /** `last_day` is null when no backup was found. */
  backup: { last_day: string | null; is_old: boolean };
  received_today: Balance;
  received_month: Balance;
  /** The last 14 days, oldest first. */
  days: DayTotals[];
  members: { total: number; active: number; new_this_month: number };
  /** Memberships that end within 7 days. */
  ending_soon: number;
  unpaid: { members: number; balance: Balance };
}
