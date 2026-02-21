import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { guestGuard, roleGuard } from './core/guards';
import { LandingComponent } from './pages/landing/landing.component';
import { LoginComponent } from './pages/login/login.component';
import { SignupComponent } from './pages/signup/signup.component';
import { CustomerComponent } from './pages/customer/customer.component';
import { ShopDetailsComponent } from './pages/shop-details/shop-details.component';
import { OwnerComponent } from './pages/owner/owner.component';

const routes: Routes = [
  { path: '', component: LandingComponent },
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  { path: 'signup', component: SignupComponent, canActivate: [guestGuard] },
  { path: 'customer', component: CustomerComponent, canActivate: [roleGuard('customer')] },
  { path: 'shop/:id', component: ShopDetailsComponent, canActivate: [roleGuard('customer')] },
  { path: 'owner', component: OwnerComponent, canActivate: [roleGuard('owner')] },
  { path: '**', redirectTo: '' },
];

@NgModule({ imports: [RouterModule.forRoot(routes)], exports: [RouterModule] })
export class AppRoutingModule {}
