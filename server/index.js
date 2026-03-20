const path = require('path');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { state, save, nextId } = require('./db');

const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const app = express();
app.use(express.json());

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

app.get('/api/shops', auth(), (req, res) => {
  const lat = parseFloat(req.query.lat), lng = parseFloat(req.query.lng);
  // Use the position sent by the browser, else the customer's saved signup location.
  const from = isFinite(lat) && isFinite(lng) ? { lat, lng }
    : req.user.lat != null ? { lat: req.user.lat, lng: req.user.lng } : null;
  const q = clean(req.query.q, 60).toLowerCase();
  let list = state.shops
    .filter((s) => !q || (s.name + ' ' + s.city + ' ' + s.address).toLowerCase().includes(q))
    .map((s) => shopCard(s, from));
  list.sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9) || a.name.localeCompare(b.name));
  res.json({ shops: list });
});

app.get('/api/shops/:id', auth(), (req, res) => {
  const s = state.shops.find((x) => x.id === +req.params.id);
  if (!s) return res.status(404).json({ error: 'Shop not found' });
  res.json({
    shop: { ...shopCard(s), description: s.description },
    services: state.services.filter((x) => x.shopId === s.id),
    barbers: state.barbers.filter((x) => x.shopId === s.id),
  });
});

// ---- Owner dashboard ----
app.get('/api/owner/dashboard', auth('owner'), (req, res) => {
  const shop = state.shops.find((s) => s.ownerId === req.user.id);
  const customers = state.users
    .filter((u) => u.role === 'customer')
    .map((u) => ({ id: u.id, name: u.name, phone: u.phone, joinedAt: u.createdAt }))
    .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
  res.json({
    shop,
    stats: {
      customers: customers.length,
      appointments: state.appointments.filter((a) => a.shopId === shop?.id).length,
      employees: state.barbers.filter((b) => b.shopId === shop?.id).length,
      services: state.services.filter((s) => s.shopId === shop?.id).length,
    },
    customers,
  });
});

// Optional: serve the built Angular app (ng build) from the same server.
const dist = path.join(__dirname, '..', 'front-end', 'dist', 'front-end');
if (require('fs').existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`BarberFlow running → http://localhost:${port}`));
