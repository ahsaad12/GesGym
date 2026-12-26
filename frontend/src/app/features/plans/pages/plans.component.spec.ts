import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { I18nService } from '@core/i18n/i18n.service';
import { Plan } from '../plans.types';
import { DataTableComponent } from '@shared/data-table/data-table.component';
import { PlansComponent } from './plans.component';

describe('PlansComponent', () => {
  let fixture: ComponentFixture<PlansComponent>;
  let page: HTMLElement;

  const month: Plan = {
    id: 1,
    name: 'Monthly',
    price: 30,
    currency: 'USD',
    duration_count: 1,
    duration_unit: 'month',
    class_count: null,
    is_active: true,
  };
  const items: Plan[] = [
    month,
    { ...month, id: 2, name: 'Trial', price: 0, duration_count: 7, duration_unit: 'day' },
    { ...month, id: 3, name: 'Old', price: 900000, currency: 'LBP', duration_count: 40, duration_unit: 'day', is_active: false },
  ];

  const table = () =>
    fixture.debugElement.query(By.directive(DataTableComponent))
      .componentInstance as DataTableComponent<Plan>;
  const column = (index: number) =>
    [...page.querySelectorAll(`tbody td:nth-child(${index})`)].map((cell) =>
      cell.textContent!.replace(/[\u2066-\u2069]/g, '').trim(),
    );

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(I18nService).language.set('en');
    fixture = TestBed.createComponent(PlansComponent);
    page = fixture.nativeElement;
    document.body.append(page);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/plans').flush({ data: items });
    fixture.detectChanges();
    table().cardsChoice.set(false);
    fixture.detectChanges();
  });

  it('shows prices per currency, also free plans, and sorts by real length', () => {
    expect(column(4)).toEqual(['30.00\u00a0USD', '0.00\u00a0USD', '']);
    expect(column(5)).toEqual(['', '', '900,000\u00a0LBP']);
    table().sortBy('duration');
    fixture.detectChanges();
    expect(column(1)).toEqual(['Trial', 'Monthly', 'Old']);
  });

  it('filters by for sale and puts a plan in the form', () => {
    table().setFilter('for_sale', 'no');
    fixture.detectChanges();
    expect(column(1)).toEqual(['Old']);
    page.querySelector<HTMLButtonElement>('tbody button.secondary')!.click();
    fixture.detectChanges();
    const name = page.querySelector<HTMLInputElement>('#plan-name')!;
    expect(name.value).toBe('Old');
    expect(document.activeElement).toBe(name);
  });

  it('deletes only after asking', () => {
    const ask = spyOn(window, 'confirm').and.returnValue(false);
    const remove = page.querySelector<HTMLButtonElement>('tbody button.danger')!;
    const http = TestBed.inject(HttpTestingController);
    remove.click();
    http.expectNone('/api/plans/1');
    ask.and.returnValue(true);
    remove.click();
    http.expectOne({ method: 'DELETE', url: '/api/plans/1' }).flush(null);
    fixture.detectChanges();
    http.expectOne('/api/plans').flush({ data: items.slice(1) });
    fixture.detectChanges();
    expect(column(1)).toEqual(['Trial', 'Old']);
  });

  it('shows the messages of the server on the matching fields', () => {
    const http = TestBed.inject(HttpTestingController);
    fixture.componentInstance.edit(month);
    fixture.detectChanges();
    page.querySelector<HTMLButtonElement>('form [type=submit]')!.click();
    http
      .expectOne({ method: 'PUT', url: '/api/plans/1' })
      .flush(
        { message: 'x', errors: { price: ['Too many decimals.'] } },
        { status: 422, statusText: 'Unprocessable' },
      );
    fixture.detectChanges();
    const errors = () => [...page.querySelectorAll('.error')].map((e) => e.textContent!.trim());
    expect(errors()).toEqual(['Too many decimals.']);
    expect(page.querySelector('#plan-price')!.closest('label')!.querySelector('.error')).not.toBeNull();

    fixture.componentInstance.form.controls.price.setValue(5);
    fixture.detectChanges();
    expect(errors()).toEqual([]);
  });
});
