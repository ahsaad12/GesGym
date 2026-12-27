import { APIRequestContext, Locator, Page, expect, test as base } from '@playwright/test';

/** The sample users of backend/database/seeders. */
export const PASSWORD = 'demo12345';
export const ROLES = ['admin', 'coach', 'client'] as const;
export type Role = (typeof ROLES)[number];
export const emailOf = (role: Role) => `${role === 'admin' ? 'demo' : role}@example.com`;
/** Where the sign-in of a role is kept. */
export const sessionOf = (role: Role) => `e2e/results/session/${role}.json`;

export interface Member {
  id: number;
  name: string;
}

/** Prepares data without clicking through pages that another test covers. */
export class Api {
  constructor(private readonly request: APIRequestContext) {}

  async send<T>(method: 'get' | 'post' | 'put', path: string, data?: object): Promise<T> {
    const { cookies } = await this.request.storageState();
    const token = cookies.find(({ name }) => name === 'XSRF-TOKEN')?.value ?? '';
    const answer = await this.request[method](`/api${path}`, {
      data,
      headers: {
        Accept: 'application/json',
        Origin: 'http://localhost:4202',
        'X-XSRF-TOKEN': decodeURIComponent(token),
      },
    });
    expect(answer.ok(), `${method} ${path}: ${await answer.text()}`).toBe(true);
    return answer.json();
  }

  async member(name: string, phone = '03 123 456'): Promise<Member> {
    const { data } = await this.send<{ data: Member }>('post', '/members', {
      name: unique(name),
      phone,
    });
    return data;
  }

  /** Sells one of the sample plans, by default "Monthly" for 30 USD. */
  async subscribe(
    member: Member,
    values: { plan?: string; coach?: string; startsOn?: string } = {},
  ): Promise<number> {
    const plans = await this.send<{ data: { id: number; name: string }[] }>('get', '/plans');
    const plan = plans.data.find(({ name }) => name === (values.plan ?? 'Monthly'))!;
    const coaches = await this.send<{ data: { id: number; name: string }[] }>('get', '/coaches');
    const { data } = await this.send<{ data: { id: number } }>(
      'post',
      `/members/${member.id}/subscriptions`,
      {
        plan_id: plan.id,
        starts_on: values.startsOn ?? day(),
        coach_id: coaches.data.find(({ name }) => name === values.coach)?.id,
      },
    );
    return data.id;
  }

  pay(subscriptionId: number, amount: number): Promise<unknown> {
    return this.send('post', `/subscriptions/${subscriptionId}/payments`, {
      amount,
      currency: 'USD',
      method: 'cash',
      paid_on: day(),
    });
  }
}

/** `api` acts as the admin, whoever is signed in to the page. */
export const test = base.extend<{ api: Api }>({
  api: async ({ playwright, baseURL }, use) => {
    const request = await playwright.request.newContext({
      baseURL,
      storageState: sessionOf('admin'),
    });
    await use(new Api(request));
    await request.dispose();
  },
});

/**
 * Finds a sentence with amounts or names in it. The app puts invisible marks around those, so
 * that Arabic and English do not mix.
 */
export function sentence(text: string): RegExp {
  const MARKS = '[\\u2066-\\u2069]*';
  return new RegExp(
    text
      .split(/\s+/)
      .map((word) => MARKS + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + MARKS)
      .join('\\s+'),
  );
}

/** Chooses the option of a select whose text contains `text`. */
export async function choose(select: Locator, text: string): Promise<void> {
  const option = select.locator('option', { hasText: text });
  await select.selectOption((await option.getAttribute('value'))!);
}

/** Tests run at the same time in one database, so each uses names of its own. */
export function unique(name: string): string {
  return `${name} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** A day in Beirut as YYYY-MM-DD, counted from today. */
export function day(offset = 0): string {
  const date = new Date(Date.now() + offset * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Beirut' }).format(date);
}

export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

export { expect };
