import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { BrandStore } from '@core/brand/brand.store';
import { I18nService } from '@core/i18n/i18n.service';
import { SettingsComponent } from './settings.component';

describe('SettingsComponent', () => {
  function open() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(I18nService).language.set('en');
    const brand = TestBed.inject(BrandStore);
    brand.changed({ name: 'Iron House', logo_url: '/api/settings/logo?v=1' });
    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const choose = (file: File) => {
      const files = new DataTransfer();
      files.items.add(file);
      const picker = page.querySelector<HTMLInputElement>('#logo')!;
      picker.files = files.files;
      picker.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    const save = () => {
      page.querySelector<HTMLButtonElement>('[type=submit]')!.click();
      fixture.detectChanges();
    };
    const image = () => page.querySelector<HTMLImageElement>('app-brand img')?.getAttribute('src');
    return {
      fixture,
      page,
      brand,
      choose,
      save,
      image,
      http: TestBed.inject(HttpTestingController),
    };
  }

  it('previews and saves a new name and logo, which the app then shows', () => {
    const { fixture, page, brand, choose, save, image, http } = open();
    const name = page.querySelector<HTMLInputElement>('#gym-name')!;
    expect(name.value).toBe('Iron House');
    name.value = 'Steel House';
    name.dispatchEvent(new Event('input'));
    choose(new File(['x'], 'logo.png', { type: 'image/png' }));
    expect(page.querySelector('app-brand')?.textContent).toContain('Steel House');
    expect(image()).toMatch(/^blob:/);
    expect(brand.name()).toBe('Iron House');

    save();
    const request = http.expectOne('/api/settings');
    expect(request.request.body.get('name')).toBe('Steel House');
    expect(request.request.body.get('logo').name).toBe('logo.png');
    request.flush({ data: { name: 'Steel House', logo_url: '/api/settings/logo?v=2' } });
    fixture.detectChanges();
    expect(brand.name()).toBe('Steel House');
    expect(image()).toBe('/api/settings/logo?v=2');
  });

  it('removes the logo', () => {
    const { page, save, image, http } = open();
    page.querySelector<HTMLButtonElement>('.danger')!.click();
    save();
    expect(image()).toBeUndefined();
    const { body } = http.expectOne('/api/settings').request;
    expect(body.get('remove_logo')).toBe('1');
    expect(body.has('logo')).toBeFalse();
  });

  it('refuses unusable files, and still saves the name', () => {
    const { page, choose, save, http } = open();
    choose(new File(['x'], 'logo.svg', { type: 'image/svg+xml' }));
    expect(page.textContent).toContain('Choose a PNG, JPG or WebP image of up to 1 MB.');
    save();
    const { request } = http.expectOne('/api/settings');
    expect(request.body.has('logo')).toBeFalse();
  });

  it('shows the errors of the server at the field', () => {
    const { fixture, page, choose, save, http } = open();

    choose(new File(['x'], 'logo.png', { type: 'image/png' }));
    save();
    http
      .expectOne('/api/settings')
      .flush({ message: '', errors: { logo: ['Too wide.'] } }, { status: 422, statusText: '' });
    fixture.detectChanges();
    expect(page.querySelector('app-field-error .error')?.textContent).toBe('Too wide.');
  });
});
