import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { I18nService } from '@core/i18n/i18n.service';
import { LogoCopyService } from './logo-copy.service';
import { WhatsAppLinkComponent } from './whatsapp-link.component';

describe('WhatsAppLinkComponent', () => {
  function setup(hasLogo: boolean, copied = true) {
    const steps: string[] = [];
    const copy = async () => {
      steps.push('copy');
      return copied;
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: LogoCopyService, useValue: { available: signal(hasLogo).asReadonly(), copy } },
      ],
    });
    spyOn(window, 'open').and.callFake((url) => {
      steps.push(String(url));
      return null;
    });
    TestBed.inject(I18nService).language.set('en');
    const fixture = TestBed.createComponent(WhatsAppLinkComponent);
    fixture.componentRef.setInput('phone', '03 123 456');
    fixture.componentRef.setInput('text', 'Hi');
    fixture.componentRef.setInput('label', 'Remind');
    fixture.detectChanges();
    return { fixture, steps, page: fixture.nativeElement as HTMLElement };
  }

  it('copies the logo before it opens WhatsApp', async () => {
    const { fixture, steps, page } = setup(true);
    page.querySelector('a')!.click();
    await fixture.whenStable();
    expect(steps).toEqual(['copy', 'https://wa.me/9613123456?text=Hi']);
    expect(page.querySelector('[role=alert]')).toBeNull();
  });

  it('opens WhatsApp and says so when the logo cannot be copied', async () => {
    const { fixture, steps, page } = setup(true, false);
    page.querySelector('a')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(steps.length).toBe(2);
    expect(page.querySelector('[role=alert]')?.textContent).toContain('could not be copied');
  });

  it('is a normal link without a logo', () => {
    const { steps, page } = setup(false);
    let handled = true;
    page.addEventListener('click', (event) => {
      handled = event.defaultPrevented;
      event.preventDefault();
    });
    page.querySelector('a')!.click();
    expect(handled).toBeFalse();
    expect(steps).toEqual([]);
  });
});
