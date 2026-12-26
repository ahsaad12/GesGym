export type Role = 'admin' | 'coach' | 'client';

export const ROLES: Role[] = ['admin', 'coach', 'client'];

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  /** The member a client is. */
  member_id: number | null;
  is_active: boolean;
  /** Still has the password an admin gave them. */
  must_change_password: boolean;
}

/** The first page of each role. */
export const HOME: Record<Role, string> = {
  admin: '/dashboard',
  coach: '/members',
  client: '/membership',
};

export interface Credentials {
  email: string;
  password: string;
}
