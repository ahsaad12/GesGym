export type DurationUnit = 'day' | 'month';

export interface PlanInput {
  name: string;
  price: number;
  duration_count: number;
  duration_unit: DurationUnit;
  is_active: boolean;
}

export interface Plan extends PlanInput {
  id: number;
}
