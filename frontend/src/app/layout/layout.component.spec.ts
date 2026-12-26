import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { AuthService } from '../core/services/auth.service';
import { LayoutComponent } from './layout.component';

describe('LayoutComponent', () => {
  it('returns to login after signing out', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { logout: () => of(null) } },
      ],
    });
    const navigate = spyOn(TestBed.inject(Router), 'navigate');
    const fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('header > button').click();
    expect(navigate).toHaveBeenCalledOnceWith(['/login']);
  });
});
