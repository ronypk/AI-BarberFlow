const path = require('path');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { state, save, nextId } = require('./db');

const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const app = express();
app.use(express.json({ limit: '4mb' })); // service photos arrive as small data URLs

const clean = (s, max = 200) => String(s ?? '').trim().slice(0, max);
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, phone: u.phone, address: u.address, city: u.city, lat: u.lat ?? null, lng: u.lng ?? null });
const token = (u) => jwt.sign({ id: u.id, role: u.role }, SECRET, { expiresIn: '7d' });

function auth(role) {
  return (req, res, next) => {
    try {
      const p = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), SECRET);
      const user = state.users.find((u) => u.id === p.id);
      if (!user) throw new Error();
      if (role && user.role !== role) return res.status(403).json({ error: 'Not allowed' });
      req.user = user;
      next();
    } catch {
      res.status(401).json({ error: 'Please log in' });
    }
  };
}

// ---- Auth ----
app.post('/api/auth/signup', (req, res) => {
  const b = req.body || {};
  const role = b.role === 'owner' ? 'owner' : 'customer';
  const name = clean(b.name, 80), email = clean(b.email, 120).toLowerCase(), password = String(b.password || '');
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Valid name and email required' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  if (state.users.some((u) => u.email === email)) return res.status(409).json({ error: 'Email already registered' });

  const shopName = clean(b.shopName, 100);
  if (role === 'owner' && !shopName) return res.status(400).json({ error: 'Shop name is required' });
  const lat = parseFloat(b.lat), lng = parseFloat(b.lng);
  if (!clean(b.address) || !clean(b.city, 60)) return res.status(400).json({ error: 'Address and city are required' });
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180)
    return res.status(400).json({ error: 'Please pick your location on the map' });

  const user = {
    id: nextId(), name, email, phone: clean(b.phone, 30), role, password: bcrypt.hashSync(password, 10),
    address: clean(b.address), city: clean(b.city, 60), lat, lng, createdAt: new Date().toISOString(),
  };
  state.users.push(user);
  if (role === 'owner') {
    state.shops.push({
      id: nextId(), ownerId: user.id, name: shopName, address: clean(b.address), city: clean(b.city, 60),
      phone: clean(b.phone, 30), description: clean(b.description, 500),
      openHours: clean(b.openHours, 60) || '10:00 AM - 9:00 PM',
      lat, lng, createdAt: new Date().toISOString(),
    });
  }
  save();
  res.json({ token: token(user), user: publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const email = clean(req.body?.email, 120).toLowerCase();
  const user = state.users.find((u) => u.email === email);
  if (!user || !bcrypt.compareSync(String(req.body?.password || ''), user.password))
    return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: token(user), user: publicUser(user) });
});

app.get('/api/me', auth(), (req, res) => res.json({ user: publicUser(req.user) }));

// ---- Shops (customer side) ----
const km = (a, b, c, d) => {
  const r = (x) => (x * Math.PI) / 180, R = 6371;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const shopCard = (s, from) => ({
  id: s.id, name: s.name, address: s.address, city: s.city, phone: s.phone, openHours: s.openHours,
  distanceKm: from && s.lat != null ? +km(from.lat, from.lng, s.lat, s.lng).toFixed(1) : null,
});

// Use the position sent by the browser, else the customer's saved signup location.
const fromOf = (req) => {
  const lat = parseFloat(req.query.lat), lng = parseFloat(req.query.lng);
  return isFinite(lat) && isFinite(lng) ? { lat, lng } : req.user.lat != null ? { lat: req.user.lat, lng: req.user.lng } : null;
};
app.get('/api/shops', auth(), (req, res) => {
  const from = fromOf(req);
  const q = clean(req.query.q, 60).toLowerCase();
  let list = state.shops
    .filter((s) => !q || (s.name + ' ' + s.city + ' ' + s.address).toLowerCase().includes(q))
    .map((s) => shopCard(s, from));
  list.sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9) || a.name.localeCompare(b.name));
  // Barbers of the nearest few shops, with today's availability, for the side list.
  const barbers = list.slice(0, NEARBY_SHOPS).flatMap((card) => {
    const shop = state.shops.find((s) => s.id === card.id);
    return state.barbers.filter((b) => b.shopId === shop.id).map((b) => nearbyBarber(shop, card, b));
  });
  res.json({ shops: list, barbers });
});

// Search employees by name, shop or service across every shop, nearest first.
app.get('/api/barbers/search', auth(), (req, res) => {
  const from = fromOf(req);
  const words = clean(req.query.q, 60).toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return res.json({ barbers: [] });
  const out = [];
  for (const shop of state.shops) {
    const card = shopCard(shop, from);
    for (const b of state.barbers.filter((x) => x.shopId === shop.id)) {
      const svc = state.services.filter((x) => barberServiceIds(b).includes(x.id)).map((x) => x.name).join(' ');
      const hay = `${b.name} ${shop.name} ${shop.address} ${shop.city} ${svc}`.toLowerCase();
      if (words.every((w) => hay.includes(w))) out.push(nearbyBarber(shop, card, b));
    }
  }
  out.sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9) || a.name.localeCompare(b.name));
  res.json({ barbers: out.slice(0, 40) });
});

const NEARBY_SHOPS = 5;
function nearbyBarber(shop, card, b) {
  const today = localDate();
  const offered = barberServiceIds(b);
  const svcs = state.services.filter((s) => offered.includes(s.id));
  const off = closedReason(shop, b, today);
  let status = 'available', note = null, nextFree = null;
  if (off) { status = 'off'; note = off.includes('shop') ? 'Shop closed today' : 'On leave today'; }
  else {
    nextFree = barberSlots(shop, b).find((t) => !isPast(today, t) && !breakReason(b, today, t, 1) && !isBooked(b.id, today, t)) ?? null;
    if (breakActive(b)) { status = 'break'; note = `On break until ${breakUntilTime(b)}`; }
    else if (!nextFree) { status = 'full'; note = 'No free time left today'; }
  }
  return {
    id: b.id, name: b.name, shopId: shop.id, shopName: shop.name, distanceKm: card.distanceKm,
    services: svcs.map((s) => s.name), fromPrice: svcs.length ? Math.min(...svcs.map((s) => s.price)) : null,
    status, note, nextFree, ...ratingOf(b.id),
  };
}

app.get('/api/shops/:id', auth(), (req, res) => {
  const s = state.shops.find((x) => x.id === +req.params.id);
  if (!s) return res.status(404).json({ error: 'Shop not found' });
  res.json({
    shop: { ...shopCard(s), description: s.description, offWeekdays: s.offWeekdays || [], offDates: s.offDates || [] },
    services: state.services.filter((x) => x.shopId === s.id),
    barbers: state.barbers.filter((x) => x.shopId === s.id).map(publicBarber),
    reviews: state.reviews.filter((x) => x.shopId === s.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 20).map(publicReview),
  });
});

// ---- Owner dashboard ----
app.get('/api/owner/dashboard', auth('owner'), (req, res) => {
  const shop = state.shops.find((s) => s.ownerId === req.user.id);
  if (!shop) return res.status(404).json({ error: 'Shop not found' });
  const mine = state.appointments.filter((a) => a.shopId === shop.id);
  const active = mine.filter((a) => a.status !== 'cancelled');
  const today = localDate();
  const in7 = localDate(new Date(Date.now() + 7 * 864e5));
  const todays = active.filter((a) => a.date === today);
  const sum = (list) => list.filter((a) => a.status !== 'no_show').reduce((t, a) => t + a.total, 0);

  // Customers = people who booked at this shop.
  const byCustomer = new Map();
  for (const a of active) {
    const c = byCustomer.get(a.customerId) || { visits: 0, spent: 0, last: '' };
    c.visits++; if (a.status !== 'no_show') c.spent += a.total; if (a.date > c.last) c.last = a.date;
    byCustomer.set(a.customerId, c);
  }
  const customers = [...byCustomer].map(([id, c]) => {
    const u = state.users.find((x) => x.id === id);
    return { id, name: u?.name ?? '—', phone: u?.phone ?? '', joinedAt: u?.createdAt ?? '', visits: c.visits, spent: c.spent, lastVisit: c.last };
  }).sort((a, b) => b.lastVisit.localeCompare(a.lastVisit));

  res.json({
    shop: { ...shop, slots: shopSlots(shop) },
    bookings: mine.map(ownerBooking).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
    stats: {
      customers: customers.length,
      appointments: active.length,
      employees: state.barbers.filter((b) => b.shopId === shop.id).length,
      services: state.services.filter((s) => s.shopId === shop.id).length,
      today: {
        appointments: todays.length,
        completed: todays.filter((a) => a.status === 'completed').length,
        remaining: todays.filter((a) => a.status === 'booked' && apptStart(a) >= new Date()).length,
        revenue: sum(todays),
      },
      next7: active.filter((a) => a.date > today && a.date <= in7).length,
    },
    customers,
  });
});

// ---- Booking slots & appointments ----
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n) => String(n).padStart(2, '0');
const toMin = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const toTime = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// Shops that never configured slots get 10:00–20:30 every 30 minutes.
const DEFAULT_SLOTS = Array.from({ length: 22 }, (_, i) => toTime(600 + i * 30));
const shopSlots = (shop) => (Array.isArray(shop.slots) ? shop.slots : DEFAULT_SLOTS);
const isPast = (date, time) => {
  const today = localDate();
  if (date !== today) return date < today;
  const now = new Date();
  return toMin(time) <= now.getHours() * 60 + now.getMinutes();
};
// Barber settings fall back to the shop's when not customised.
const barberSlots = (shop, barber) => (Array.isArray(barber.slots) ? barber.slots : shopSlots(shop));
const barberServiceIds = (barber) =>
  Array.isArray(barber.serviceIds) ? barber.serviceIds : state.services.filter((s) => s.shopId === barber.shopId).map((s) => s.id);
const weekday = (date) => new Date(`${date}T00:00:00`).getDay(); // 0 = Sunday
const isOff = (who, date) => (who.offWeekdays || []).includes(weekday(date)) || (who.offDates || []).includes(date);
/** Why a barber can't take bookings on a date, or null when open. */
const closedReason = (shop, barber, date) =>
  isOff(shop, date) ? 'The shop is closed on this day' : isOff(barber, date) ? `${barber.name} is off on this day` : null;
const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
/** Minutes left of a "break now" the barber started, or 0. */
const breakActive = (barber) => !!barber.breakUntil && new Date(barber.breakUntil) > new Date();
const breakUntilTime = (barber) => (breakActive(barber) ? toTime(new Date(barber.breakUntil).getHours() * 60 + new Date(barber.breakUntil).getMinutes()) : null);
const publicBarber = (b) => ({
  id: b.id, name: b.name, serviceIds: barberServiceIds(b), offWeekdays: b.offWeekdays || [], offDates: b.offDates || [],
  breaks: b.breaks || [], breakUntil: breakUntilTime(b), ...ratingOf(b.id),
});

// ---- Overlap rules ----
// An appointment occupies [start, start + duration). Older bookings without a stored duration
// use their services' current durations; anything unknown counts as 30 minutes.
const DEFAULT_DURATION = 30;
const servicesDuration = (services) =>
  services.reduce((t, s) => t + (s.duration ?? state.services.find((x) => x.id === s.id)?.duration ?? 0), 0) || DEFAULT_DURATION;
const apptDuration = (a) => a.duration || servicesDuration(a.services || []);
const overlaps = (s1, d1, s2, d2) => s1 < s2 + d2 && s2 < s1 + d1;
const active = (a) => a.status !== 'cancelled' && a.status !== 'no_show';
/** Barber's own appointment overlapping [time, time+dur) on `date`. `exceptId` = booking being rescheduled. */
const barberClash = (barberId, date, time, dur, exceptId = null) =>
  state.appointments.find((a) => a.id !== exceptId && a.barberId === barberId && a.date === date && active(a)
    && overlaps(toMin(a.time), apptDuration(a), toMin(time), dur));
/** The same customer can't be in two chairs at once — checked across every shop. */
const customerClash = (customerId, date, time, dur, exceptId = null) =>
  state.appointments.find((a) => a.id !== exceptId && a.customerId === customerId && a.date === date && a.status === 'booked'
    && overlaps(toMin(a.time), apptDuration(a), toMin(time), dur));
/** Why the barber is on break at this time, or null. Daily breaks + a "break now" until a time today. */
const breakReason = (barber, date, time, dur) => {
  const t = toMin(time);
  const br = (barber.breaks || []).find((x) => overlaps(toMin(x.start), toMin(x.end) - toMin(x.start), t, dur));
  if (br) return `${barber.name} is on a break from ${br.start} to ${br.end}`;
  if (date === localDate() && breakActive(barber)) {
    const until = toMin(breakUntilTime(barber));
    if (overlaps(nowMin(), until - nowMin(), t, dur)) return `${barber.name} is on a break until ${breakUntilTime(barber)}`;
  }
  return null;
};
const isBooked = (barberId, date, time, exceptId = null) => !!barberClash(barberId, date, time, 1, exceptId);
const clashMsg = (a) => {
  const shop = state.shops.find((s) => s.id === a.shopId);
  const barber = state.barbers.find((b) => b.id === a.barberId);
  return `You already have a booking at ${a.time} on ${a.date} with ${barber?.name ?? 'a barber'} (${shop?.name ?? 'another shop'}). You can't book two barbers at the same time.`;
};
/** Every rule a new or moved booking must pass. Returns { status, error } or null when OK. */
const bookingProblem = ({ shop, barber, customerId, date, time, dur, exceptId = null }) => {
  if (!DATE_RE.test(date)) return { status: 400, error: 'Please choose a valid date' };
  const reason = closedReason(shop, barber, date);
  if (reason) return { status: 400, error: `${reason}. Please pick another date.` };
  if (!barberSlots(shop, barber).includes(time)) return { status: 400, error: 'Please choose a valid time slot' };
  if (isPast(date, time)) return { status: 400, error: 'That time has already passed' };
  const br = breakReason(barber, date, time, dur);
  if (br) return { status: 409, error: `${br}. Please pick another time.` };
  const clash = barberClash(barber.id, date, time, dur, exceptId);
  if (clash) return { status: 409, error: clash.time === time
    ? 'Sorry, this slot is already booked. Please pick another.'
    : `${barber.name} has another booking at ${clash.time}, so there isn't enough time for ${dur} min here. Pick another time or fewer services.` };
  const mine = customerClash(customerId, date, time, dur, exceptId);
  if (mine) return { status: 409, error: clashMsg(mine) };
  return null;
};
// Customers may change or cancel until 24 hours before the appointment.
const CHANGE_WINDOW_MS = 24 * 60 * 60 * 1000;
const apptStart = (a) => new Date(`${a.date}T${a.time}:00`);
const canModify = (a) => a.status === 'booked' && apptStart(a).getTime() - Date.now() >= CHANGE_WINDOW_MS;
const myBooking = (a) => {
  const shop = state.shops.find((s) => s.id === a.shopId);
  return {
    id: a.id, shopId: a.shopId, shopName: shop?.name ?? '—', shopAddress: shop ? `${shop.address}` : '',
    barberId: a.barberId, barberName: state.barbers.find((b) => b.id === a.barberId)?.name ?? '—',
    date: a.date, time: a.time, services: a.services, total: a.total, status: a.status, cancelledBy: a.cancelledBy || null,
    canModify: canModify(a), changeDeadline: new Date(apptStart(a).getTime() - CHANGE_WINDOW_MS).toISOString(),
    canReview: a.status === 'completed', review: (({ rating, comment } = {}) => (rating ? { rating, comment } : null))(state.reviews.find((r) => r.appointmentId === a.id)),
  };
};

// Slots of one barber on one day, each marked available / booked / past.
app.get('/api/shops/:id/slots', auth(), (req, res) => {
  const shop = state.shops.find((x) => x.id === +req.params.id);
  if (!shop) return res.status(404).json({ error: 'Shop not found' });
  const barber = state.barbers.find((b) => b.id === +req.query.barberId && b.shopId === shop.id);
  if (!barber) return res.status(400).json({ error: 'Please choose a barber' });
  const date = String(req.query.date || '');
  if (!DATE_RE.test(date)) return res.status(400).json({ error: 'Invalid date' });
  const except = req.query.exclude ? +req.query.exclude : null;
  const reason = closedReason(shop, barber, date);
  if (reason) return res.json({ date, closed: true, reason, slots: [] });
  // Optional length of the visit so slots too short before the next booking show as taken.
  const dur = Math.min(480, Math.max(1, Math.round(+req.query.duration) || 1));
  const customerId = req.user.role === 'customer' ? req.user.id : null;
  res.json({
    date, closed: false, reason: null,
    slots: barberSlots(shop, barber).map((time) => ({
      time,
      booked: !!barberClash(barber.id, date, time, dur, except),
      past: isPast(date, time),
      onBreak: !!breakReason(barber, date, time, 1),
      mine: !!(customerId && customerClash(customerId, date, time, dur, except)),
    })),
  });
});

app.post('/api/bookings', auth('customer'), (req, res) => {
  const b = req.body || {};
  const shop = state.shops.find((x) => x.id === +b.shopId);
  if (!shop) return res.status(404).json({ error: 'Shop not found' });
  const barber = state.barbers.find((x) => x.id === +b.barberId && x.shopId === shop.id);
  if (!barber) return res.status(400).json({ error: 'Please choose a barber' });
  const ids = Array.isArray(b.serviceIds) ? b.serviceIds.map(Number) : [];
  const services = state.services.filter((x) => x.shopId === shop.id && ids.includes(x.id));
  if (!services.length) return res.status(400).json({ error: 'Please choose at least one service' });
  const offered = barberServiceIds(barber);
  if (services.some((x) => !offered.includes(x.id))) return res.status(400).json({ error: `${barber.name} doesn't offer one of the chosen services` });
  const date = String(b.date || ''), time = String(b.time || '');
  const dur = servicesDuration(services);
  const problem = bookingProblem({ shop, barber, customerId: req.user.id, date, time, dur });
  if (problem) return res.status(problem.status).json({ error: problem.error });

  const appt = {
    id: nextId(), shopId: shop.id, barberId: barber.id, customerId: req.user.id, date, time, duration: dur,
    services: services.map((s) => ({ id: s.id, name: s.name, price: s.price })),
    total: services.reduce((sum, s) => sum + s.price, 0),
    status: 'booked', createdAt: new Date().toISOString(),
  };
  state.appointments.push(appt);
  notifyStaff(appt, 'booking', 'New booking', `${req.user.name} booked ${barber.name} on ${date} at ${time} · ${appt.services.map((x) => x.name).join(', ')} · ৳${appt.total}`);
  save();
  res.json({ appointment: appt });
});

// ---- Customer: my bookings, reschedule, cancel ----
app.get('/api/bookings/mine', auth('customer'), (req, res) => {
  const list = state.appointments.filter((a) => a.customerId === req.user.id).map(myBooking);
  const upcoming = list.filter((b) => b.status === 'booked' && apptStart(b) >= new Date())
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = list.filter((b) => !upcoming.includes(b))
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  res.json({ upcoming, past });
});

const ownAppt = (req, res) => {
  const a = state.appointments.find((x) => x.id === +req.params.id && x.customerId === req.user.id);
  if (!a) { res.status(404).json({ error: 'Booking not found' }); return null; }
  if (a.status !== 'booked') { res.status(400).json({ error: 'This booking is already cancelled' }); return null; }
  if (!canModify(a)) { res.status(403).json({ error: 'Bookings can only be changed or cancelled up to 24 hours before the appointment' }); return null; }
  return a;
};

// Change barber, date and/or time.
app.patch('/api/bookings/:id', auth('customer'), (req, res) => {
  const a = ownAppt(req, res); if (!a) return;
  const b = req.body || {};
  const shop = state.shops.find((s) => s.id === a.shopId);
  const barberId = b.barberId != null ? +b.barberId : a.barberId;
  const barber = state.barbers.find((x) => x.id === barberId && x.shopId === a.shopId);
  if (!barber) return res.status(400).json({ error: 'Please choose a barber' });
  const offered = barberServiceIds(barber);
  if (a.services.some((x) => !offered.includes(x.id))) return res.status(400).json({ error: `${barber.name} doesn't offer all services in this booking` });
  const date = b.date != null ? String(b.date) : a.date, time = b.time != null ? String(b.time) : a.time;
  const problem = bookingProblem({ shop, barber, customerId: req.user.id, date, time, dur: apptDuration(a), exceptId: a.id });
  if (problem) return res.status(problem.status).json({ error: problem.error });
  const before = { barberId: a.barberId, date: a.date, time: a.time };
  Object.assign(a, { barberId, date, time, updatedAt: new Date().toISOString() });
  const msg = `${req.user.name} moved their booking from ${before.date} ${before.time} to ${date} ${time} with ${barber.name}`;
  notifyStaff(a, 'changed', 'Booking changed', msg);
  if (before.barberId !== barberId) notifyStaff({ ...a, barberId: before.barberId }, 'changed', 'Booking moved away', msg, { ownerToo: false });
  save();
  res.json({ booking: myBooking(a) });
});

app.post('/api/bookings/:id/cancel', auth('customer'), (req, res) => {
  const a = ownAppt(req, res); if (!a) return;
  a.status = 'cancelled'; a.cancelledAt = new Date().toISOString();
  notifyStaff(a, 'cancelled', 'Booking cancelled', `${req.user.name} cancelled ${a.date} at ${a.time}`);
  save();
  res.json({ booking: myBooking(a) });
});

// Owner sets the shop's slot times (any list of HH:MM).
app.put('/api/owner/slots', auth('owner'), (req, res) => {
  const shop = state.shops.find((s) => s.ownerId === req.user.id);
  if (!shop) return res.status(404).json({ error: 'Shop not found' });
  const list = Array.isArray(req.body?.slots) ? req.body.slots.map(String) : null;
  if (!list || list.some((t) => !TIME_RE.test(t))) return res.status(400).json({ error: 'Slots must be times like 10:30' });
  if (list.length > 96) return res.status(400).json({ error: 'Too many slots' });
  shop.slots = [...new Set(list)].sort();
  save();
  res.json({ slots: shop.slots });
});

// ---- Owner: bookings & daily staff board ----
const ownerBooking = (a) => {
  const u = state.users.find((x) => x.id === a.customerId);
  return {
    id: a.id, date: a.date, time: a.time, total: a.total, status: a.status,
    services: a.services.map((s) => s.name), duration: a.services.reduce((t, s) => t + (state.services.find((x) => x.id === s.id)?.duration ?? 0), 0),
    barberId: a.barberId, barber: state.barbers.find((b) => b.id === a.barberId)?.name ?? '—',
    customer: u?.name ?? '—', customerPhone: u?.phone ?? '',
  };
};

// Every employee's slots for one day: free / booked / past, plus who booked.
app.get('/api/owner/board', auth('owner'), (req, res) => {
  const shop = ownerShop(req, res); if (!shop) return;
  const date = DATE_RE.test(String(req.query.date)) ? String(req.query.date) : localDate();
  const dayAppts = state.appointments.filter((a) => a.shopId === shop.id && a.date === date && a.status !== 'cancelled');
  const shopClosed = isOff(shop, date);
  const barbers = state.barbers.filter((b) => b.shopId === shop.id).map((b) => {
    const appts = dayAppts.filter((a) => a.barberId === b.id);
    const off = shopClosed ? 'Shop closed' : isOff(b, date) ? 'Day off' : null;
    // Also show bookings whose time was later removed from the slot list, so nothing is hidden.
    const times = [...new Set([...(off ? [] : barberSlots(shop, b)), ...appts.map((a) => a.time)])].sort();
    const slots = times.map((time) => {
      const a = appts.find((x) => x.time === time);
      const st = a ? 'booked' : isPast(date, time) ? 'past'
        : breakReason(b, date, time, 1) ? 'break' : isBooked(b.id, date, time) ? 'busy' : 'free';
      return { time, state: st, booking: a ? ownerBooking(a) : null };
    });
    const count = (st) => slots.filter((x) => x.state === st).length;
    return { id: b.id, name: b.name, off, slots, breakUntil: date === localDate() ? breakUntilTime(b) : null, booked: count('booked'), free: count('free'), past: count('past'),
      revenue: appts.filter((a) => a.status !== 'no_show').reduce((t, a) => t + a.total, 0),
      earned: appts.filter((a) => a.status === 'completed').reduce((t, a) => t + a.total, 0),
      completed: appts.filter((a) => a.status === 'completed').length };
  });
  res.json({
    date, today: localDate(), shopClosed, barbers,
    summary: {
      appointments: dayAppts.length,
      revenue: dayAppts.filter((a) => a.status !== 'no_show').reduce((t, a) => t + a.total, 0),
      free: barbers.reduce((t, b) => t + b.free, 0),
      completed: dayAppts.filter((a) => a.status === 'completed').length,
      earned: dayAppts.filter((a) => a.status === 'completed').reduce((t, a) => t + a.total, 0),
    },
  });
});

// Owner marks a booking completed / no-show / cancelled (or back to booked).
app.post('/api/owner/bookings/:id/status', auth('owner'), (req, res) => {
  const shop = ownerShop(req, res); if (!shop) return;
  const a = state.appointments.find((x) => x.id === +req.params.id && x.shopId === shop.id);
  if (!a) return res.status(404).json({ error: 'Booking not found' });
  const err = applyStatus(a, String(req.body?.status || ''), ['booked', 'completed', 'no_show', 'cancelled']);
  if (err) return res.status(400).json({ error: err });
  res.json({ booking: ownerBooking(a) });
});

/** Change a booking's status; returns an error message or null. `allowed` limits what the caller may set. */
function applyStatus(a, status, allowed) {
  const started = apptStart(a) <= new Date();
  if (!allowed.includes(status)) return 'Unknown status';
  if (a.status === 'cancelled') return 'This booking was cancelled';
  if ((status === 'completed' || status === 'no_show') && !started) return 'You can mark this after the appointment time has started';
  if (status === 'cancelled' && started) return 'Past appointments can be marked completed or no-show, not cancelled';
  if (status === 'booked' && a.status !== 'booked' && barberClash(a.barberId, a.date, a.time, apptDuration(a), a.id))
    return 'Another booking now uses this time';
  a.status = status;
  a[`${status}At`] = new Date().toISOString();
  if (status === 'cancelled') {
    a.cancelledBy = 'shop';
    const shop = state.shops.find((x) => x.id === a.shopId);
    notify(a.customerId, { type: 'cancelled', title: 'Booking cancelled by the shop', body: `${shop?.name ?? 'The shop'} cancelled your booking on ${a.date} at ${a.time}.`, bookingId: a.id });
  }
  if (status === 'completed') notify(a.customerId, { type: 'review', title: 'How was your visit?', body: `Rate ${state.barbers.find((x) => x.id === a.barberId)?.name ?? 'your barber'} from 1 to 5 stars in My bookings.`, bookingId: a.id });
  save();
  return null;
}

// ---- Owner: shop setup (employees, services, schedule) ----
const ownerShop = (req, res) => {
  const shop = state.shops.find((s) => s.ownerId === req.user.id);
  if (!shop) res.status(404).json({ error: 'Shop not found' });
  return shop;
};
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
/** Validate off-day settings; returns { offWeekdays, offDates } or an error string. */
const parseOffDays = (b) => {
  const wd = Array.isArray(b.offWeekdays) ? b.offWeekdays.map(Number) : [];
  const dates = Array.isArray(b.offDates) ? b.offDates.map(String) : [];
  if (wd.some((d) => !WEEKDAYS.includes(d))) return 'Invalid weekday';
  if (wd.length === 7) return 'At least one working day is required';
  if (dates.some((d) => !DATE_RE.test(d)) || dates.length > 366) return 'Off dates must be valid dates';
  return { offWeekdays: [...new Set(wd)].sort(), offDates: [...new Set(dates)].sort() };
};
const parseSlots = (list) => {
  if (!Array.isArray(list)) return 'Slots must be a list';
  const out = list.map(String);
  if (out.some((t) => !TIME_RE.test(t))) return 'Slots must be times like 10:30';
  if (out.length > 96) return 'Too many slots';
  return [...new Set(out)].sort();
};
const upcomingFor = (pred) => state.appointments.filter((a) => a.status === 'booked' && apptStart(a) >= new Date() && pred(a));
const ownerBarber = (shop, b) => ({
  ...publicBarber(b), phone: b.phone || '', customSlots: Array.isArray(b.slots), slots: barberSlots(shop, b),
  upcoming: upcomingFor((a) => a.barberId === b.id).length, ...ratingOf(b.id),
  email: loginUserOf(b)?.email ?? '', hasLogin: !!loginUserOf(b),
});

app.get('/api/owner/setup', auth('owner'), (req, res) => {
  const shop = ownerShop(req, res); if (!shop) return;
  res.json({
    shop: { id: shop.id, name: shop.name, slots: shopSlots(shop), offWeekdays: shop.offWeekdays || [], offDates: shop.offDates || [] },
    services: state.services.filter((s) => s.shopId === shop.id),
    barbers: state.barbers.filter((b) => b.shopId === shop.id).map((b) => ownerBarber(shop, b)),
  });
});

// Shop schedule: slots + off days.
app.put('/api/owner/schedule', auth('owner'), (req, res) => {
  const shop = ownerShop(req, res); if (!shop) return;
  const slots = parseSlots(req.body?.slots); if (typeof slots === 'string') return res.status(400).json({ error: slots });
  const off = parseOffDays(req.body || {}); if (typeof off === 'string') return res.status(400).json({ error: off });
  Object.assign(shop, { slots }, off);
  save();
  res.json({ shop: { id: shop.id, slots, ...off } });
});

// Services
const parseService = (b) => {
  const name = clean(b.name, 60), price = Math.round(+b.price), duration = Math.round(+b.duration);
  if (!name) return 'Service name is required';
  if (!(price >= 0 && price <= 100000)) return 'Price must be a positive number';
  if (!(duration >= 5 && duration <= 480)) return 'Duration must be between 5 and 480 minutes';
  const out = { name, price, duration, description: clean(b.description, 300) };
  if (b.image !== undefined) {
    const image = String(b.image || '');
    if (image && !/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(image) && !/^https?:\/\/\S+$/.test(image))
      return 'Image must be a PNG, JPG, WebP or GIF';
    if (image.length > 1_500_000) return 'Image is too large (max about 1 MB)';
    out.image = image;
  }
  return out;
};
app.post('/api/owner/services', auth('owner'), (req, res) => {
  const shop = ownerShop(req, res); if (!shop) return;
  const v = parseService(req.body || {}); if (typeof v === 'string') return res.status(400).json({ error: v });
  const svc = { id: nextId(), shopId: shop.id, ...v };
  state.services.push(svc);
  // Barbers with a custom list don't get it automatically; owner ticks it per employee.
  save();
  res.json({ service: svc });
});
app.put('/api/owner/services/:id', auth('owner'), (req, res) => {
  const shop = ownerShop(req, res); if (!shop) return;
  const svc = state.services.find((s) => s.id === +req.params.id && s.shopId === shop.id);
  if (!svc) return res.status(404).json({ error: 'Service not found' });
  const v = parseService(req.body || {}); if (typeof v === 'string') return res.status(400).json({ error: v });
  Object.assign(svc, v);
  save();
  res.json({ service: svc });
});
app.delete('/api/owner/services/:id', auth('owner'), (req, res) => {
  const shop = ownerShop(req, res); if (!shop) return;
  const id = +req.params.id;
  if (!state.services.some((s) => s.id === id && s.shopId === shop.id)) return res.status(404).json({ error: 'Service not found' });
  state.services = state.services.filter((s) => s.id !== id);
  state.barbers.forEach((b) => { if (Array.isArray(b.serviceIds)) b.serviceIds = b.serviceIds.filter((x) => x !== id); });
  save(); // past bookings keep their own copy of the service name/price
  res.json({ ok: true });
});

// Employees (barbers)
const parseBarber = (shop, b) => {
  const name = clean(b.name, 60);
  if (!name) return 'Employee name is required';
  const shopServiceIds = state.services.filter((s) => s.shopId === shop.id).map((s) => s.id);
  const serviceIds = Array.isArray(b.serviceIds) ? [...new Set(b.serviceIds.map(Number))].filter((id) => shopServiceIds.includes(id)) : shopServiceIds;
  let slots = null;
  if (b.customSlots) { slots = parseSlots(b.slots); if (typeof slots === 'string') return slots; if (!slots.length) return 'Add at least one slot or use the shop slots'; }
  const off = parseOffDays(b); if (typeof off === 'string') return off;
  const breaks = parseBreaks(b.breaks); if (typeof breaks === 'string') return breaks;
  return { name, phone: clean(b.phone, 30), serviceIds, slots, ...off, breaks };
};
/** Daily breaks like [{ start: '13:00', end: '14:00' }]. */
const parseBreaks = (list) => {
  if (list == null) return [];
  if (!Array.isArray(list) || list.length > 10) return 'Breaks must be a short list';
  const out = [];
  for (const x of list) {
    const start = String(x?.start || ''), end = String(x?.end || '');
    if (!TIME_RE.test(start) || !TIME_RE.test(end)) return 'Break times must look like 13:00';
    if (toMin(end) <= toMin(start)) return 'A break must end after it starts';
    out.push({ start, end });
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
};

// ---- Employee login (each barber can get their own account / panel) ----
const loginUserOf = (barber) => (barber.userId ? state.users.find((u) => u.id === barber.userId) : null);
/** Validate the optional login fields; returns an error string or { email, password }. */
const parseLogin = (barber, b) => {
  if (b.email === undefined) return { keep: true }; // field not sent → leave the login as it is
  const email = clean(b.email, 120).toLowerCase(), password = String(b.password || '');
  const existing = barber && loginUserOf(barber);
  if (!email) return { email: '', password: '' };
  if (!/^\S+@\S+\.\S+$/.test(email)) return 'Login email is not valid';
  if (state.users.some((u) => u.email === email && u.id !== existing?.id)) return 'This login email is already used by another account';
  if (!existing && password.length < 6) return 'Set a password (at least 6 characters) for the employee login';
  if (password && password.length < 6) return 'Password must be at least 6 characters';
  return { email, password };
};
const applyLogin = (barber, login) => {
  if (login.keep) return;
  const existing = loginUserOf(barber);
  if (!login.email) {
    if (existing) state.users = state.users.filter((u) => u.id !== existing.id);
    barber.userId = null;
    return;
  }
  if (existing) {
    Object.assign(existing, { email: login.email, name: barber.name, phone: barber.phone });
    if (login.password) existing.password = bcrypt.hashSync(login.password, 10);
    return;
  }
  const user = {
    id: nextId(), name: barber.name, email: login.email, phone: barber.phone, role: 'barber', barberId: barber.id,
    password: bcrypt.hashSync(login.password, 10), createdAt: new Date().toISOString(),
  };
  state.users.push(user);
  barber.userId = user.id;
};

app.post('/api/owner/barbers', auth('owner'), (req, res) => {
  const shop = ownerShop(req, res); if (!shop) return;
  const v = parseBarber(shop, req.body || {}); if (typeof v === 'string') return res.status(400).json({ error: v });
  const login = parseLogin(null, req.body || {}); if (typeof login === 'string') return res.status(400).json({ error: login });
  const barber = { id: nextId(), shopId: shop.id, ...v, createdAt: new Date().toISOString() };
  state.barbers.push(barber);
  applyLogin(barber, login);
  save();
  res.json({ barber: ownerBarber(shop, barber) });
});
app.put('/api/owner/barbers/:id', auth('owner'), (req, res) => {
  const shop = ownerShop(req, res); if (!shop) return;
  const barber = state.barbers.find((b) => b.id === +req.params.id && b.shopId === shop.id);
  if (!barber) return res.status(404).json({ error: 'Employee not found' });
  const v = parseBarber(shop, req.body || {}); if (typeof v === 'string') return res.status(400).json({ error: v });
  const login = parseLogin(barber, req.body || {}); if (typeof login === 'string') return res.status(400).json({ error: login });
  Object.assign(barber, v);
  applyLogin(barber, login);
  save();
  res.json({ barber: ownerBarber(shop, barber) });
});
app.delete('/api/owner/barbers/:id', auth('owner'), (req, res) => {
  const shop = ownerShop(req, res); if (!shop) return;
  const barber = state.barbers.find((b) => b.id === +req.params.id && b.shopId === shop.id);
  if (!barber) return res.status(404).json({ error: 'Employee not found' });
  const n = upcomingFor((a) => a.barberId === barber.id).length;
  if (n) return res.status(409).json({ error: `${barber.name} has ${n} upcoming booking(s). Move or wait for them before removing.` });
  state.barbers = state.barbers.filter((b) => b.id !== barber.id);
  if (barber.userId) state.users = state.users.filter((u) => u.id !== barber.userId);
  save();
  res.json({ ok: true });
});

// ---- Barber (employee) panel ----
const barberOf = (req, res) => {
  const b = state.barbers.find((x) => x.id === req.user.barberId);
  if (!b) res.status(404).json({ error: 'Your employee profile was removed by the shop' });
  return b;
};
const customerInfo = (customerId, barber) => {
  const u = state.users.find((x) => x.id === customerId);
  const atShop = state.appointments.filter((a) => a.customerId === customerId && a.shopId === barber.shopId);
  const done = atShop.filter((a) => a.status === 'completed');
  const withMe = done.filter((a) => a.barberId === barber.id);
  return {
    id: customerId, name: u?.name ?? '—', phone: u?.phone ?? '', email: u?.email ?? '',
    address: u?.address && u?.city && !u.address.toLowerCase().includes(u.city.toLowerCase()) ? `${u.address}, ${u.city}` : u?.address || u?.city || '', memberSince: u?.createdAt ?? '',
    visitsWithYou: withMe.length, visitsAtShop: done.length,
    noShows: atShop.filter((a) => a.status === 'no_show').length,
    lastVisit: withMe.map((a) => a.date).sort().pop() ?? null,
  };
};
const barberAppt = (a, barber) => {
  const dur = apptDuration(a);
  return {
    id: a.id, date: a.date, time: a.time, duration: dur, endTime: toTime(toMin(a.time) + dur),
    services: a.services.map((s) => s.name), total: a.total, status: a.status,
    started: apptStart(a) <= new Date(), customer: customerInfo(a.customerId, barber),
  };
};
const barberProfile = (shop, b) => ({
  id: b.id, name: b.name, phone: b.phone || '', breaks: b.breaks || [], breakUntil: breakUntilTime(b),
  offWeekdays: b.offWeekdays || [], offDates: b.offDates || [], offToday: closedReason(shop, b, localDate()),
});

app.get('/api/barber/panel', auth('barber'), (req, res) => {
  const b = barberOf(req, res); if (!b) return;
  const shop = state.shops.find((s) => s.id === b.shopId);
  const today = localDate(), month = today.slice(0, 7);
  const mine = state.appointments.filter((a) => a.barberId === b.id);
  const byTime = (x, y) => (x.date + x.time).localeCompare(y.date + y.time);
  const todays = mine.filter((a) => a.date === today && a.status !== 'cancelled').sort(byTime);
  const upcoming = mine.filter((a) => a.date > today && a.status === 'booked').sort(byTime);
  const completed = mine.filter((a) => a.status === 'completed').sort((x, y) => byTime(y, x));
  const earned = (list) => list.reduce((t, a) => t + a.total, 0);
  res.json({
    barber: barberProfile(shop, b),
    shop: { id: shop.id, name: shop.name, address: shop.address, city: shop.city, phone: shop.phone },
    today,
    todayList: todays.map((a) => barberAppt(a, b)),
    upcoming: upcoming.map((a) => barberAppt(a, b)),
    completed: completed.slice(0, 200).map((a) => barberAppt(a, b)),
    stats: {
      today: todays.length,
      todayLeft: todays.filter((a) => a.status === 'booked' && apptStart(a) >= new Date()).length,
      upcoming: upcoming.length,
      completed: completed.length,
      earnedToday: earned(completed.filter((a) => a.date === today)),
      earnedMonth: earned(completed.filter((a) => a.date.startsWith(month))),
      ...ratingOf(b.id),
    },
    reviews: state.reviews.filter((r) => r.barberId === b.id).sort((x, y) => y.createdAt.localeCompare(x.createdAt)).slice(0, 50).map(publicReview),
  });
});

app.post('/api/barber/bookings/:id/status', auth('barber'), (req, res) => {
  const b = barberOf(req, res); if (!b) return;
  const a = state.appointments.find((x) => x.id === +req.params.id && x.barberId === b.id);
  if (!a) return res.status(404).json({ error: 'Booking not found' });
  const err = applyStatus(a, String(req.body?.status || ''), ['booked', 'completed', 'no_show']);
  if (err) return res.status(400).json({ error: err });
  res.json({ booking: barberAppt(a, b) });
});

// Barber sets their own daily breaks and leave dates (weekly off days stay with the owner).
app.put('/api/barber/availability', auth('barber'), (req, res) => {
  const b = barberOf(req, res); if (!b) return;
  const breaks = parseBreaks(req.body?.breaks); if (typeof breaks === 'string') return res.status(400).json({ error: breaks });
  const off = parseOffDays({ offWeekdays: b.offWeekdays || [], offDates: req.body?.offDates });
  if (typeof off === 'string') return res.status(400).json({ error: off });
  const added = off.offDates.filter((d) => !(b.offDates || []).includes(d));
  const busy = added.find((d) => upcomingFor((a) => a.barberId === b.id && a.date === d).length);
  if (busy) return res.status(409).json({ error: `You have bookings on ${busy}. Ask the shop owner to move them before taking leave that day.` });
  Object.assign(b, { breaks, offDates: off.offDates });
  save();
  const shop = state.shops.find((s) => s.id === b.shopId);
  res.json({ barber: barberProfile(shop, b) });
});

// "Take a break now" for N minutes (0 = back to work). No new bookings start during it.
app.post('/api/barber/break', auth('barber'), (req, res) => {
  const b = barberOf(req, res); if (!b) return;
  const minutes = Math.round(+req.body?.minutes || 0);
  if (minutes < 0 || minutes > 240) return res.status(400).json({ error: 'Break can be up to 4 hours' });
  if (!minutes) b.breakUntil = null;
  else {
    const until = new Date(Date.now() + minutes * 60000);
    if (until.getDate() !== new Date().getDate()) until.setHours(23, 59, 0, 0); // stays within today
    b.breakUntil = until.toISOString();
  }
  save();
  const shop = state.shops.find((s) => s.id === b.shopId);
  const until = breakUntilTime(b);
  const during = until ? upcomingFor((a) => a.barberId === b.id && a.date === localDate() && a.time < until).length : 0;
  res.json({ barber: barberProfile(shop, b), bookingsDuringBreak: during });
});

// ---- Notifications (in-app) ----
function notify(userId, { type, title, body, bookingId = null }) {
  if (!userId) return;
  state.notifications.push({ id: nextId(), userId, type, title, body, bookingId, read: false, createdAt: new Date().toISOString() });
  // Keep the file small: at most 100 per person.
  const mine = state.notifications.filter((n) => n.userId === userId);
  if (mine.length > 100) {
    const drop = new Set(mine.slice(0, mine.length - 100).map((n) => n.id));
    state.notifications = state.notifications.filter((n) => !drop.has(n.id));
  }
}
/** Tell the booking's employee (if they have a login) and the shop owner. */
function notifyStaff(a, type, title, body, { ownerToo = true } = {}) {
  const barber = state.barbers.find((b) => b.id === a.barberId);
  const shop = state.shops.find((s) => s.id === a.shopId);
  if (barber?.userId) notify(barber.userId, { type, title, body, bookingId: a.id });
  if (ownerToo && shop) notify(shop.ownerId, { type, title, body, bookingId: a.id });
}
app.get('/api/notifications', auth(), (req, res) => {
  const mine = state.notifications.filter((n) => n.userId === req.user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ unread: mine.filter((n) => !n.read).length, items: mine.slice(0, 30) });
});
app.post('/api/notifications/read', auth(), (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number) : null; // null = all
  state.notifications.forEach((n) => { if (n.userId === req.user.id && (!ids || ids.includes(n.id))) n.read = true; });
  save();
  res.json({ ok: true });
});

// ---- Reviews: customers rate the employee 1–5 after a completed visit ----
const ratingOf = (barberId) => {
  const list = state.reviews.filter((r) => r.barberId === barberId);
  return { rating: list.length ? +(list.reduce((t, r) => t + r.rating, 0) / list.length).toFixed(1) : null, reviewCount: list.length };
};
const publicReview = (r) => {
  const u = state.users.find((x) => x.id === r.customerId);
  return {
    id: r.id, rating: r.rating, comment: r.comment, createdAt: r.createdAt, barberId: r.barberId,
    barberName: state.barbers.find((b) => b.id === r.barberId)?.name ?? '—',
    customerName: u ? u.name.split(/\s+/)[0] : 'Customer',
  };
};
app.post('/api/bookings/:id/review', auth('customer'), (req, res) => {
  const a = state.appointments.find((x) => x.id === +req.params.id && x.customerId === req.user.id);
  if (!a) return res.status(404).json({ error: 'Booking not found' });
  if (a.status !== 'completed') return res.status(400).json({ error: 'You can review after the shop marks the visit completed' });
  const rating = Math.round(+req.body?.rating);
  if (!(rating >= 1 && rating <= 5)) return res.status(400).json({ error: 'Rating must be 1 to 5 stars' });
  const comment = clean(req.body?.comment, 500);
  let r = state.reviews.find((x) => x.appointmentId === a.id);
  const isNew = !r;
  if (r) Object.assign(r, { rating, comment, updatedAt: new Date().toISOString() });
  else {
    r = { id: nextId(), appointmentId: a.id, barberId: a.barberId, shopId: a.shopId, customerId: req.user.id, rating, comment, createdAt: new Date().toISOString() };
    state.reviews.push(r);
  }
  const barberName = state.barbers.find((b) => b.id === a.barberId)?.name ?? 'Barber';
  notifyStaff(a, 'review', `${isNew ? 'New' : 'Updated'} review: ${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}`,
    `${req.user.name} rated ${barberName} ${rating}/5${comment ? ` — “${comment.slice(0, 120)}”` : ''}`);
  save();
  res.json({ review: publicReview(r), booking: myBooking(a) });
});

// Optional: serve the built Angular app (ng build) from the same server.
const dist = path.join(__dirname, '..', 'front-end', 'dist', 'front-end');
if (require('fs').existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`BarberFlow running → http://localhost:${port}`));
