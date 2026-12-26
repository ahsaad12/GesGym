import { Page } from '@shared/api/api.types';
import { Subscription } from '@shared/payments/payment.types';

export const STATES = ['open', 'finished'] as const;

export interface Coach {
  id: number;
  name: string;
}

/** Private classes that a member bought with one coach. */
export interface Package {
  id: number;
  member_id: number;
  member_name: string;
  member_phone: string;
  plan_name: string;
  coach_id: number;
  coach: string;
  starts_on: string;
  /** Last day on which a class can be held. */
  ends_on: string;
  status: Subscription['status'];
  class_count: number;
  classes_done: number;
}

export interface PackageDetails extends Package {
  /** Newest first. */
  classes: { id: number; held_on: string; recorded_by: string }[];
}

export interface PackagePage extends Page<Package> {
  /** Only for admins: the coaches to filter by. */
  filters?: { coaches: Coach[] };
}
