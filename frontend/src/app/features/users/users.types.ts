import { Role } from '@core/auth/auth.types';

export type { User } from '@core/auth/auth.types';

export interface UserInput {
  /** Not sent for a client, who has the name of their member. */
  name?: string;
  email: string;
  role: Role;
  /** Only when adding a client. */
  member_id?: number;
  is_active: boolean;
  /** Left out to keep the present one. */
  password?: string;
}

/** A member who can still get a login. */
export interface MemberChoice {
  id: number;
  name: string;
  phone: string;
  email: string | null;
}
