import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { switchMap, tap } from 'rxjs';

export interface Me {
  username: string;
  role: 'admin' | 'cashier' | 'waiter' | 'kitchen';
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);

  get token() {
    return localStorage.getItem('token');
  }

  login(username: string, password: string) {
    return this.http.post<{ access: string }>('/api/token/', { username, password }).pipe(
      tap((res) => localStorage.setItem('token', res.access)),
      switchMap(() => this.me()),
    );
  }

  get role() {
    return localStorage.getItem('role') as Me['role'] | null;
  }

  me() {
    return this.http.get<Me>('/api/me/').pipe(tap((user) => localStorage.setItem('role', user.role)));
  }

  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
  }
}