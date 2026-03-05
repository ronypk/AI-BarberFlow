export interface User { id: number; name: string; email: string; role: 'owner' | 'customer'; phone: string; address?: string; city?: string; lat?: number | null; lng?: number | null; }
export interface AuthResponse { token: string; user: User; }
export interface ShopCard { id: number; name: string; address: string; city: string; phone: string; openHours: string; distanceKm: number | null; }
export interface Shop extends ShopCard { description: string; }
export interface Service { id: number; name: string; price: number; duration: number; }
export interface Barber { id: number; name: string; }
export interface ShopDetails { shop: Shop; services: Service[]; barbers: Barber[]; }
export interface CustomerRow { id: number; name: string; phone: string; joinedAt: string; }
export interface OwnerDashboard {
  shop: Shop;
  stats: { customers: number; appointments: number; employees: number; services: number };
  customers: CustomerRow[];
}
