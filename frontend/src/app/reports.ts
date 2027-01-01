import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';

interface Report {
  bill_count: number; unpaid_count: number;
  subtotal: string; cgst: string; sgst: string; total: string;
  payments: { method: string; amount: string }[];
  items: { name: string; qty: number; sales: string }[];
}

@Component({
  selector: 'app-reports',
  template: `
    <div class="page-header">
      <div>
        <h2 class="page-title">Daily Report</h2>
        <p class="page-subtitle">Revenue summary, GST breakdown, and top-selling dishes</p>
      </div>
      <div class="report-toolbar">
        <input type="date" [value]="date" (change)="load($any($event.target).value)" aria-label="Report date" />
        <button class="primary" (click)="load(date)" [disabled]="loading()">
          {{ loading() ? 'Loading…' : 'Refresh' }}
        </button>
      </div>
    </div>

    @if (error()) {
      <div class="alert alert-error" role="alert">{{ error() }}</div>
    }

    @if (report(); as r) {
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Total Sales</div>
          <div class="kpi-value accent num">₹{{ r.total }}</div>
          <div class="kpi-meta num">Before GST: ₹{{ r.subtotal }}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label">Paid Bills</div>
          <div class="kpi-value num">{{ r.bill_count }}</div>
          <div class="kpi-meta">Settled on {{ date }}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label">Unpaid Bills</div>
          <div class="kpi-value num">{{ r.unpaid_count }}</div>
          <div class="kpi-meta">Pending payment</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label">Total Tax (GST)</div>
          <div class="kpi-value num">₹{{ taxTotal(r) }}</div>
          <div class="kpi-meta num">CGST ₹{{ r.cgst }} · SGST ₹{{ r.sgst }}</div>
        </div>
      </div>

      <div class="report-grid">
        <section class="card data-card">
          <h3>Payments by Method</h3>
          @if (r.payments.length) {
            <table class="data-table">
              <thead>
                <tr>
                  <th>Method</th>
                  <th class="right">Amount</th>
                </tr>
              </thead>
              <tbody>
                @for (p of r.payments; track p.method) {
                  <tr>
                    <td><span class="badge badge-muted">{{ p.method.toUpperCase() }}</span></td>
                    <td class="right num"><strong>₹{{ p.amount }}</strong></td>
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <p style="color: var(--text-subtle); margin: 0; font-size: 14px;">No payments recorded for this date.</p>
          }
        </section>

        <section class="card data-card">
          <h3>Top Selling Items</h3>
          @if (r.items.length) {
            <table class="data-table">
              <thead>
                <tr>
                  <th>Dish</th>
                  <th class="right">Qty</th>
                  <th class="right">Sales</th>
                </tr>
              </thead>
              <tbody>
                @for (i of r.items; track i.name) {
                  <tr>
                    <td><strong>{{ i.name }}</strong></td>
                    <td class="right num">{{ i.qty }}</td>
                    <td class="right num">₹{{ i.sales }}</td>
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <p style="color: var(--text-subtle); margin: 0; font-size: 14px;">No item sales recorded for this date.</p>
          }
        </section>
      </div>
    } @else if (!loading() && !error()) {
      <div class="empty-state">
        <strong>No report data</strong>
        Choose a date and press Refresh to load daily sales.
      </div>
    }
  `,
})
export class Reports {
  private http = inject(HttpClient);

  date = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
  report = signal<Report | null>(null);
  error = signal('');
  loading = signal(false);

  constructor() {
    this.load(this.date);
  }

  taxTotal(r: Report) {
    return (Number(r.cgst) + Number(r.sgst)).toFixed(2);
  }

  load(date: string) {
    this.date = date;
    this.error.set('');
    this.loading.set(true);
    this.report.set(null);
    this.http.get<Report>(`/api/reports/daily/?date=${date}`).subscribe({
      next: (r) => {
        this.report.set(r);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Could not load the report');
        this.loading.set(false);
      },
    });
  }
}
