import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { I18nService } from '../../core/i18n/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let auth: jasmine.SpyObj<AuthService>;
  let router: jasmine.SpyObj<Router>;

  function submit(email: string, password: string): void {
    fixture.componentInstance.form.setValue({ email, password });
    fixture.nativeElement.querySelector('[type=submit]').click();
    fixture.detectChanges();
  }

  beforeEach(() => {
    auth = jasmine.createSpyObj('AuthService', ['login']);
    router = jasmine.createSpyObj('Router', ['navigate']);
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
      ],
    });
    fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
  });

  it('opens the app after signing in', () => {
    auth.login.and.returnValue(of(undefined));
    submit('admin@example.com', 'secret');
    expect(router.navigate).toHaveBeenCalledOnceWith(['/']);
  });

  it('does not call the API with invalid input', () => {
    submit('not-an-email', '');
    expect(auth.login).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelectorAll('.error').length).toBe(2);
  });

  it('shows the message sent by the API and allows a retry', () => {
    const error = { error: { code: 'invalid_credentials' } };
    auth.login.and.returnValue(throwError(() => new HttpErrorResponse({ status: 401, error })));
    submit('admin@example.com', 'wrong');
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent.trim()).toBe(
      TestBed.inject(I18nService).texts().errors.invalid_credentials(),
    );
    expect(fixture.nativeElement.querySelector('[type=submit]').disabled).toBeFalse();
  });
});
