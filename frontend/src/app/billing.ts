import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { EMPTY, catchError, forkJoin, switchMap, timer } from 'rxjs';

interface OrderItem { table: string | null; name: string; quantity: number; status: string; }
interface Order { id: number; items: OrderItem[]; }
interface Bill {
  id: number; number: string; table: string | null; status: string; created_at: string;
  restaurant: { name: string; address: string; gstin: string; sac: string };
  items: { name: string; quantity: number; unit_price: string; amount: string }[];
  subtotal: string; cgst: string; sgst: string; round_off: string; total: string;
}
type Method = 'cash' | 'upi' | 'card';

@Component({
  selector: 'app-billing',
  imports: [RouterLink, DatePipe],
  template: `
    <div class="page-header no-print">
      <div>
        <h2 class="page-title">Billing & Payments</h2>
        <p class="page-subtitle">Generate tax invoices, collect split payments, and print receipts</p>
      </div>
      <div style="display: flex; gap: 8px;">
        <a routerLink="/waiter" class="nav-link" style="background: var(--card); border: 1px solid var(--border);">View tables</a>
        <a routerLink="/reports" class="nav-link" style="background: var(--card); border: 1px solid var(--border);">View reports</a>
      </div>
    </div>

    @if (message()) {
      <div class="alert alert-error no-print" role="alert">{{ message() }}</div>
    }

    <div class="billing-layout">
      <div class="billing-lists no-print">
        <section class="card list-card">
          <div class="list-card-header">
            <h3>Open Orders</h3>
            <span class="badge badge-warning num">{{ orders().length }}</span>
          </div>
          @if (orders().length) {
            <div class="billing-item-grid">
              @for (o of orders(); track o.id) {
                <button class="billing-tile" (click)="generate(o)" [disabled]="busy()">
                  <div>
                    <span class="tile-title">{{ label(o.items[0]?.table) }}</span>
                    <span class="tile-sub num">Order #{{ o.id }} · {{ o.items.length }} lines</span>
                  </div>
                  <span class="badge badge-primary">Make bill</span>
                </button>
              }
            </div>
          } @else {
            <p style="color: var(--text-subtle); margin: 0; font-size: 14px;">No open orders waiting to be billed.</p>
          }
        </section>

        <section class="card list-card">
          <div class="list-card-header">
            <h3>Unpaid Bills</h3>
            <span class="badge badge-primary num">{{ unpaid().length }}</span>
          </div>
          @if (unpaid().length) {
            <div class="billing-item-grid">
              @for (b of unpaid(); track b.id) {
                <button class="billing-tile" [class.selected]="bill()?.id === b.id" (click)="select(b)">
                  <div>
                    <span class="tile-title">{{ label(b.table) }}</span>
                    <span class="tile-sub num">{{ b.number }}</span>
                  </div>
                  <span class="tile-amount num">₹{{ b.total }}</span>
                </button>
              }
            </div>
          } @else {
            <p style="color: var(--text-subtle); margin: 0; font-size: 14px;">All bills are settled.</p>
          }
        </section>

        <section class="card list-card">
          <div class="list-card-header" style="flex-wrap: wrap; gap: 10px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <h3>Paid Bills</h3>
              <span class="badge badge-success num">{{ filteredPaid().length }}</span>
            </div>
            @if (filteredPaid().length > 1) {
              <button class="sm ghost" (click)="togglePaidSort()">
                {{ paidSort() === 'desc' ? 'Newest first ↓' : 'Oldest first ↑' }}
              </button>
            }
          </div>

          <div class="paid-toolbar">
            <input
              type="date"
              [value]="paidDate()"
              (change)="setPaidDate($any($event.target).value)"
              [disabled]="!!paidSearch().trim()"
              aria-label="Filter paid bills by date"
            />
            <div class="search-wrap">
              <input
                type="search"
                placeholder="Search bill no., table, amount…"
                [value]="paidSearch()"
                (input)="paidSearch.set($any($event.target).value)"
                aria-label="Search paid bills"
              />
              @if (paidSearch()) {
                <button class="sm ghost" (click)="paidSearch.set('')" aria-label="Clear search">Clear</button>
              }
            </div>
          </div>

          @if (paidSearch().trim()) {
            <p class="filter-hint">
              Showing search results across all dates for "{{ paidSearch().trim() }}"
            </p>
          }

          @if (filteredPaid().length) {
            <div class="billing-item-grid">
              @for (b of filteredPaid(); track b.id) {
                <button class="billing-tile" [class.selected]="bill()?.id === b.id" (click)="select(b)">
                  <div>
                    <span class="tile-title">{{ label(b.table) }}</span>
                    <span class="tile-sub num">
                      {{ b.number }} ·
                      {{ b.created_at | date: (paidSearch().trim() ? 'dd MMM yyyy, h:mm a' : 'h:mm a') }}
                    </span>
                  </div>
                  <div style="text-align: right;">
                    <span class="tile-amount num" style="color: var(--success);">₹{{ b.total }}</span>
                    <div class="tile-sub" style="color: var(--success); font-weight: 600;">Paid</div>
                  </div>
                </button>
              }
            </div>
          } @else {
            <p style="color: var(--text-subtle); margin: 0; font-size: 14px;">
              {{ paidSearch().trim() ? 'No paid bills match your search.' : 'No paid bills on ' + paidDateLabel() + '.' }}
            </p>
          }
        </section>
      </div>

      <aside class="bill-panel">
        @if (bill(); as b) {
          <div class="receipt-wrapper">
            <div class="receipt">
              <div class="center">
                <strong>{{ b.restaurant.name }}</strong><br />{{ b.restaurant.address }}<br />
                GSTIN: {{ b.restaurant.gstin }}<br />TAX INVOICE
              </div>
              <p>
                Bill: {{ b.number }}<br />Date: {{ b.created_at | date: 'dd/MM/yyyy h:mm a' }}<br />
                {{ label(b.table) }}<br />SAC: {{ b.restaurant.sac }}
              </p>
              <table>
                <tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr>
                @for (i of b.items; track $index) {
                  <tr><td>{{ i.name }}</td><td>{{ i.quantity }}</td><td>{{ i.unit_price }}</td><td>{{ i.amount }}</td></tr>
                }
              </table>
              <hr />
              <div class="row"><span>Subtotal</span><span>{{ b.subtotal }}</span></div>
              <div class="row"><span>CGST</span><span>{{ b.cgst }}</span></div>
              <div class="row"><span>SGST</span><span>{{ b.sgst }}</span></div>
              <div class="row"><span>Round off</span><span>{{ b.round_off }}</span></div>
              <div class="row total"><span>TOTAL</span><span>₹{{ b.total }}</span></div>
              <p class="center" style="margin-bottom: 0;">Thank you! Visit again.</p>
            </div>
          </div>

          <div class="card payment-card no-print">
            @if (b.status === 'unpaid') {
              <div class="list-card-header">
                <h3>Collect Payment</h3>
                <span class="badge badge-warning">Unpaid</span>
              </div>

              @for (m of methods; track m) {
                <div class="payment-row">
                  <label [for]="'pay-' + m">{{ m.toUpperCase() }}</label>
                  <input [id]="'pay-' + m" class="num" type="number" min="0" step="0.01" [value]="amounts()[m]"
                         (input)="setAmount(m, $any($event.target).value)" />
                  <button class="sm" (click)="full(m)">Full</button>
                </div>
              }

              <div class="remaining-bar" [class.balanced]="remaining() === '0.00'">
                <span>Remaining balance</span>
                <strong class="num">₹{{ remaining() }}</strong>
              </div>

              <div class="payment-actions">
                <button class="primary lg" (click)="pay(b)" [disabled]="remaining() !== '0.00' || busy()">
                  {{ busy() ? 'Saving…' : 'Mark paid' }}
                </button>
                <button class="lg" (click)="print()">Print</button>
              </div>
            } @else {
              <div class="alert alert-success" style="margin-bottom: 14px;">
                <strong>Payment completed</strong>
                <span class="badge badge-success">Paid</span>
              </div>
              <button class="lg full-width" (click)="print()">Print receipt</button>
            }
          </div>
        } @else {
          <div class="empty-state no-print">
            <strong>Select a bill</strong>
            Pick an unpaid bill or generate one from an open order to preview the receipt and record payment.
          </div>
        }
      </aside>
    </div>
  `,
})
export class Billing {
  private http = inject(HttpClient);

  methods: Method[] = ['cash', 'upi', 'card'];
  orders = signal<Order[]>([]);
  unpaid = signal<Bill[]>([]);
  paid = signal<Bill[]>([]);
  paidSort = signal<'desc' | 'asc'>('desc');
  paidDate = signal<string>(this.localDateKey(new Date()));
  paidSearch = signal('');
  bill = signal<Bill | null>(null);
  amounts = signal<Record<Method, number>>({ cash: 0, upi: 0, card: 0 });
  message = signal('');
  busy = signal(false);

  paidDateLabel = computed(() => {
    const key = this.paidDate();
    if (key === this.localDateKey(new Date())) return 'today';
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  });

  filteredPaid = computed(() => {
    const query = this.paidSearch().trim().toLowerCase();
    const dateKey = this.paidDate();
    const dir = this.paidSort() === 'desc' ? -1 : 1;

    return this.paid()
      .filter((b) => {
        if (query) {
          const tableText = this.label(b.table).toLowerCase();
          return (
            b.number.toLowerCase().includes(query) ||
            tableText.includes(query) ||
            b.total.includes(query)
          );
        }
        return this.localDateKey(new Date(b.created_at)) === dateKey;
      })
      .sort((a, b) => (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()) * dir);
  });

  remaining = computed(() => {
    const a = this.amounts();
    const paise = Math.round(Number(this.bill()?.total ?? 0) * 100)
      - Math.round(a.cash * 100) - Math.round(a.upi * 100) - Math.round(a.card * 100);
    return (paise / 100).toFixed(2);
  });

  constructor() {
    timer(0, 3000)
      .pipe(
        switchMap(() =>
          forkJoin({
            orders: this.http.get<Order[]>('/api/orders/'),
            unpaid: this.http.get<Bill[]>('/api/bills/?status=unpaid'),
            paid: this.http.get<Bill[]>('/api/bills/?status=paid'),
          }).pipe(catchError(() => EMPTY)),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ orders, unpaid, paid }) => {
        this.orders.set(orders);
        this.unpaid.set(unpaid);
        this.paid.set(paid);
      });
  }

  label(table: string | null | undefined) {
    return table ? `Table ${table}` : 'Takeaway';
  }

  togglePaidSort() {
    this.paidSort.update((s) => (s === 'desc' ? 'asc' : 'desc'));
  }

  setPaidDate(value: string) {
    if (value) this.paidDate.set(value);
  }

  private localDateKey(date: Date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  select(bill: Bill) {
    this.bill.set(bill);
    this.amounts.set({ cash: 0, upi: 0, card: 0 });
    this.message.set('');
  }

  generate(order: Order) {
    if (!confirm('Make the bill? No more items can be added to this order.')) return;
    this.busy.set(true);
    this.http.post<Bill>('/api/bills/', { order: order.id }).subscribe({
      next: (bill) => {
        this.orders.update((all) => all.filter((o) => o.id !== order.id));
        this.select(bill);
        this.busy.set(false);
      },
      error: () => {
        this.message.set('Could not make the bill.');
        this.busy.set(false);
      },
    });
  }

  setAmount(method: Method, value: string) {
    this.amounts.update((a) => ({ ...a, [method]: Number(value) || 0 }));
  }

  full(method: Method) {
    this.amounts.set({ cash: 0, upi: 0, card: 0, [method]: Number(this.bill()!.total) });
  }

  pay(bill: Bill) {
    this.busy.set(true);
    const payments = this.methods
      .filter((m) => this.amounts()[m] > 0)
      .map((m) => ({ method: m, amount: this.amounts()[m].toFixed(2) }));
    this.http.post<Bill>(`/api/bills/${bill.id}/pay/`, { payments }).subscribe({
      next: (paid) => {
        this.bill.set(paid);
        this.unpaid.update((all) => all.filter((b) => b.id !== paid.id));
        this.paid.update((all) => [paid, ...all.filter((b) => b.id !== paid.id)]);
        this.busy.set(false);
      },
      error: () => {
        this.message.set('Payment not saved. Try again.');
        this.busy.set(false);
      },
    });
  }

  print() {
    window.print();
  }
}
