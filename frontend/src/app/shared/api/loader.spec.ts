import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { LoaderOptions, loader } from './loader';

describe('loader', () => {
  const comeBack = () => {
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
  };

  function open(options?: LoaderOptions) {
    const requests: Subject<string>[] = [];
    const day = signal('monday');
    const load = () => {
      const request = new Subject<string>();
      requests.push(request);
      return request;
    };
    const list = TestBed.runInInjectionContext(() => loader(day, load, options));
    TestBed.tick();
    return { requests, day, list };
  }

  it('refreshes once on return, and shows the old answer meanwhile', () => {
    const { requests, list } = open({ refreshOnReturn: true });
    requests[0].next('old');
    comeBack();
    expect(requests.length).toBe(2);
    expect(list.isLoading()).toBeFalse();
    expect(list.data()).toBe('old');
    requests[1].next('new');
    expect(list.data()).toBe('new');
  });

  it('says when a refresh fails, and drops it when something else is asked for', () => {
    const failing = open({ refreshOnReturn: true });
    failing.requests[0].next('old');
    comeBack();
    failing.requests[1].error('offline');
    expect(failing.list.error()).toBe('offline');

    const { requests, day, list } = open({ refreshOnReturn: true });
    requests[0].next('monday');
    comeBack();
    day.set('tuesday');
    TestBed.tick();
    expect(requests[1].observed).toBeFalse();
    expect(list.isLoading()).toBeTrue();
    requests[2].next('tuesday');
    expect(list.data()).toBe('tuesday');
  });

  it('loads only once without the option', () => {
    const { requests } = open();
    requests[0].next('old');
    comeBack();
    expect(requests.length).toBe(1);
  });
});
