import { TestBed } from '@angular/core/testing';

import { CheerComponent } from './cheer.component';
import { CheerService } from './cheer.service';

describe('CheerService', () => {
  beforeEach(() => jasmine.clock().install());
  afterEach(() => jasmine.clock().uninstall());

  it('shows a message and hides it again', () => {
    TestBed.createComponent(CheerComponent);
    const cheer = TestBed.inject(CheerService);
    cheer.show('payment');
    jasmine.clock().tick(2000);
    cheer.show('member'); // restarts the timer
    jasmine.clock().tick(2000);
    expect(cheer.current()).toBe('member');
    jasmine.clock().tick(2000);
    expect(cheer.current()).toBeNull();
  });
});
