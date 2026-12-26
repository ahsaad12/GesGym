import { Page } from '@shared/api/api.types';
import { Subscription } from '@shared/payments/payment.types';

export const STATUSES: Subscription['status'][] = ['active', 'upcoming', 'expired'];

export const PAYMENT_STATES = ['unpaid', 'paid'] as const;

export interface MemberSubscription extends Subscription {
  member_id: number;
  member_name: string;
}

export interface SubscriptionPage extends Page<MemberSubscription> {
  /** The plans that were ever sold. */
  filters: { plans: { id: number; name: string }[] };
}

export interface SubscriptionChange {
  starts_on: string;
  ends_on: string;
  /** In the currency of the subscription, which stays the same. */
  price: number;
}
