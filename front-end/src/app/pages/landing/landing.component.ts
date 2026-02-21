import { Component } from '@angular/core';

@Component({
  selector: 'app-landing',
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.css'],
})
export class LandingComponent {
  customerFaqs = [
    { q: 'Is BarberFlow free for customers?', a: 'Yes. Creating an account, browsing shops and booking appointments is 100% free for customers.' },
    { q: 'Can I be charged a booking fee?', a: 'No. BarberFlow never adds a booking fee. You only pay the shop for the service, at the shop.' },
    { q: 'How do I book an appointment?', a: 'Find a nearby shop, pick a barber, choose a service and an open time slot, then confirm. It takes under a minute.' },
    { q: 'Can I cancel or reschedule?', a: 'Yes. You can cancel or move your booking from your account at any time before the appointment.' },
    { q: 'Will I get a reminder?', a: 'Yes. You will see your upcoming bookings in your dashboard so you never miss a cut.' },
  ];

  ownerFaqs = [
    { q: 'How do I add my shop?', a: 'Sign up as a shop owner, enter your shop details, services and opening hours. Your shop is then visible to customers.' },
    { q: 'Can I manage multiple barbers?', a: 'Yes. Add employees, set their working hours and services, and see each person’s schedule in one place.' },
    { q: 'Can I see my earnings and stats?', a: 'The dashboard shows today’s bookings, revenue, top services and your busiest days at a glance.' },
    { q: 'Can I block time off or set holidays?', a: 'Yes. Mark days off or breaks for the shop or for an individual barber and those slots close automatically.' },
    { q: 'Does it cost anything to list my shop?', a: 'Listing your shop and receiving bookings is simple and has no per-booking charges.' },
    { q: 'Can customers book without calling me?', a: 'Yes. Customers book online 24/7 and you approve, reschedule or cancel from your dashboard.' },
  ];

  slots = [
    { t: '09:00', s: 'taken' }, { t: '09:30', s: 'free' }, { t: '10:00', s: 'free' },
    { t: '10:30', s: 'sel' }, { t: '11:00', s: 'taken' }, { t: '11:30', s: 'free' },
    { t: '12:00', s: 'free' }, { t: '12:30', s: 'taken' },
  ];

  stats = [
    { v: '24', l: 'Bookings today' }, { v: '$1,240', l: 'Revenue today' },
    { v: '6', l: 'Barbers on shift' }, { v: '4.8★', l: 'Avg. rating' },
  ];

  employees = [
    { n: 'Marcus Reed', r: 'Senior Barber', b: 8, st: 'Working' },
    { n: 'Daniel Cruz', r: 'Barber', b: 6, st: 'Working' },
    { n: 'Liam Foster', r: 'Barber', b: 5, st: 'On break' },
    { n: 'Noah Bennett', r: 'Junior Barber', b: 3, st: 'Off today' },
  ];
}
