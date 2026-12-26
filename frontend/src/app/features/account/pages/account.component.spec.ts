import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { I18nService } from '@core/i18n/i18n.service';
import { AccountComponent } from './account.component';

describe('AccountComponent', () => {
  let fixture: ComponentFixture<AccountComponent>;
  let http: HttpTestingController;

  function submit(current: string, password: string, repeat: string): string[] {
    fixture.componentInstance.form.setValue({ current_password: current, new_password: password, repeat });
    fixture.nativeElement.querySelector('[type=submit]').click();
    fixture.detectChanges();
    return errors();
  }

  function errors(): string[] {
    const found: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll('.error');
    return [...found].map((element) => element.textContent!.trim());
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(I18nService).language.set('en');
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AccountComponent);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('explains what is wrong before calling the API', () => {
    expect(submit('', 'short', 'other')).toEqual([
      'Enter your password.',
      'Use at least 8 characters.',
      'The two passwords are not the same.',
    ]);
    expect(submit('old secret', 'س'.repeat(37), 'س'.repeat(37))).toEqual([
      'This password is too long.',
    ]);
  });

  it('changes the password and empties the form', () => {
    expect(submit('old secret', 'new secret', 'new secret')).toEqual([]);
    const request = http.expectOne('/api/user/password');
    expect(request.request.body).toEqual({
      current_password: 'old secret',
      new_password: 'new secret',
    });
    request.flush({ data: { id: 1 } });
    fixture.detectChanges();
    expect(fixture.componentInstance.form.getRawValue()).toEqual({ current_password: '', new_password: '', repeat: '' });
    expect(errors()).toEqual([]);
  });

  it('says when the current password is wrong', () => {
    submit('wrong', 'new secret', 'new secret');
    http
      .expectOne('/api/user/password')
      .flush(
        { message: 'x', errors: { current_password: ['Your current password is incorrect.'] } },
        { status: 422, statusText: 'Unprocessable' },
      );
    fixture.detectChanges();
    expect(errors()).toEqual(['Your current password is incorrect.']);
  });
});
