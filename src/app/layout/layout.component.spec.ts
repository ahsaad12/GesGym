import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { AuthService } from '../core/services/auth.service';
import { LayoutComponent } from './layout.component';

describe('LayoutComponent', () => {
  it('shows the user and returns to login after signing out', () => {
    const user = signal({ id: 1, name: 'Admin', email: 'admin@example.com' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user, logout: () => of(null) } },
      ],
    });
    const navigate = spyOn(TestBed.inject(Router), 'navigate');
    const fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Admin');

    fixture.nativeElement.querySelector('header > button').click();
    expect(navigate).toHaveBeenCalledOnceWith(['/login']);
  });
});
