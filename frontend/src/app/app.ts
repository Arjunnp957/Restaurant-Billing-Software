import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (auth.token) {
      <header class="topbar no-print">
        <div class="topbar-inner">
          <a class="brand" routerLink="/">
            <span class="brand-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/>
                <path d="M7 2v20"/>
                <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>
              </svg>
            </span>
            <span class="brand-text">Restaurant Billing</span>
          </a>

          <nav class="topbar-nav" aria-label="Primary">
            @if (canAccess('admin')) {
              <a class="nav-link" routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Home</a>
            }
            @if (canAccess('waiter', 'cashier', 'admin')) {
              <a class="nav-link" routerLink="/waiter" routerLinkActive="active">Waiter</a>
            }
            @if (canAccess('kitchen', 'admin')) {
              <a class="nav-link" routerLink="/kitchen" routerLinkActive="active">Kitchen</a>
            }
            @if (canAccess('cashier', 'admin')) {
              <a class="nav-link" routerLink="/billing" routerLinkActive="active">Billing</a>
              <a class="nav-link" routerLink="/reports" routerLinkActive="active">Reports</a>
            }
          </nav>

          <div class="topbar-actions">
            @if (auth.role) {
              <span class="role-chip">{{ auth.role }}</span>
            }
            <button class="sm ghost" (click)="logout()">Log out</button>
          </div>
        </div>
      </header>
    }
    <router-outlet />
  `,
})
export class App {
  auth = inject(AuthService);
  private router = inject(Router);

  canAccess(...roles: string[]) {
    return !!this.auth.role && roles.includes(this.auth.role);
  }

  logout() {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
