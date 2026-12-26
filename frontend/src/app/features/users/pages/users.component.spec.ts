import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';

import { AuthStore } from '@core/auth/auth.store';
import { I18nService } from '@core/i18n/i18n.service';
import { DataTableComponent } from '@shared/data-table/data-table.component';
import { User } from '../users.types';
import { UserFormComponent } from './user-form.component';
import { UserListComponent } from './user-list.component';

const user = (values: Partial<User>): User => ({
  id: 5,
  name: 'Karim',
  email: 'karim@example.com',
  role: 'coach',
  member_id: null,
  is_active: true,
  must_change_password: false,
  ...values,
});

describe('users', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    jasmine.clock().install().mockDate(new Date());
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(I18nService).language.set('en');
    TestBed.inject(AuthStore).userChanged(user({ id: 1, name: 'Me', role: 'admin' }));
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
    http.verify();
  });

  it('lists who can sign in, and filters by role', () => {
    const fixture = TestBed.createComponent(UserListComponent);
    fixture.detectChanges();
    const table = fixture.debugElement.query(By.directive(DataTableComponent)).componentInstance;
    table.cardsChoice.set(false);
    const answer = (data: User[]) => {
      const waiting = http.expectOne(({ url }) => url === '/api/users');
      waiting.flush({ data, meta: { total: data.length } });
      fixture.detectChanges();
      return waiting.request.params;
    };
    answer([
      user({}),
      user({ id: 6, is_active: false }),
      user({ id: 7, must_change_password: true }),
    ]);
    const cells: HTMLElement[] = [
      ...fixture.nativeElement.querySelectorAll('tbody td:nth-child(4)'),
    ];
    expect(cells.map((cell) => cell.textContent!.trim())).toEqual([
      'Can sign in',
      'Blocked',
      'Has not chosen a password yet',
    ]);
    table.setFilter('role', 'client');
    fixture.detectChanges();
    expect(answer([]).get('role')).toBe('client');
  });

  describe('form', () => {
    let fixture: ComponentFixture<UserFormComponent>;
    const members = [
      { id: 7, name: 'Sara', phone: '1', email: 'sara@example.com' },
      { id: 8, name: 'Omar', phone: '2', email: null },
    ];
    const find = (selector: string) => fixture.nativeElement.querySelector(selector);

    function open(inputs: Record<string, string>): void {
      fixture = TestBed.createComponent(UserFormComponent);
      for (const [name, value] of Object.entries(inputs))
        fixture.componentRef.setInput(name, value);
      fixture.detectChanges();
    }

    function save(): void {
      find('[type=submit]').click();
      fixture.detectChanges();
    }

    it('adds a coach with a suggested password', () => {
      open({});
      const { form } = fixture.componentInstance;
      form.patchValue({ name: 'Karim', email: 'karim@example.com' });
      const password = form.value.password!;
      expect(password.length).toBe(14);
      const navigate = spyOn(TestBed.inject(Router), 'navigate');
      save();
      const { request } = http.expectOne('/api/users');
      expect(request.body).toEqual({
        role: 'coach',
        name: 'Karim',
        email: 'karim@example.com',
        is_active: true,
        password,
      });
      expect(navigate).not.toHaveBeenCalled();
    });

    it('adds a client for a member, whose email it suggests', () => {
      open({});
      const { form, store } = fixture.componentInstance;
      form.controls.role.setValue('client');
      fixture.detectChanges();
      http.expectOne((r) => r.params.get('without_login') === '1').flush({ data: members });
      fixture.detectChanges();
      save();
      http.expectNone('/api/users');
      expect(find('form').textContent).toContain('Choose a member');

      find('#member').value = '7';
      find('#member').dispatchEvent(new Event('change'));
      expect(form.value.email).toBe('sara@example.com');
      find('#member').value = '8';
      find('#member').dispatchEvent(new Event('change'));
      expect(form.value.email).toBe('');

      store.memberSearch.set('sar');
      fixture.detectChanges();
      jasmine.clock().tick(300);
      fixture.detectChanges();
      http.expectOne((r) => r.params.get('search') === 'sar').flush({ data: [members[0]] });
      fixture.detectChanges();
      save();
      const { request } = http.expectOne('/api/users');
      expect(request.body.member_id).toBe(7);
      expect(request.body.name).toBeUndefined();
      expect(request.body.email).toBe('sara@example.com');
    });

    it('starts from a member who needs a login', () => {
      open({ member: '7' });
      http.expectOne('/api/members/7').flush({ data: members[0] });
      fixture.detectChanges();
      expect(fixture.componentInstance.form.value.member_id).toBe(7);
      expect(find('#find')).toBeNull();
    });

    it('edits a coach and keeps the password when none is typed', () => {
      open({ id: '5' });
      expect(find('form')).toBeNull();
      http.expectOne('/api/users/5').flush({ data: user({}) });
      fixture.detectChanges();
      expect([...find('#role').options].map((option: HTMLOptionElement) => option.text)).toEqual([
        'Admin',
        'Coach',
      ]);
      find('#access').click();
      save();
      const { request } = http.expectOne('/api/users/5');
      expect(request.method).toBe('PUT');
      expect(request.body).toEqual({
        role: 'coach',
        name: 'Karim',
        email: 'karim@example.com',
        is_active: false,
      });
    });

    it('does not let admins block, demote or delete themselves', () => {
      open({ id: '1' });
      http.expectOne('/api/users/1').flush({ data: user({ id: 1, name: 'Me', role: 'admin' }) });
      fixture.detectChanges();
      expect(find('#role').options.length).toBe(1);
      expect(find('#access, #password, .danger')).toBeNull();
      fixture.componentInstance.form.patchValue({ name: 'New me' });
      save();
      const request = http.expectOne('/api/users/1');
      expect(request.request.body.is_active).toBeTrue();
      request.flush({ data: user({ id: 1, name: 'New me', role: 'admin' }) });
      expect(TestBed.inject(AuthStore).user()?.name).toBe('New me');
    });
  });
});
