import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { BrandStore } from './brand.store';

describe('BrandStore', () => {
  function load() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const store = TestBed.inject(BrandStore);
    const loaded = jasmine.createSpy();
    store.load().subscribe(loaded);
    return {
      store,
      loaded,
      request: TestBed.inject(HttpTestingController).expectOne('/api/settings'),
    };
  }

  it('takes the name and logo from the API', () => {
    const { store, request } = load();
    request.flush({ data: { name: 'Iron House', logo_url: '/logo' } });
    expect([store.name(), store.logo()]).toEqual(['Iron House', '/logo']);
  });

  it('lets the app start with its own name when the API fails', () => {
    const { store, loaded, request } = load();
    request.flush('', { status: 500, statusText: '' });
    expect(loaded).toHaveBeenCalled();
    expect([store.name(), store.logo()]).toEqual(['GesGym', null]);
  });
});
