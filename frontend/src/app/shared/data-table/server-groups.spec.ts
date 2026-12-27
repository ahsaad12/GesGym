import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { Page, Params } from '../api/api.types';
import { ServerGroups } from './server-groups';
import { TableState } from './table-state';

describe('ServerGroups', () => {
  it('refreshes on return, and keeps open groups with all their records', () => {
    let count = 30;
    const pages: unknown[] = [];
    const source = {
      groups: () => of({ data: [{ value: 'cash', count, totals: {} }] }),
      list: (params: Params) => {
        pages.push(params['page']);
        const start = (Number(params['page']) - 1) * 20;
        const data = Array.from({ length: Math.min(20, count - start) }, (_, i) => start + i);
        return of({ data, meta: { total: count } } as Page<number>);
      },
    };
    const state = TestBed.runInInjectionContext(() => new TableState());
    state.grouping.set(['method']);
    const groups = TestBed.runInInjectionContext(() => new ServerGroups<number>(state, source));
    TestBed.tick();
    groups.toggle(['cash']);
    groups.loadMore(['cash']);
    expect(groups.records().length).toBe(30);

    count = 31;
    pages.length = 0;
    document.dispatchEvent(new Event('visibilitychange'));
    expect(pages).toEqual([1, 2]);
    expect(groups.records().length).toBe(31);
    expect(groups.lines()[0]).toEqual(jasmine.objectContaining({ kind: 'group', open: true }));
  });
});
