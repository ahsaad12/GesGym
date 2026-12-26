import { TestBed } from '@angular/core/testing';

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
