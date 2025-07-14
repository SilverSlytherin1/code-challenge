import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface User {
  id: string;
  username: string;
  email: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly _isLoggedIn$ = new BehaviorSubject<boolean>(false);
  private readonly _currentUser$ = new BehaviorSubject<User | null>(null);

  // Public observables
  public readonly isLoggedIn$: Observable<boolean> = this._isLoggedIn$.asObservable();
  public readonly currentUser$: Observable<User | null> = this._currentUser$.asObservable();

  constructor() {
    // Check if user was previously logged in (localStorage)
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
      const user = JSON.parse(savedUser);
      this._currentUser$.next(user);
      this._isLoggedIn$.next(true);
    }
  }

  // Fake login method
  login(username: string, password: string): Observable<boolean> {
    return new Observable(observer => {
      // Simulate API call delay
      setTimeout(() => {
        if (username && password) {
          const fakeUser: User = {
            id: '1',
            username: username,
            email: `${username}@example.com`
          };
          
          this._currentUser$.next(fakeUser);
          this._isLoggedIn$.next(true);
          
          // Save to localStorage
          localStorage.setItem('currentUser', JSON.stringify(fakeUser));

          observer.next(true);          
        } else {
          observer.next(false);
        }
        observer.complete();
      }, 1000);
    });
  }

  // Logout method
  logout(): void {
    this._currentUser$.next(null);
    this._isLoggedIn$.next(false);
    localStorage.removeItem('currentUser');
  }

  // Get current login status (synchronous)
  get isLoggedIn(): boolean {
    return this._isLoggedIn$.value;
  }

  // Get current user (synchronous)
  get currentUser(): User | null {
    return this._currentUser$.value;
  }
}
