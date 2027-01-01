import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, switchMap, timer } from 'rxjs';

interface KitchenItem {
  id: number;
  order: number;
  table: string | null;
  name: string;
  quantity: number;
  note: string;
  status: 'pending' | 'preparing' | 'ready';
  created_at: string;
}

@Component({
  selector: 'app-kitchen',
  template: `
    <div class="page-header">
      <div>
        <h2 class="page-title">Kitchen Display</h2>
        <p class="page-subtitle">Live incoming orders · auto-refreshes every 3 seconds</p>
      </div>
      <span class="badge badge-primary num">{{ tickets().length }} active {{ tickets().length === 1 ? 'ticket' : 'tickets' }}</span>
    </div>

    @if (offline()) {
      <div class="alert alert-error" role="alert">Cannot reach the server. Retrying…</div>
    }
    @if (message()) {
      <div class="alert alert-error" role="alert">{{ message() }}</div>
    }

    @if (tickets().length) {
      <div class="kds-board">
        @for (ticket of tickets(); track ticket.order) {
          <section class="ticket-card">
            <div class="ticket-header">
              <h3>{{ ticket.table ? 'Table ' + ticket.table : 'Takeaway' }}</h3>
              <span class="badge badge-muted num">#{{ ticket.order }}</span>
            </div>

            @for (i of ticket.items; track i.id) {
              <div class="ticket-item" [class.preparing]="i.status === 'preparing'">
                <div class="ticket-item-top">
                  <div class="ticket-item-name">
                    <span class="num">{{ i.quantity }} ×</span> {{ i.name }}
                  </div>
                  @if (i.status === 'preparing') {
                    <span class="badge badge-warning">Preparing</span>
                  } @else {
                    <span class="badge badge-muted">Pending</span>
                  }
                </div>

                @if (i.note) {
                  <div class="ticket-note">Note: {{ i.note }}</div>
                }

                <div class="ticket-item-footer">
                  <span class="ticket-time num">Ordered {{ time(i.created_at) }}</span>
                  @if (i.status === 'pending') {
                    <button class="primary sm" (click)="setStatus(i.id, 'preparing')">Start cooking</button>
                  } @else {
                    <button class="success sm" (click)="setStatus(i.id, 'ready')">Mark ready</button>
                  }
                </div>
              </div>
            }
          </section>
        }
      </div>
    } @else {
      <div class="empty-state">
        <strong>All caught up</strong>
        There are no pending kitchen orders right now.
      </div>
    }
  `,
})
export class Kitchen {
  private http = inject(HttpClient);

  items = signal<KitchenItem[]>([]);
  offline = signal(false);
  message = signal('');

  // Group the items into one card per order
  tickets = computed(() => {
    const groups = new Map<number, { order: number; table: string | null; items: KitchenItem[] }>();
    for (const item of this.items()) {
      if (item.status === 'ready') continue;
      let group = groups.get(item.order);
      if (!group) {
        group = { order: item.order, table: item.table, items: [] };
        groups.set(item.order, group);
      }
      group.items.push(item);
    }
    return [...groups.values()];
  });

  constructor() {
    timer(0, 3000)
      .pipe(
        switchMap(() =>
          this.http.get<KitchenItem[]>('/api/order-items/').pipe(
            catchError(() => {
              this.offline.set(true);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((items) => {
        this.offline.set(false);
        this.items.set(items);
      });
  }

  time(value: string) {
    return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  setStatus(id: number, status: KitchenItem['status']) {
    this.message.set('');
    this.http.post<KitchenItem>(`/api/order-items/${id}/status/`, { status }).subscribe({
      next: (updated) => this.items.update((all) => all.map((i) => (i.id === id ? updated : i))),
      error: () => this.message.set('Could not update. Try again.'),
    });
  }
}
