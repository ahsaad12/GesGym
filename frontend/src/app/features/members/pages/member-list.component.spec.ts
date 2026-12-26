import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { AuthStore } from '@core/auth/auth.store';
import { User } from '@core/auth/auth.types';
import { I18nService } from '@core/i18n/i18n.service';
import { DataTableComponent } from '@shared/data-table/data-table.component';
import { MemberSummary, Membership } from '../members.types';
import { MemberListComponent } from './member-list.component';

describe('MemberListComponent', () => {
  let fixture: ComponentFixture<MemberListComponent>;
  let page: HTMLElement;
  let http: HttpTestingController;

  const member = (id: number, name: string, membership: Membership): MemberSummary => ({
    id,
    name,
    phone: `03 000 00${id}`,
    email: null,
    membership,
    plans: membership === 'active' ? ['Monthly', 'حصص خاصة'] : [],
    ends_on: membership === 'none' ? null : '2026-12-31',
    subscription_ids: { active: [5, 6], upcoming: [7], expired: [8], none: [] }[membership],
  });
  const table = () =>
    fixture.debugElement.query(By.directive(DataTableComponent))
      .componentInstance as DataTableComponent<MemberSummary>;
  const texts = (selector: string) =>
    [...page.querySelectorAll(selector)].map((element) => element.textContent!.trim());

  /** Answers the one waiting request, and returns what it asked for. */
  function answer(data: MemberSummary[], total = data.length): string {
    fixture.detectChanges();
    const waiting = http.expectOne(({ url }) => url === '/api/members');
    waiting.flush({ data, meta: { total }, filters: { plans: [{ id: 4, name: 'Monthly' }] } });
    fixture.detectChanges();
    return waiting.request.params.toString();
  }

  beforeEach(() => {
    jasmine.clock().install().mockDate(new Date());
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(I18nService).language.set('en');
    TestBed.inject(AuthStore).userChanged({ role: 'admin' } as User);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MemberListComponent);
    page = fixture.nativeElement;
    fixture.detectChanges();
    table().cardsChoice.set(false);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
    http.verify();
  });

  it('shows each membership and an edit link', () => {
    const all = [member(1, 'Sara', 'active'), member(2, 'Omar', 'expired'), member(3, 'Lina', 'none')];
    expect(answer(all)).toBe('page=1&per_page=10');
    expect(texts('tbody td:nth-child(4)')).toEqual(['Active', 'Expired', 'None']);
    const link = page.querySelector('tbody .row-actions a')!;
    expect(link.getAttribute('href')).toBe('/members/1/edit');
    expect(link.getAttribute('aria-label')).toBe('Edit Sara');
  });

  it('leads to the subscription, or to the member when there are several', () => {
    answer([member(1, 'Sara', 'active'), member(2, 'Omar', 'expired'), member(3, 'Lina', 'none')]);
    const links = [...page.querySelectorAll('tbody .row-actions a[aria-label^="Edit subscription"]')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/members/1',
      '/subscriptions/8/edit?from=members',
    ]);
    expect(links[1].getAttribute('aria-label')).toBe('Edit subscription Omar');
  });

  it('lets the API search, filter, sort and page', () => {
    answer([member(1, 'Sara', 'active')], 25);
    table().table.setPageIndex(2);
    expect(answer([member(2, 'Omar', 'active')], 25)).toBe('page=3&per_page=10');

    table().table.setSorting([{ id: 'ends_on', desc: true }]);
    expect(answer([member(1, 'Sara', 'active')], 25)).toBe('sort=-ends_on&page=1&per_page=10');

    table().setFilter('membership', 'active');
    answer([member(1, 'Sara', 'active')], 25);
    table().table.setGlobalFilter('أحمد');
    fixture.detectChanges();
    jasmine.clock().tick(299);
    fixture.detectChanges();
    http.expectNone(({ url }) => url === '/api/members');
    jasmine.clock().tick(1);
    const asked = new URLSearchParams(answer([]));
    expect(Object.fromEntries(asked)).toEqual({
      membership: 'active',
      search: 'أحمد',
      sort: '-ends_on',
      page: '1',
      per_page: '10',
    });
    // Nothing matches, but the gym is not empty.
    expect(page.querySelector('app-empty-state')).toBeNull();
    expect(texts('.message')).toEqual(['Nothing matches your search and filters.']);
  });

  it('shows the plans of each member and filters by one', () => {
    answer([member(1, 'Sara', 'active'), member(2, 'Omar', 'expired')]);
    expect(texts('tbody td:nth-child(5) bdi')).toEqual(['Monthly', 'حصص خاصة']);
    const plans = fixture.componentInstance.server().filters![1];
    expect(plans.options).toEqual([{ value: '4', text: 'Monthly' }]);
    table().setFilter('plan_id', '4');
    expect(answer([member(1, 'Sara', 'active')])).toBe('plan_id=4&page=1&per_page=10');
  });

  it('exports all matches, also those on other pages', () => {
    answer([member(1, 'Sara', 'active')], 25);
    table().setFilter('membership', 'active');
    answer([member(1, 'Sara', 'active')], 25);
    expect(page.querySelector('.export')!.getAttribute('href')).toBe(
      '/api/members/export?membership=active&lang=en',
    );
  });

  it('invites to add the first member', () => {
    answer([]);
    expect(page.querySelector('app-empty-state')).not.toBeNull();
    expect(page.querySelector('app-data-table')).toBeNull();
  });

  it('offers coaches no changes and no export', () => {
    TestBed.inject(AuthStore).userChanged({ role: 'coach' } as User);
    answer([member(1, 'Sara', 'active')]);
    expect(texts('tbody td:first-child')).toEqual(['Sara']);
    expect(
      page.querySelector('.row-actions, .export, [href="/members/new"]'),
    ).toBeNull();
  });

  it('says when the members cannot be loaded', () => {
    http.expectOne(({ url }) => url === '/api/members').error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(texts('[role=alert]')).toEqual(['Cannot reach the server. Please try again.']);
  });
});
