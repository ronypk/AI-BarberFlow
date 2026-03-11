import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { OwnerDashboard, ShopCard, ShopDetails } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private http: HttpClient) {}
  shops(q: string, pos: { lat: number; lng: number } | null): Observable<{ shops: ShopCard[] }> {
    let params = new HttpParams().set('q', q);
    if (pos) params = params.set('lat', pos.lat).set('lng', pos.lng);
    return this.http.get<{ shops: ShopCard[] }>('/api/shops', { params });
  }
  shop(id: string): Observable<ShopDetails> { return this.http.get<ShopDetails>('/api/shops/' + id); }
  ownerDashboard(): Observable<OwnerDashboard> { return this.http.get<OwnerDashboard>('/api/owner/dashboard'); }
}
