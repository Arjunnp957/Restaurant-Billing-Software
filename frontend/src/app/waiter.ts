import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, forkJoin, switchMap, timer } from 'rxjs';
import { AuthService } from './auth.service';

interface Floor { id: number; name: string; }
interface Table { id: number; floor: number; number: string; seats: number; occupied: boolean; }
interface Category { id: number; name: string; is_active: boolean; }
interface Portion { id: number; name: string; price: string; }
interface MenuItem {
  id: number; category: number; name: string; price: string;
  is_available: boolean; portions: Portion[];
}
interface KitchenItem { id: number; table: string | null; name: string; quantity: number; status: string; }
interface OrderItemDetail {
  id: number; name: string; quantity: number; unit_price: string; note: string; status: string; created_at: string;
}
interface OpenOrder { id: number; order_type?: string; table: number | null; status: string; created_at: string; items: OrderItemDetail[]; }
interface CartLine { key: string; item: MenuItem; portion?: Portion; quantity: number; note: string; }

@Component({
  selector: 'app-waiter',
  template: `
    @if (offline()) {
      <div class="alert alert-error" role="alert">Cannot reach the server. Retrying…</div>
    }
    @if (message()) {
      <div class="alert" [class.alert-success]="message() === 'Order sent'" [class.alert-error]="message() !== 'Order sent'">
        <span>{{ message() }}</span>
        <button class="sm ghost" (click)="message.set('')">Dismiss</button>
      </div>
    }

    @if (!readOnly() && ready().length) {
      <div class="ready-list">
        @for (r of ready(); track r.id) {
          <div class="ready-banner">
            <div class="ready-info">
              <span class="badge badge-success">Ready</span>
              <strong>{{ r.table ? 'Table ' + r.table : 'Takeaway' }}</strong>
              <span>{{ r.quantity }} × {{ r.name }}</span>
            </div>
            <button class="sm success" (click)="serve(r.id)">Mark served</button>
          </div>
        }
      </div>
    }

    @if (selectedTakeawayId() !== null || (readOnly() && table())) {
      <div class="page-header">
        <div>
          <button class="sm ghost" (click)="selectTable(null)" style="padding-left: 0; margin-bottom: 4px;">
            ← Back to tables
          </button>
          <h2 class="page-title">
            {{ selectedTakeawayId() !== null ? 'Takeaway #' + selectedTakeawayId() : 'Table ' + table()?.number }}
          </h2>
          <p class="page-subtitle">Current order items (view only)</p>
        </div>
        <span class="badge badge-muted">View only</span>
      </div>

      @if (selectedOrder(); as order) {
        <section class="card data-card">
          <div class="list-card-header">
            <h3>Order <span class="num">#{{ order.id }}</span></h3>
            <span class="badge badge-primary num">{{ orderItemCount(order) }} items</span>
          </div>

          <table class="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th class="right">Qty</th>
                <th>Status</th>
                <th class="right">Rate</th>
                <th class="right">Amount</th>
              </tr>
            </thead>
            <tbody>
              @for (item of order.items; track item.id) {
                <tr>
                  <td>
                    <strong>{{ item.name }}</strong>
                    @if (item.note) {
                      <div class="ticket-note" style="margin-top: 4px; display: inline-block;">Note: {{ item.note }}</div>
                    }
                  </td>
                  <td class="right num">{{ item.quantity }}</td>
                  <td>
                    <span class="badge" [class]="statusBadge(item.status)">{{ item.status }}</span>
                  </td>
                  <td class="right num">₹{{ item.unit_price }}</td>
                  <td class="right num"><strong>₹{{ orderLineAmount(item) }}</strong></td>
                </tr>
              }
            </tbody>
          </table>

          <div class="cart-footer" style="display: flex; justify-content: space-between; align-items: baseline;">
            <span style="color: var(--text-muted); font-size: 14px;">Total before GST</span>
            <strong class="num" style="font-size: 22px;">₹{{ orderTotal(order) }}</strong>
          </div>
        </section>
      } @else {
        <div class="empty-state">
          <strong>No open order</strong>
          This order is no longer active.
        </div>
      }
    } @else if (table(); as t) {
      <div class="page-header">
        <div>
          <button class="sm ghost" (click)="selectTable(null)" style="padding-left: 0; margin-bottom: 4px;">
            ← Back to tables
          </button>
          <h2 class="page-title">{{ t.id ? 'Table ' + t.number : 'Takeaway Order' }}</h2>
          <p class="page-subtitle">Tap dishes to add them to the order</p>
        </div>
      </div>

      <div class="order-layout">
        <div>
          @for (c of categories(); track c.id) {
            @if (c.is_active && itemsIn(c.id).length) {
              <section class="category-section">
                <h3 class="floor-title">{{ c.name }}</h3>
                <div class="menu-grid">
                  @for (i of itemsIn(c.id); track i.id) {
                    @if (i.portions.length) {
                      <div class="dish-card">
                        <strong>{{ i.name }}</strong>
                        <div class="portion-row">
                          @for (p of i.portions; track p.id) {
                            <button class="portion-btn num" (click)="add(i, p)">
                              {{ p.name }} · ₹{{ p.price }}
                            </button>
                          }
                        </div>
                      </div>
                    } @else {
                      <button class="menu-btn" (click)="add(i)">
                        <span class="dish-name">{{ i.name }}</span>
                        <span class="dish-price num">₹{{ i.price }}</span>
                      </button>
                    }
                  }
                </div>
              </section>
            }
          }
        </div>

        <aside class="cart-panel">
          <div class="cart-header">
            <h3>Order Summary</h3>
            <span class="badge badge-primary num">{{ itemCount() }} items</span>
          </div>

          @if (cart().length) {
            <div class="cart-items">
              @for (line of cart(); track line.key) {
                <div class="cart-line">
                  <div class="cart-line-top">
                    <div>
                      <div class="cart-line-name">{{ line.item.name }}</div>
                      @if (line.portion) {
                        <div class="cart-line-portion">{{ line.portion.name }}</div>
                      }
                    </div>
                    <span class="cart-line-price num">
                      ₹{{ lineTotal(line) }}
                    </span>
                  </div>
                  <div class="cart-line-controls">
                    <div class="stepper">
                      <button (click)="change(line.key, -1)" aria-label="Decrease quantity">−</button>
                      <span class="qty num">{{ line.quantity }}</span>
                      <button (click)="change(line.key, 1)" aria-label="Increase quantity">+</button>
                    </div>
                    <input class="note-input" placeholder="Kitchen note…" maxlength="200" [value]="line.note"
                           (input)="setNote(line.key, $any($event.target).value)" />
                  </div>
                </div>
              }
            </div>
          } @else {
            <p style="color: var(--text-subtle); font-size: 14px; text-align: center; padding: 24px 0; margin: 0;">
              No items added yet.
            </p>
          }

          <div class="cart-footer">
            <div class="cart-total">
              <span>Total before GST</span>
              <strong class="num">₹{{ total() }}</strong>
            </div>
            <button class="primary lg full-width" (click)="send()" [disabled]="!cart().length || sending()">
              {{ sending() ? 'Sending…' : 'Send to kitchen' }}
            </button>
          </div>
        </aside>
      </div>
    } @else {
      <div class="page-header">
        <div>
          <h2 class="page-title">Tables</h2>
          <p class="page-subtitle">
            {{ readOnly() ? 'Click an occupied table to view its order' : 'Select a table or start a takeaway order' }}
          </p>
        </div>
        @if (readOnly()) {
          <span class="badge badge-muted">View only</span>
        } @else {
          <button class="primary" (click)="selectTable({ id: 0, floor: 0, number: '', seats: 0, occupied: false })">
            + New Takeaway
          </button>
        }
      </div>

      @for (f of floors(); track f.id) {
        <section class="floor-section">
          <h3 class="floor-title">{{ f.name }}</h3>
          <div class="table-grid">
            @for (t of tablesOn(f.id); track t.id) {
              @if (readOnly() && !t.occupied) {
                <div class="table-tile readonly">
                  <span class="table-num num">{{ t.number }}</span>
                  <span class="table-seats num">{{ t.seats }} {{ t.seats === 1 ? 'seat' : 'seats' }}</span>
                  <span class="table-status">
                    <span class="dot"></span>
                    Available
                  </span>
                </div>
              } @else {
                <button class="table-tile" [class.occupied]="t.occupied" (click)="selectTable(t)">
                  <span class="table-num num">{{ t.number }}</span>
                  <span class="table-seats num">{{ t.seats }} {{ t.seats === 1 ? 'seat' : 'seats' }}</span>
                  <span class="table-status">
                    <span class="dot"></span>
                    {{ t.occupied ? 'Occupied' : 'Available' }}
                  </span>
                </button>
              }
            }
          </div>
        </section>
      } @empty {
        <div class="empty-state">
          <strong>No tables configured</strong>
          Add floors and tables in the backend to start taking dine-in orders.
        </div>
      }

      @if (takeawayOrders().length) {
        <section class="floor-section">
          <h3 class="floor-title">Takeaway</h3>
          <div class="table-grid">
            @for (o of takeawayOrders(); track o.id) {
              <button class="table-tile occupied" (click)="selectTakeaway(o)">
                <span class="table-num num">#{{ o.id }}</span>
                <span class="table-status">
                  <span class="dot"></span>
                  Takeaway · {{ orderItemCount(o) }}
                </span>
              </button>
            }
          </div>
        </section>
      }
    }
  `,
})
export class Waiter {
  private http = inject(HttpClient);
  private auth = inject(AuthService);

  readOnly = computed(() => this.auth.role === 'admin' || this.auth.role === 'cashier');

  floors = toSignal(this.http.get<Floor[]>('/api/floors/'), { initialValue: [] });
  categories = toSignal(this.http.get<Category[]>('/api/categories/'), { initialValue: [] });
  items = toSignal(this.http.get<MenuItem[]>('/api/menu-items/'), { initialValue: [] });

  tables = signal<Table[]>([]);
  orders = signal<OpenOrder[]>([]);
  ready = signal<KitchenItem[]>([]);
  table = signal<Table | null>(null);
  selectedTakeawayId = signal<number | null>(null);
  cart = signal<CartLine[]>([]);
  message = signal('');
  sending = signal(false);
  offline = signal(false);

  takeawayOrders = computed(() =>
    this.orders().filter((o) => o.order_type === 'takeaway' || o.table === null),
  );

  selectedOrder = computed(() => {
    const takeawayId = this.selectedTakeawayId();
    if (takeawayId !== null) {
      return this.orders().find((o) => o.id === takeawayId) ?? null;
    }
    const t = this.table();
    if (!t || !t.id) return null;
    return this.orders().find((o) => o.table === t.id) ?? null;
  });

  itemCount = computed(() => this.cart().reduce((sum, l) => sum + l.quantity, 0));

  total = computed(() =>
    this.cart()
      .reduce((sum, l) => sum + Number((l.portion ?? l.item).price) * l.quantity, 0)
      .toFixed(2),
  );

  constructor() {
    timer(0, 3000)
      .pipe(
        switchMap(() =>
          forkJoin({
            tables: this.http.get<Table[]>('/api/tables/'),
            kitchen: this.http.get<KitchenItem[]>('/api/order-items/'),
            orders: this.http.get<OpenOrder[]>('/api/orders/'),
          }).pipe(
            catchError(() => {
              this.offline.set(true);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ tables, kitchen, orders }) => {
        this.offline.set(false);
        this.tables.set(tables);
        this.ready.set(kitchen.filter((k) => k.status === 'ready'));
        this.orders.set(orders);
      });
  }

  tablesOn(floor: number) {
    return this.tables().filter((t) => t.floor === floor);
  }

  itemsIn(category: number) {
    return this.items().filter((i) => i.category === category && i.is_available);
  }

  lineTotal(line: CartLine) {
    return (Number((line.portion ?? line.item).price) * line.quantity).toFixed(2);
  }

  orderLineAmount(item: OrderItemDetail) {
    return (Number(item.unit_price) * item.quantity).toFixed(2);
  }

  orderItemCount(order: OpenOrder) {
    return order.items
      .filter((i) => i.status !== 'cancelled')
      .reduce((sum, i) => sum + i.quantity, 0);
  }

  orderTotal(order: OpenOrder) {
    return order.items
      .filter((i) => i.status !== 'cancelled')
      .reduce((sum, i) => sum + Number(i.unit_price) * i.quantity, 0)
      .toFixed(2);
  }

  statusBadge(status: string) {
    if (status === 'ready' || status === 'served') return 'badge-success';
    if (status === 'preparing') return 'badge-warning';
    return 'badge-muted';
  }

  selectTable(table: Table | null) {
    if (this.readOnly() && table !== null && !table.occupied) return;
    this.selectedTakeawayId.set(null);
    this.table.set(table);
    this.cart.set([]);
    this.message.set('');
  }

  selectTakeaway(order: OpenOrder) {
    this.table.set(null);
    this.selectedTakeawayId.set(order.id);
    this.cart.set([]);
    this.message.set('');
  }

  add(item: MenuItem, portion?: Portion) {
    const key = `${item.id}-${portion?.id ?? 0}`;
    if (this.cart().some((l) => l.key === key)) {
      this.change(key, 1);
    } else {
      this.cart.update((c) => [...c, { key, item, portion, quantity: 1, note: '' }]);
    }
  }

  change(key: string, step: number) {
    this.cart.update((c) =>
      c.map((l) => (l.key === key ? { ...l, quantity: l.quantity + step } : l))
        .filter((l) => l.quantity > 0),
    );
  }

  setNote(key: string, note: string) {
    this.cart.update((c) => c.map((l) => (l.key === key ? { ...l, note } : l)));
  }

  send() {
    this.sending.set(true);
    const t = this.table()!;
    const order = {
      ...(t.id ? { table: t.id } : { order_type: 'takeaway' }),
      items: this.cart().map((l) => ({
        menu_item: l.item.id,
        portion: l.portion?.id,
        quantity: l.quantity,
        note: l.note,
      })),
    };
    this.http.post('/api/orders/', order).subscribe({
      next: () => {
        this.selectTable(null);
        this.message.set('Order sent');
        this.sending.set(false);
      },
      error: () => {
        this.message.set('Order not sent. Check the connection and try again.');
        this.sending.set(false);
      },
    });
  }

  serve(id: number) {
    this.http.post(`/api/order-items/${id}/status/`, { status: 'served' }).subscribe({
      next: () => this.ready.update((r) => r.filter((k) => k.id !== id)),
      error: () => this.message.set('Could not update. Try again.'),
    });
  }
}
