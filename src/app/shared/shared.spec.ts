import { TestBed, fakeAsync, tick } from '@angular/core/testing';

import { CheerComponent } from './cheer.component';
import { CheerService } from './cheer.service';
import { KiloComponent, MAX_PLATES } from './kilo.component';

describe('Kilo', () => {
  it('loads one pair of plates per weight and never more than fit', () => {
    const fixture = TestBed.createComponent(KiloComponent);
    const plates = () => fixture.nativeElement.querySelectorAll('.plate').length;
    for (const [weight, shown] of [
      [0, 0],
      [2, 2],
      [99, MAX_PLATES],
    ]) {
      fixture.componentRef.setInput('plates', weight);
      fixture.detectChanges();
      expect(plates()).toBe(shown);
    }
  });
});

describe('CheerService', () => {
  it('shows a message and hides it again', fakeAsync(() => {
    const fixture = TestBed.createComponent(CheerComponent);
    const cheer = TestBed.inject(CheerService);
    cheer.show('payment');
    tick(2000);
    cheer.show('member'); // restarts the timer
    tick(2000);
    expect(cheer.current()).toBe('member');
    tick(2000);
    expect(cheer.current()).toBeNull();
    fixture.destroy();
  }));
});
