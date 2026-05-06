export type Role = 'owner' | 'customer' | 'barber';
export interface User { id: number; name: string; email: string; role: Role; phone: string; address?: string; city?: string; lat?: number | null; lng?: number | null; }
export interface AuthResponse { token: string; user: User; }
export interface ShopCard { id: number; name: string; address: string; city: string; phone: string; openHours: string; distanceKm: number | null; }
export interface OffDays { offWeekdays: number[]; offDates: string[]; }
export interface Shop extends ShopCard, Partial<OffDays> { description: string; }
export interface Service { id: number; name: string; price: number; duration: number; description?: string; image?: string; }
/** Average stars (null = no reviews yet) and how many reviews. */
export interface Rated { rating: number | null; reviewCount: number; }
export interface Review { id: number; rating: number; comment: string; createdAt: string; barberId: number; barberName: string; customerName: string; }
export interface AppNotification { id: number; type: 'booking' | 'changed' | 'cancelled' | 'review'; title: string; body: string; bookingId: number | null; read: boolean; createdAt: string; }
export interface BreakTime { start: string; end: string; }
export interface Barber extends Partial<OffDays>, Partial<Rated> { id: number; name: string; serviceIds?: number[]; breaks?: BreakTime[]; breakUntil?: string | null; }
export interface ShopDetails { shop: Shop; services: Service[]; barbers: Barber[]; reviews?: Review[]; }
export interface CustomerRow { id: number; name: string; phone: string; joinedAt: string; visits: number; spent: number; lastVisit: string; }
/** onBreak = barber's break; mine = the customer already has another booking then. */
export interface Slot { time: string; booked: boolean; past: boolean; onBreak?: boolean; mine?: boolean; }
export interface SlotsResponse { date: string; closed: boolean; reason: string | null; slots: Slot[]; }
export interface OwnerBarber extends OffDays, Partial<Rated> { id: number; name: string; phone: string; serviceIds: number[]; customSlots: boolean; slots: string[]; upcoming: number; breaks: BreakTime[]; breakUntil: string | null; email: string; hasLogin: boolean; }
export interface BarberInput extends OffDays { name: string; phone: string; serviceIds: number[]; customSlots: boolean; slots: string[]; breaks: BreakTime[]; email: string; password: string; }
export interface OwnerSetup {
  shop: { id: number; name: string; slots: string[] } & OffDays;
  services: Service[];
  barbers: OwnerBarber[];
}
export interface Appointment { id: number; shopId: number; barberId: number; date: string; time: string; services: { id: number; name: string; price: number }[]; total: number; }
export interface MyBooking {
  id: number; shopId: number; shopName: string; shopAddress: string; barberId: number; barberName: string;
  date: string; time: string; services: { id: number; name: string; price: number }[]; total: number;
  status: BookingStatus; cancelledBy: 'shop' | null; canModify: boolean; changeDeadline: string;
  canReview: boolean; review: { rating: number; comment: string } | null;
}
export type BookingStatus = 'booked' | 'completed' | 'no_show' | 'cancelled';
export interface BookingRow {
  id: number; date: string; time: string; total: number; status: BookingStatus; services: string[]; duration: number;
  barberId: number; barber: string; customer: string; customerPhone: string;
}
export interface BoardSlot { time: string; state: 'free' | 'booked' | 'past' | 'break' | 'busy'; booking: BookingRow | null; }
export interface BoardBarber { id: number; name: string; off: string | null; breakUntil: string | null; slots: BoardSlot[]; booked: number; free: number; past: number; revenue: number; earned: number; completed: number; }
export interface Board {
  date: string; today: string; shopClosed: boolean; barbers: BoardBarber[];
  summary: { appointments: number; revenue: number; free: number; completed: number; earned: number };
}
export interface OwnerDashboard {
  shop: Shop & { slots: string[] };
  bookings: BookingRow[];
  stats: {
    customers: number; appointments: number; employees: number; services: number;
    today: { appointments: number; completed: number; remaining: number; revenue: number };
    next7: number;
  };
  customers: CustomerRow[];
}

// ---- Customer: barbers near you ----
export interface NearbyBarber extends Partial<Rated> {
  id: number; name: string; shopId: number; shopName: string; distanceKm: number | null;
  services: string[]; fromPrice: number | null;
  status: 'available' | 'break' | 'off' | 'full'; note: string | null; nextFree: string | null;
}

// ---- Barber (employee) panel ----
export interface PanelCustomer {
  id: number; name: string; phone: string; email: string; address: string; memberSince: string;
  visitsWithYou: number; visitsAtShop: number; noShows: number; lastVisit: string | null;
}
export interface PanelAppt {
  id: number; date: string; time: string; duration: number; endTime: string; services: string[]; total: number;
  status: BookingStatus; started: boolean; customer: PanelCustomer;
}
export interface BarberProfile extends OffDays { id: number; name: string; phone: string; breaks: BreakTime[]; breakUntil: string | null; offToday: string | null; }
export interface BarberPanel {
  barber: BarberProfile;
  shop: { id: number; name: string; address: string; city: string; phone: string };
  today: string;
  todayList: PanelAppt[]; upcoming: PanelAppt[]; completed: PanelAppt[];
  stats: { today: number; todayLeft: number; upcoming: number; completed: number; earnedToday: number; earnedMonth: number } & Partial<Rated>;
  reviews?: Review[];
}
