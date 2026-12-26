export type PaymentMethod = 'cash' | 'card' | 'transfer';

export interface PaymentInput {
  amount: number;
  method: PaymentMethod;
  paid_on: string;
}

export interface Payment extends PaymentInput {
  id: number;
  member_id: number;
  member_name: string;
  plan_name: string;
  recorded_by: string | null;
}

export interface PaymentList {
  items: Payment[];
  total: number;
}
