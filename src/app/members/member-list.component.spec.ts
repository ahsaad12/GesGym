import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { addDays, today } from '../core/dates';
import { I18nService } from '../core/i18n/i18n.service';
import { MemberSummary } from '../core/models/member';
import { DataTableComponent } from '../shared/data-table/data-table.component';
import { MemberListComponent } from './member-list.component';

describe('MemberListComponent', () => {
  let fixture: ComponentFixture<MemberListComponent>;
  let page: HTMLElement;

  const member = (
    id: number,
    name: string,
    endsIn: number | null,
    isActive: boolean,
  ): MemberSummary => ({
    id,
    name,
    phone: `03 000 00${id}`,
    email: null,
    is_active: isActive,
    ends_on: endsIn === null ? null : addDays(today(), endsIn),
  });

  const table = () =>
    fixture.debugElement.query(By.directive(DataTableComponent))
      .componentInstance as DataTableComponent<MemberSummary>;
  const texts = (selector: string) =>
    [...page.querySelectorAll(selector)].map((element) =>
      element.textContent!.replace(/[\u2066-\u2069]/g, '').trim(),
    );
  const search = (text: string) => {
    table().table.setGlobalFilter(text);
    fixture.detectChanges();
    return texts('tbody app-member-link');
  };

  function show(items: MemberSummary[]): void {
    TestBed.inject(HttpTestingController).expectOne('/api/members').flush({ items });
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(I18nService).language.set('en');
    fixture = TestBed.createComponent(MemberListComponent);
    page = fixture.nativeElement;
    fixture.detectChanges();
    table().cardsChoice.set(false);
  });

  it('shows each membership and an edit link', () => {
    show([
      member(1, 'Active', 0, true),
      member(2, 'Upcoming', 30, false),
      member(3, 'Expired', -1, false),
      member(4, 'New', null, false),
    ]);
    expect(texts('tbody td:nth-child(4)')).toEqual(['Active', 'Upcoming', 'Expired', 'None']);
    const link = page.querySelector('tbody .row-actions a')!;
    expect(link.getAttribute('href')).toBe('/members/1/edit');
    expect(link.getAttribute('aria-label')).toBe('Edit Active');

    table().setFilter('membership', 'expired');
    fixture.detectChanges();
    expect(texts('tbody app-member-link')).toEqual(['Expired']);
  });

  it('finds names without accents or hamza', () => {
    show([member(1, 'أحمد', null, false), member(2, 'José', null, false)]);
    expect(search('احمد')).toEqual(['أحمد']);
    expect(search('JOSE')).toEqual(['José']);
    expect(search('000 002')).toEqual(['José']);
  });

  it('invites to add the first member', () => {
    show([]);
    expect(page.querySelector('app-empty-state')).not.toBeNull();
    expect(page.querySelector('app-data-table')).toBeNull();
  });
});
