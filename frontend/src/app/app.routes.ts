import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { AuthService, Me } from './auth.service';
import { Billing } from './billing';
import { Home } from './home';
import { Kitchen } from './kitchen';
import { Login } from './login';
import { Waiter } from './waiter';
import { Reports } from './reports';

const startPage = { waiter: '/waiter', kitchen: '/kitchen', cashier: '/billing' };

const home = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.token || !auth.role) return router.parseUrl('/login');
  return auth.role === 'admin' ? true : router.parseUrl(startPage[auth.role]);
};

const allow = (...roles: Me['role'][]) => () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.token || !auth.role) return router.parseUrl('/login');
  return roles.includes(auth.role) ? true : router.parseUrl('/');
};

export const routes: Routes = [
  { path: 'login', component: Login },
  { path: '', component: Home, canActivate: [home] },
  { path: 'waiter', component: Waiter, canActivate: [allow('waiter', 'cashier', 'admin')] },
  { path: 'kitchen', component: Kitchen, canActivate: [allow('kitchen', 'admin')] },
  { path: 'billing', component: Billing, canActivate: [allow('cashier', 'admin')] },
  { path: 'reports', component: Reports, canActivate: [allow('admin','cashier')] },
  { path: '**', redirectTo: '' },
];