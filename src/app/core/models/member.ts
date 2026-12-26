import { Payment } from './payment';

export interface MemberSummary {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  is_active: boolean;
  /** Last day of their latest subscription, or null if they never had one. */
  ends_on: string | null;
  balance: number;
}

export interface MemberInput {
  name: string;
  phone: string;
  email: string | null;
  birth_date: string | null;
  notes: string | null;
}

export interface Subscription {
  id: number;
  plan_name: string;
  price: number;
  paid: number;
  starts_on: string;
  ends_on: string;
  status: 'upcoming' | 'active' | 'expired';
}

export interface Member extends MemberInput {
  id: number;
  subscriptions: Subscription[];
  payments: Payment[];
}

export interface MemberPage {
  items: MemberSummary[];
  total: number;
  page_size: number;
}
