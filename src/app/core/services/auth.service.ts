import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { delay, tap } from 'rxjs/operators';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  login(email: string, password: string): Observable<boolean> {
    // You'd typically post to an API here
    return of(email === 'admin@test.com' && password === '1234').pipe(
      delay(1000), // simulate API delay
      tap(isAuth => {
        if (isAuth) localStorage.setItem('token', 'FAKE_TOKEN');
      })
    );
  }

  logout() {
    localStorage.removeItem('token');
  }

  isAuthenticated(): boolean {
    return !!localStorage.getItem('token');
  }
}
