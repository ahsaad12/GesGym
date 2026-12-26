import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { MemberFormComponent } from './member-form.component';

describe('MemberFormComponent', () => {
  function open(id?: string) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(MemberFormComponent);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const http = TestBed.inject(HttpTestingController);
    const submit = () => {
      page.querySelector<HTMLButtonElement>('[type=submit]')!.click();
      fixture.detectChanges();
    };
    return { fixture, page, http, submit };
  }

  it('shows the messages of the server until the field changes', () => {
    const { fixture, page, http, submit } = open();
    submit();
    expect(page.querySelectorAll('.error').length).toBe(2);
    http.expectNone('/api/members');

    fixture.componentInstance.form.patchValue({ name: 'Sara', phone: '1', email: 'a@b' });
    submit();
    http
      .expectOne({ method: 'POST', url: '/api/members' })
      .flush(
        { message: 'x', errors: { email: ['This email does not work.'] } },
        { status: 422, statusText: 'Unprocessable' },
      );
    fixture.detectChanges();
    expect([...page.querySelectorAll('.error')].map((e) => e.textContent!.trim())).toEqual([
      'This email does not work.',
    ]);
    fixture.componentInstance.form.patchValue({ email: '' });
    fixture.detectChanges();
    expect(page.querySelector('.error')).toBeNull();
  });

  it('fills in and saves an existing member', () => {
    const { fixture, page, http, submit } = open('7');
    expect(page.querySelector('form')).toBeNull();
    const data = { id: 7, name: 'Sara', phone: '1', email: null, birth_date: null, notes: null };
    http.expectOne('/api/members/7').flush({ data, payments: [], last_exchange_rate: null });
    fixture.detectChanges();
    expect(page.querySelector<HTMLInputElement>('#name')!.value).toBe('Sara');

    const navigate = spyOn(TestBed.inject(Router), 'navigate');
    submit();
    http.expectOne({ method: 'PUT', url: '/api/members/7' }).flush({ data });
    expect(navigate).toHaveBeenCalledOnceWith(['/members', 7]);
  });
});
