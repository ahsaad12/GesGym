import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { AuthStore } from '@core/auth/auth.store';
import { User } from '@core/auth/auth.types';
import { LayoutComponent } from './layout.component';

describe('LayoutComponent', () => {
  const user = signal<Partial<User> | null>(null);

  function open() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthStore, useValue: { user, logout: () => of(null) } },
      ],
    });
    const fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('returns to login after signing out', () => {
    const fixture = open();
    const navigate = spyOn(TestBed.inject(Router), 'navigate');
    fixture.nativeElement.querySelector('.sign-out').click();
    expect(navigate).toHaveBeenCalledOnceWith(['/login']);
  });

  it('shows who is signed in', () => {
    const fixture = open();
    user.set({ name: 'Rana Khoury', role: 'coach' });
    fixture.detectChanges();
    const shown = fixture.nativeElement.querySelector('.user').textContent;
    expect(shown).toContain('Rana Khoury');
    expect(shown).toContain('Coach');
  });

  it('divides the menu of admins, and keeps short menus without headings', () => {
    const fixture = open();
    const groups = (role: User['role']) => {
      user.set({ role });
      return fixture.componentInstance.parts().map(({ group, links }) => [group, links.length]);
    };
    expect(groups('admin')).toEqual([
      [undefined, 1],
      ['people', 4],
      ['money', 2],
      ['settings', 4],
    ]);
    expect(groups('coach')).toEqual([
      [undefined, 2],
      [undefined, 1],
    ]);
  });

  it('lists only the pages of the role', () => {
    const { componentInstance } = open();
    const paths = (values: Partial<User>) => {
      user.set(values);
      return componentInstance.links().map(({ path }) => path);
    };
    expect(paths({ role: 'coach' })).toEqual(['/members', '/private-classes', '/account']);
    expect(paths({ role: 'client' })).toEqual(['/membership', '/account']);
    expect(paths({ role: 'admin' })).toContain('/users');
    expect(paths({ role: 'admin' })).not.toContain('/membership');
    expect(paths({ role: 'admin', must_change_password: true })).toEqual([
      '/account',
    ]);
  });
});
