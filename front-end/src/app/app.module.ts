import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { HTTP_INTERCEPTORS, HttpClientModule } from '@angular/common/http';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { AuthInterceptor } from './core/auth.interceptor';
import { NavbarComponent } from './shared/navbar.component';
import { MapPickerComponent } from './shared/map-picker.component';
import { LandingComponent } from './pages/landing/landing.component';
import { LoginComponent } from './pages/login/login.component';
import { SignupComponent } from './pages/signup/signup.component';
import { CustomerComponent } from './pages/customer/customer.component';
import { ShopDetailsComponent } from './pages/shop-details/shop-details.component';
import { OwnerComponent } from './pages/owner/owner.component';

@NgModule({
  declarations: [AppComponent, NavbarComponent, MapPickerComponent, LandingComponent, LoginComponent, SignupComponent, CustomerComponent, ShopDetailsComponent, OwnerComponent],
  imports: [BrowserModule, FormsModule, HttpClientModule, AppRoutingModule],
  providers: [{ provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true }],
  bootstrap: [AppComponent],
})
export class AppModule {}
