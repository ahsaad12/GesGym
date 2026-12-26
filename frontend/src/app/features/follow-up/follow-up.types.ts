import { Balance } from '@shared/utils/money';

interface Contact {
  id: number;
  name: string;
  phone: string;
}

export interface EndingMembership extends Contact {
  ends_on: string;
  /** Negative once the membership has ended. */
  days_left: number;
}

export interface UnpaidMember extends Contact {
  /** First day of their oldest unpaid subscription. */
  since: string;
  balance: Balance;
}

export interface FollowUp {
  expiring: EndingMembership[];
  /** Ended in the last 30 days and not renewed. */
  expired: EndingMembership[];
  unpaid: UnpaidMember[];
}
