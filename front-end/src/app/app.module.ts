import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { HTTP_INTERCEPTORS, HttpClientModule } from '@angular/common/http';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { AuthInterceptor } from './core/auth.interceptor';
import { NavbarComponent } from './shared/navbar/navbar.component';
import { MapPickerComponent } from './shared/map-picker/map-picker.component';
import { LandingComponent } from './pages/landing/landing.component';
import { LoginComponent } from './pages/login/login.component';
import { SignupComponent } from './pages/signup/signup.component';
import { CustomerComponent } from './pages/customer/customer.component';
import { ShopDetailsComponent } from './pages/shop-details/shop-details.component';
import { OwnerComponent } from './pages/owner/owner.component';
import { MyBookingsComponent } from './pages/my-bookings/my-bookings.component';
import { SlotPickerComponent } from './shared/slot-picker/slot-picker.component';
import { SlotEditorComponent } from './shared/slot-editor/slot-editor.component';
import { OffDaysEditorComponent } from './shared/off-days-editor/off-days-editor.component';
import { OwnerEmployeesComponent } from './pages/owner/employees/owner-employees.component';
import { OwnerServicesComponent } from './pages/owner/services/owner-services.component';
import { OwnerScheduleComponent } from './pages/owner/schedule/owner-schedule.component';
import { OwnerBoardComponent } from './pages/owner/board/owner-board.component';
import { Time12Pipe } from './shared/pipes/time12.pipe';
import { BarberComponent } from './pages/barber/barber.component';
import { BreaksEditorComponent } from './shared/breaks-editor/breaks-editor.component';
import { StarsComponent } from './shared/stars/stars.component';
import { NotificationsComponent } from './shared/notifications/notifications.component';

@NgModule({
  declarations: [AppComponent, NavbarComponent, MapPickerComponent, LandingComponent, LoginComponent, SignupComponent, CustomerComponent, ShopDetailsComponent, OwnerComponent, MyBookingsComponent, SlotPickerComponent, SlotEditorComponent, OffDaysEditorComponent,
    OwnerEmployeesComponent, OwnerServicesComponent, OwnerScheduleComponent, OwnerBoardComponent, Time12Pipe,
    BarberComponent, BreaksEditorComponent, StarsComponent, NotificationsComponent],
  imports: [BrowserModule, FormsModule, HttpClientModule, AppRoutingModule],
  providers: [{ provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true }],
  bootstrap: [AppComponent],
})
export class AppModule {}
