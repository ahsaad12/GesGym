import { Page } from '@shared/api/api.types';
import { Payment, Subscription } from '@shared/payments/payment.types';
import { Currency } from '@shared/utils/money';

export type Membership = 'active' | 'upcoming' | 'expired' | 'none';

export const MEMBERSHIPS: Membership[] = ['active', 'upcoming', 'expired', 'none'];

export interface MemberSummary {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  membership: Membership;
  /** Those that have not ended, private classes included. */
  plans: string[];
  /** Last day of their latest subscription, or null if they never had one. */
  ends_on: string | null;
  /** Those that have not ended, or else the latest one. */
  subscription_ids: number[];
}

export interface MemberPage extends Page<MemberSummary> {
  /** The plans that someone is on. */
  filters: { plans: { id: number; name: string }[] };
}

export interface MemberInput {
  name: string;
  phone: string;
  email: string | null;
  birth_date: string | null;
  notes: string | null;
}

export interface Member extends MemberInput {
  id: number;
  /** Their login, if they have one. */
  user_id: number | null;
  /** Newest first. */
  subscriptions: Subscription[];
}

/** A coach gets `data` only, without notes, birth date, login and prices. */
export interface MemberDetails {
  data: Member;
  payments: Payment[];
  /** Rate of the most recent converted payment, to suggest for the next one. */
  last_exchange_rate: number | null;
}

export interface SubscriptionInput {
  plan_id: number;
  starts_on: string;
  /** Only for private classes. */
  coach_id?: number;
}

export interface CoachChoice {
  id: number;
  name: string;
}

/** A plan that can be bought. */
export interface PlanChoice {
  id: number;
  name: string;
  price: number;
  currency: Currency;
  /** Private classes, which need a coach. Null for a gym membership. */
  class_count: number | null;
  is_active: boolean;
}
