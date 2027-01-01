import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AuthService } from './auth.service';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  template: `
    <div class="home-hero page-header">
      <div>
        @if (me(); as user) {
          <h2 class="page-title">Welcome back, {{ user.username }}</h2>
          <p class="page-subtitle">Signed in as <span class="badge badge-primary">{{ user.role }}</span></p>
        } @else {
          <h2 class="page-title">Dashboard</h2>
          <p class="page-subtitle">Choose a station to get started</p>
        }
      </div>
    </div>

    <div class="home-grid">
      <a class="home-card" routerLink="/waiter">
        <div class="home-card-icon" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
            <rect x="8" y="2" width="8" height="4" rx="1"/>
            <path d="M9 12h6"/><path d="M9 16h4"/>
          </svg>
        </div>
        <div>
          <h3>Waiter Screen</h3>
          <p>Select tables, take orders, and serve ready dishes.</p>
        </div>
      </a>

      <a class="home-card" routerLink="/kitchen">
        <div class="home-card-icon amber" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>
          </svg>
        </div>
        <div>
          <h3>Kitchen Display</h3>
          <p>Track incoming tickets and update dish preparation.</p>
        </div>
      </a>

      <a class="home-card" routerLink="/billing">
        <div class="home-card-icon green" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/>
            <path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/>
          </svg>
        </div>
        <div>
          <h3>Billing & Payments</h3>
          <p>Generate GST invoices, split payments, and print receipts.</p>
        </div>
      </a>

      <a class="home-card" routerLink="/reports">
        <div class="home-card-icon slate" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 3v18h18"/><path d="M7 16v-5"/><path d="M12 16V8"/><path d="M17 16v-3"/>
          </svg>
        </div>
        <div>
          <h3>Daily Reports</h3>
          <p>Review daily revenue, tax breakdown, and top sellers.</p>
        </div>
      </a>
    </div>
  `,
})
export class Home {
  private auth = inject(AuthService);

  me = toSignal(this.auth.me());
}
