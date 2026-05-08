import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AppNotification, Review, Appointment, BarberInput, BarberPanel, BarberProfile, BreakTime, NearbyBarber, PanelAppt, Board, BookingRow, BookingStatus, MyBooking, OffDays, OwnerBarber, OwnerDashboard, OwnerSetup, Service, ShopCard, ShopDetails, SlotsResponse } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private http: HttpClient) {}
  shops(q: string, pos: { lat: number; lng: number } | null): Observable<{ shops: ShopCard[]; barbers: NearbyBarber[] }> {
    let params = new HttpParams().set('q', q);
    if (pos) params = params.set('lat', pos.lat).set('lng', pos.lng);
    return this.http.get<{ shops: ShopCard[]; barbers: NearbyBarber[] }>('/api/shops', { params });
  }
  shop(id: string): Observable<ShopDetails> { return this.http.get<ShopDetails>('/api/shops/' + id); }
  ownerDashboard(): Observable<OwnerDashboard> { return this.http.get<OwnerDashboard>('/api/owner/dashboard'); }

  slots(shopId: number, barberId: number, date: string, exclude?: number | null, duration?: number | null): Observable<SlotsResponse> {
    let params = new HttpParams().set('barberId', barberId).set('date', date);
    if (exclude) params = params.set('exclude', exclude);
    if (duration) params = params.set('duration', duration);
    return this.http.get<SlotsResponse>(`/api/shops/${shopId}/slots`, { params });
  }
  book(body: { shopId: number; barberId: number; serviceIds: number[]; date: string; time: string }): Observable<{ appointment: Appointment }> {
    return this.http.post<{ appointment: Appointment }>('/api/bookings', body);
  }
  myBookings(): Observable<{ upcoming: MyBooking[]; past: MyBooking[] }> {
    return this.http.get<{ upcoming: MyBooking[]; past: MyBooking[] }>('/api/bookings/mine');
  }
  updateBooking(id: number, body: { barberId: number; date: string; time: string }): Observable<{ booking: MyBooking }> {
    return this.http.patch<{ booking: MyBooking }>(`/api/bookings/${id}`, body);
  }
  cancelBooking(id: number): Observable<{ booking: MyBooking }> {
    return this.http.post<{ booking: MyBooking }>(`/api/bookings/${id}/cancel`, {});
  }
  // ---- Owner: daily board & booking status ----
  ownerBoard(date: string): Observable<Board> { return this.http.get<Board>('/api/owner/board', { params: { date } }); }
  setBookingStatus(id: number, status: BookingStatus): Observable<{ booking: BookingRow }> {
    return this.http.post<{ booking: BookingRow }>(`/api/owner/bookings/${id}/status`, { status });
  }

  // ---- Owner: shop setup ----
  ownerSetup(): Observable<OwnerSetup> { return this.http.get<OwnerSetup>('/api/owner/setup'); }
  saveSchedule(body: { slots: string[] } & OffDays): Observable<unknown> { return this.http.put('/api/owner/schedule', body); }

  createService(body: Omit<Service, 'id'>): Observable<{ service: Service }> { return this.http.post<{ service: Service }>('/api/owner/services', body); }
  updateService(id: number, body: Omit<Service, 'id'>): Observable<{ service: Service }> { return this.http.put<{ service: Service }>(`/api/owner/services/${id}`, body); }
  deleteService(id: number): Observable<unknown> { return this.http.delete(`/api/owner/services/${id}`); }

  createBarber(body: BarberInput): Observable<{ barber: OwnerBarber }> { return this.http.post<{ barber: OwnerBarber }>('/api/owner/barbers', body); }
  updateBarber(id: number, body: BarberInput): Observable<{ barber: OwnerBarber }> { return this.http.put<{ barber: OwnerBarber }>(`/api/owner/barbers/${id}`, body); }
  deleteBarber(id: number): Observable<unknown> { return this.http.delete(`/api/owner/barbers/${id}`); }

  // ---- Barber (employee) panel ----
  barberPanel(): Observable<BarberPanel> { return this.http.get<BarberPanel>('/api/barber/panel'); }
  barberSetStatus(id: number, status: BookingStatus): Observable<{ booking: PanelAppt }> {
    return this.http.post<{ booking: PanelAppt }>(`/api/barber/bookings/${id}/status`, { status });
  }
  barberAvailability(body: { breaks: BreakTime[]; offDates: string[] }): Observable<{ barber: BarberProfile }> {
    return this.http.put<{ barber: BarberProfile }>('/api/barber/availability', body);
  }
  barberBreak(minutes: number): Observable<{ barber: BarberProfile; bookingsDuringBreak: number }> {
    return this.http.post<{ barber: BarberProfile; bookingsDuringBreak: number }>('/api/barber/break', { minutes });
  }

  // ---- Barber search (customer) ----
  searchBarbers(q: string, pos: { lat: number; lng: number } | null): Observable<{ barbers: NearbyBarber[] }> {
    let params = new HttpParams().set('q', q);
    if (pos) params = params.set('lat', pos.lat).set('lng', pos.lng);
    return this.http.get<{ barbers: NearbyBarber[] }>('/api/barbers/search', { params });
  }

  // ---- Reviews ----
  review(bookingId: number, body: { rating: number; comment: string }): Observable<{ review: Review; booking: MyBooking }> {
    return this.http.post<{ review: Review; booking: MyBooking }>(`/api/bookings/${bookingId}/review`, body);
  }

  // ---- Notifications ----
  notifications(): Observable<{ unread: number; items: AppNotification[] }> {
    return this.http.get<{ unread: number; items: AppNotification[] }>('/api/notifications');
  }
  markRead(ids?: number[]): Observable<unknown> { return this.http.post('/api/notifications/read', ids ? { ids } : {}); }
}
